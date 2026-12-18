/**
 * Layout của học viên và khách: sidebar, thanh trên cùng (trình độ, chuỗi ngày, XP), vùng nội dung,
 * sidebar Hola AI, footer. Đồng thời tải số liệu học tập, đo thời gian học và chặn học viên mới
 * chưa làm khảo sát (onboarding).
 */
import { BilingualText, useTextLanguage } from '@/shared/components/common/BilingualText';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/context/AuthContext';
import { LearnerLevelContext } from '@/shared/context/LearnerLevelContext';
import { AppFooter, LayoutToast } from '@/shared/components/layout';
import { learnerService } from '@/features/learning/api/learnerService';
import { learningPathService } from '@/features/learning/learning-path/api/learningPathService';
import { needsLearningPathOnboarding } from '@/features/learning/learning-path/utils/onboardingGate';
import { PageTransition } from '@/shared/components/common/PageTransition';
import { LearnerSidebar, LearnerTopbar } from '@/shared/components/learner/LearnerShell';
import { AppTour } from '@/shared/components/learner/AppTour';
import { GuestLandingHeader, GuestMobileDrawer } from '@/features/home/components/guest/GuestShell';
import { AiSidebarProvider, useAiSidebar } from '@/features/ai/context/AiSidebarContext';
import { CourseraAiSidebar } from '@/features/ai/components/ai/CourseraAiSidebar';
import { useStudyTimeTracker } from '@/shared/hooks/useStudyTimeTracker';
import {
  clearActiveTest,
  forfeitRecordedTest,
  isActiveTestFresh,
  isActiveTestRoute,
  isTestRoute,
  readActiveTest,
} from '@/features/learning/shared/utils/activeTest';
import {
  extractLearningPathLevel,
  normalizeCefrLevel,
  USER_LEVEL_CHANGED_EVENT,
} from '@/shared/utils/userLevel';


// Phần khung giao diện (sidebar, topbar, nội dung, AI sidebar) – nhận dữ liệu từ MainLayout.
function MainLayoutShell({
  isAuthenticated,
  user,
  logout,
  learnerStats,
  toastError,
  setToastError,
  isSidebarCollapsed,
  toggleSidebar,
  guestDrawerOpen,
  setGuestDrawerOpen,
  closeGuestDrawer,
}) {
  const location = useLocation();
  useTextLanguage();
  const isGuestHome = (location.pathname === '/' || location.pathname === '') && !isAuthenticated;
  const { isOpen: isAiOpen, width: aiWidth, setWidth: setAiWidth, closeAiSidebar } = useAiSidebar();
  // Real study time for the profile, dashboard and progress pages.
  useStudyTimeTracker({ enabled: isAuthenticated, pathname: location.pathname, aiSidebarOpen: isAiOpen });
  const bodyRef = useRef(null);
  const [topbarHeight, setTopbarHeight] = useState(0);

  useLayoutEffect(() => {
    const topbar = bodyRef.current?.querySelector('.learner-topbar, .guest-topbar, .guest-landing-header');
    if (!topbar) return undefined;

    const updateHeight = () => setTopbarHeight(topbar.getBoundingClientRect().height);
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(topbar);
    return () => observer.disconnect();
  }, [isAuthenticated, isGuestHome]);

  return (
    <div
      className={`layout-shell ${isAuthenticated ? 'learner-app' : 'guest-app'} ${isGuestHome ? 'is-guest-landing' : ''} ${isSidebarCollapsed ? 'is-sidebar-collapsed' : ''} ${isAiOpen && isAuthenticated ? 'has-ai-sidebar' : ''}`}
      style={{
        '--ai-sidebar-width': `${aiWidth}px`,
        '--layout-topbar-height': `${topbarHeight}px`,
      }}
    >
      <a className="skip-link" href="#main-content"><BilingualText>{"Chuyển đến nội dung chính"}</BilingualText></a>
      <LayoutToast message={toastError} onClose={() => setToastError(null)} />
      {isAuthenticated ? (
        <LearnerSidebar collapsed={isSidebarCollapsed} onToggle={toggleSidebar} />
      ) : (
        <GuestMobileDrawer open={guestDrawerOpen} onClose={closeGuestDrawer} />
      )}
      <div className="layout-shell__body" ref={bodyRef}>
        {isAuthenticated ? (
          <LearnerTopbar user={user} stats={learnerStats} onLogout={logout} />
        ) : (
          <GuestLandingHeader onOpenMenu={() => setGuestDrawerOpen(true)} />
        )}
        <main
          className={`layout-main ${isGuestHome ? 'layout-main--full' : ''} ${isAuthenticated ? 'learner-app__main' : 'guest-app__main'}`}
          id="main-content"
        >
          <Suspense
            fallback={
              <div className="guest-route-loading" role="status" aria-live="polite">
                <span className="loading-spinner" aria-hidden="true" />
              </div>
            }
          >
            {isAuthenticated ? (
              <PageTransition key={location.pathname} still={isTestRoute(location.pathname)}><Outlet /></PageTransition>
            ) : (
              <Outlet />
            )}
          </Suspense>
        </main>
        {isAuthenticated ? (
          <div className="learner-app__footer">
            <AppFooter />
          </div>
        ) : (
          <div className="guest-app__footer">
            <AppFooter />
          </div>
        )}
      </div>

      {/* Coursera Resizable Right AI Panel */}
      {/* First-visit tour of the header and sidebar, started when onboarding is finished. */}
      {isAuthenticated && <AppTour />}

      {/* Hola AI is a learner feature: never show it (or a past conversation) to a guest. */}
      {isAiOpen && isAuthenticated && (
        <CourseraAiSidebar
          width={aiWidth}
          onResize={setAiWidth}
          onClose={closeAiSidebar}
        />
      )}



    </div>
  );
}

/** Pages a learner may open before finishing the onboarding survey. */
const ONBOARDING_FREE_PATHS = new Set([ROUTES.TERMS_OF_SERVICE, ROUTES.PRIVACY_POLICY]);

// Component chính: tải số liệu học viên, xử lý trạng thái sidebar, guard khảo sát rồi vẽ khung.
export function MainLayout() {
  const { isAuthenticated, user, logout, updateCurrentUser, loading: authLoading } = useAuth();
  const location = useLocation();
  useTextLanguage();
  const userId = user?.userId ?? user?.id ?? null;
  const [learnerStats, setLearnerStats] = useState({
    streak: 0,
    xp: 0,
    level: null,
    levelLoaded: false,
  });
  const [toastError, setToastError] = useState(location.state?.authError || null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem('hola:sidebar-collapsed');
    if (saved !== null) return saved === 'true';
    const legacyKey = isAuthenticated ? 'hola:learner-sidebar' : 'hola:guest-sidebar';
    return localStorage.getItem(legacyKey) === 'collapsed';
  });
  const [guestDrawerOpen, setGuestDrawerOpen] = useState(false);

  useEffect(() => {
    if (!location.state?.authError) return undefined;
    setToastError(location.state.authError);
    const timer = setTimeout(() => setToastError(null), 5000);
    return () => clearTimeout(timer);
  }, [location.state]);

  useEffect(() => {
    if (!isAuthenticated) {
      setLearnerStats({ streak: 0, xp: 0, level: null, levelLoaded: false });
      return undefined;
    }

    let active = true;
    const controller = new AbortController();

    setLearnerStats({
      streak: 0,
      xp: 0,
      level: null,
      levelLoaded: false,
    });

    Promise.allSettled([
      learnerService.getProgressData(),
      learningPathService.me({ signal: controller.signal }),
    ]).then(([progressResult, pathResult]) => {
      if (!active) return;

      const progress = progressResult.status === 'fulfilled' ? progressResult.value : null;
      const pathData = pathResult.status === 'fulfilled' ? pathResult.value : null;
      const resolvedLevel = pathData ? extractLearningPathLevel(pathData) : null;

      setLearnerStats((previous) => ({
        streak: progress?.streakCount ?? previous.streak ?? 0,
        xp: progress?.totalXp ?? previous.xp ?? 0,
        level: pathData ? resolvedLevel : previous.level,
        levelLoaded: Boolean(pathData) || previous.levelLoaded,
        levelSettled: true,
        pathData,
      }));

      if (pathData && updateCurrentUser) {
        updateCurrentUser({ targetLevel: resolvedLevel });
      }
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isAuthenticated, userId, updateCurrentUser]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const handleLevelChanged = (event) => {
      const nextLevel = normalizeCefrLevel(event?.detail?.level);
      setLearnerStats((previous) => ({
        ...previous,
        level: nextLevel,
        levelLoaded: true,
        levelSettled: true,
      }));
    };
    window.addEventListener(USER_LEVEL_CHANGED_EVENT, handleLevelChanged);
    return () => window.removeEventListener(USER_LEVEL_CHANGED_EVENT, handleLevelChanged);
  }, [isAuthenticated]);

  // Thông báo mới (cộng XP, mở khóa huy hiệu, hoàn thành bài...) thì tải lại XP và chuỗi ngày trên header.
  // Gộp các thông báo đến cùng lúc thành một lần gọi.
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    let timer = null;
    const refreshStats = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        learnerService.getProgressData()
          .then((progress) => {
            if (!active || !progress) return;
            setLearnerStats((previous) => ({
              ...previous,
              streak: progress.streakCount ?? previous.streak ?? 0,
              xp: progress.totalXp ?? previous.xp ?? 0,
            }));
          })
          .catch(() => {});
      }, 400);
    };
    window.addEventListener('notification:received', refreshStats);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener('notification:received', refreshStats);
    };
  }, [isAuthenticated, userId]);

  // A login (see AuthContext) always opens the sidebar, also when this layout is already shown.
  useEffect(() => {
    const expand = () => setIsSidebarCollapsed(false);
    window.addEventListener('hola:sidebar-expand', expand);
    return () => window.removeEventListener('hola:sidebar-expand', expand);
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((previous) => {
      const next = !previous;
      localStorage.setItem('hola:sidebar-collapsed', String(next));
      localStorage.setItem('hola:guest-sidebar', next ? 'collapsed' : 'expanded');
      localStorage.setItem('hola:learner-sidebar', next ? 'collapsed' : 'expanded');
      return next;
    });
  }, []);

  // A test left without submitting (tab closed, URL changed…) is closed as a 0% attempt once no
  // open page keeps its heartbeat alive. Reloading the test page itself keeps the attempt.
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const closeAbandonedTest = () => {
      const record = readActiveTest();
      if (!record || isActiveTestRoute(record, window.location.pathname) || isActiveTestFresh(record)) return;
      clearActiveTest(record.kind, record.id);
      forfeitRecordedTest(record).catch((error) => {
        console.warn('[Test guard] Could not close the abandoned test:', error?.message || error);
      });
    };
    closeAbandonedTest();
    const timer = setInterval(closeAbandonedTest, 5000);
    return () => clearInterval(timer);
  }, [isAuthenticated, location.pathname]);

  const closeGuestDrawer = useCallback(() => setGuestDrawerOpen(false), []);

  useEffect(() => closeGuestDrawer(), [location.pathname, closeGuestDrawer]);

  useLayoutEffect(() => {
    // Reset before the new route is painted. `auto` follows the global
    // `scroll-behavior: smooth`, which can leave a newly opened page visibly
    // halfway down while the browser animates back to the top.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.getElementById('main-content')?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  const learnerLevelValue = useMemo(() => {
    if (!isAuthenticated) {
      return { learnerLevel: null, levelLoaded: true, provided: true };
    }
    const levelLoaded = Boolean(learnerStats.levelLoaded || learnerStats.levelSettled);
    const learnerLevel = learnerStats.levelLoaded
      ? normalizeCefrLevel(learnerStats.level)
      : (learnerStats.levelSettled
        ? (normalizeCefrLevel(learnerStats.level) || normalizeCefrLevel(user?.targetLevel) || normalizeCefrLevel(user?.level) || null)
        : null);
    return { learnerLevel, levelLoaded, provided: true };
  }, [isAuthenticated, learnerStats.level, learnerStats.levelLoaded, learnerStats.levelSettled, user?.targetLevel, user?.level]);

  // A new learner (no finished onboarding and no saved learning path) goes to the onboarding survey
  // from any page of the app (logo, typed URL, bookmarks). Same rule as the Learning Path page:
  // returning learners with a saved path stay in the app even if their onboarding flag is false.
  // Legal pages stay readable; staff accounts are never gated (see needsLearningPathOnboarding).
  const role = String(user?.role || '').replace(/^ROLE_/, '');
  const mayNeedOnboarding = isAuthenticated && role === 'LEARNER' && user?.onboardingCompleted !== true
    && !ONBOARDING_FREE_PATHS.has(location.pathname);
  // Until the profile and the saved path are loaded, show a loader instead of the page,
  // so the page does not flash before a redirect.
  if (mayNeedOnboarding && (authLoading || !learnerStats.levelSettled)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3" role="status">
        <span className="loading-spinner" aria-hidden="true" />
        <p className="text-sm font-semibold text-[#253044]">
          <BilingualText vi="Đang kiểm tra hồ sơ học tập…" en="Checking your learning profile…" />
        </p>
      </div>
    );
  }
  if (mayNeedOnboarding && needsLearningPathOnboarding(user, learnerStats.pathData)) {
    return (
      <Navigate
        to="/onboarding/reason"
        replace
        state={{ from: location.pathname + location.search, onboardingGate: true }}
      />
    );
  }

  return (
    <LearnerLevelContext.Provider value={learnerLevelValue}>
      <AiSidebarProvider isSidebarCollapsed={isSidebarCollapsed} setIsSidebarCollapsed={setIsSidebarCollapsed}>
        <MainLayoutShell
          isAuthenticated={isAuthenticated}
          user={user}
          logout={logout}
          learnerStats={learnerStats}
          toastError={toastError}
          setToastError={setToastError}
          isSidebarCollapsed={isSidebarCollapsed}
          toggleSidebar={toggleSidebar}
          guestDrawerOpen={guestDrawerOpen}
          setGuestDrawerOpen={setGuestDrawerOpen}
          closeGuestDrawer={closeGuestDrawer}
        />
      </AiSidebarProvider>
    </LearnerLevelContext.Provider>
  );
}
