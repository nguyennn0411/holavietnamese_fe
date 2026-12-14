/**
 * Khung giao diện học viên: sidebar (menu lấy từ cấu hình site), thanh trên cùng
 * (trình độ, chuỗi ngày, XP, Hola AI, ngôn ngữ, thông báo, tài khoản) và menu "Thêm" trên điện thoại.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookMarked,
  ChevronLeft,
  Flame,
  GraduationCap,
  LayoutGrid,
  MapPin,
  RotateCcw,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { useAiSidebar } from '@/features/ai/context/AiSidebarContext';
import { Brand } from '@/shared/components/layout/Brand';
import { UserMenu } from '@/shared/components/layout/UserMenu';
import { NotificationDropdown } from '@/shared/components/common/NotificationDropdown';
import { LanguageSwitcher } from '@/shared/components/common/LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import { localizedSiteField, safeInternalPath, useSiteContent } from '@/features/admin/context/SiteContentContext';
import { siteContentIcon } from '@/shared/components/common/siteContentIcons';
import { MENU_PLACEMENTS } from '@/config/siteContentDefaults';
import { ROUTES } from '@/constants/routes';
import { resolveHeaderLevel } from '@/shared/utils/userLevel';
import './learner-mobile-nav.css';

/**
 * The 4 stable primary tabs shown alongside the "More / Thêm" button in the 5-slot mobile bottom bar.
 * Desktop sidebar keeps all items from Site Content unchanged.
 */
const MOBILE_PRIMARY_CODES = new Set([
  'LEARNER_HOME',
  'LEARNER_LEARNING_PATH',
  'LEARNER_COURSES',
  'LEARNER_VOCABULARY',
]);

// Lấy toàn bộ mục menu học viên từ cấu hình site, kèm icon và nhãn theo ngôn ngữ.
function useAllLearnerSiteItems() {
  const { i18n } = useTranslation();
  const { getMenuItems } = useSiteContent();
  const language = i18n.resolvedLanguage || i18n.language || 'en';
  return useMemo(() => getMenuItems(MENU_PLACEMENTS.LEARNER)
    .map((item) => {
      let targetPath = safeInternalPath(item.path);
      if (targetPath === '/edtech/dashboard') {
        targetPath = '/learning-path';
      }
      return {
        ...item,
        to: targetPath,
        label: localizedSiteField(item, 'label', language),
        icon: siteContentIcon(item.iconKey),
        status: localizedSiteField(item, 'status', language),
        end: targetPath === '/',
        mobilePrimaryTab: MOBILE_PRIMARY_CODES.has(item.code) && Boolean(targetPath) && item.available !== false,
      };
    }), [getMenuItems, language]);
}

// Các mục hiển thị trên sidebar (bỏ "Góc học tập").
function useLearnerItems() {
  const allItems = useAllLearnerSiteItems();
  return useMemo(() => allItems.filter((item) => item.code !== 'LEARNER_MY_LEARNING'), [allItems]);
}

// Kiểm tra một mục menu có đang ứng với trang hiện tại không (để tô sáng).
function matchesRoute(pathname, to, exact = false) {
  if (!to) return false;
  if (exact || to === '/') return pathname === to;
  if (to === ROUTES.VOCABULARY) {
    if (pathname === ROUTES.VOCABULARY) return true;
    if (pathname.startsWith('/vocabulary/notebook') || pathname === ROUTES.VOCABULARY_REVIEW) return false;
    return pathname.startsWith('/vocabulary/');
  }
  if (to === ROUTES.EXPLORE) {
    return pathname === '/explore' || pathname.startsWith('/explore/') || pathname.startsWith('/destinations/');
  }
  if (to === ROUTES.AI_SCENARIOS) {
    return pathname === '/ai-scenarios'
      || pathname.startsWith('/ai-scenarios/')
      || pathname.startsWith('/ai-roleplay/')
      || pathname.startsWith('/ai/roleplay/')
      || pathname.startsWith('/ai-sessions/');
  }
  return pathname === to || pathname.startsWith(`${to}/`);
}

// Các nhóm mục cho bảng "Thêm" trên điện thoại.
function useMobileMoreSections(allSiteItems) {
  const { i18n } = useTranslation();
  const { isFeatureEnabled } = useSiteContent();
  const lang = i18n.resolvedLanguage || i18n.language || 'en';
  const isVi = lang.startsWith('vi');

  return useMemo(() => {
    const byCode = new Map(allSiteItems.map((item) => [item.code, item]));
    const pickMenu = (code) => {
      const item = byCode.get(code);
      if (!item || !item.to || item.available === false) return null;
      return {
        key: item.code,
        to: item.to,
        label: item.label,
        icon: item.icon,
      };
    };

    const vocabEnabled = Boolean(byCode.get('LEARNER_VOCABULARY')?.to) && isFeatureEnabled('VOCABULARY', true);
    const exploreEnabled = Boolean(byCode.get('LEARNER_EXPLORE')?.to) && isFeatureEnabled('EXPLORE', true);

    const practiceItems = [
      pickMenu('LEARNER_PRONUNCIATION'),
      vocabEnabled ? {
        key: 'LEARNER_VOCABULARY_NOTEBOOK',
        to: ROUTES.VOCABULARY_NOTEBOOK,
        label: isVi ? 'Sổ tay từ vựng' : 'Vocabulary Notebook',
        icon: BookMarked,
      } : null,
      vocabEnabled ? {
        key: 'LEARNER_VOCABULARY_REVIEW',
        to: ROUTES.VOCABULARY_REVIEW,
        label: isVi ? 'Ôn tập từ vựng' : 'Vocabulary Review',
        icon: RotateCcw,
      } : null,
      (vocabEnabled || exploreEnabled) ? {
        key: 'LEARNER_REGIONAL_VIETNAMESE',
        to: ROUTES.REGIONAL_VIETNAMESE,
        label: isVi ? 'Tiếng Việt vùng miền' : 'Regional Vietnamese',
        icon: MapPin,
      } : null,
      pickMenu('LEARNER_SPEAKING'),
      pickMenu('LEARNER_AI_CONVERSATION'),
    ].filter(Boolean);

    const exploreItems = [
      pickMenu('LEARNER_EXPLORE'),
      pickMenu('LEARNER_CULTURE'),
    ].filter(Boolean);

    const myLearningFromSite = pickMenu('LEARNER_MY_LEARNING');
    const personalItems = [
      myLearningFromSite || (isFeatureEnabled('MY_LEARNING', true) ? {
        key: 'LEARNER_MY_LEARNING',
        to: ROUTES.MY_LEARNING,
        label: isVi ? 'Góc học tập' : 'My Learning',
        icon: GraduationCap,
      } : null),
      isFeatureEnabled('PROGRESS', true) ? {
        key: 'LEARNER_PROGRESS',
        to: ROUTES.PROGRESS,
        label: isVi ? 'Tiến độ học tập' : 'Learning Progress',
        icon: TrendingUp,
      } : null,
      isFeatureEnabled('ACHIEVEMENTS', true) ? {
        key: 'LEARNER_ACHIEVEMENTS',
        to: ROUTES.ACHIEVEMENTS,
        label: isVi ? 'Thành tích' : 'Achievements',
        icon: Award,
      } : null,
    ].filter(Boolean);

    return [
      {
        id: 'practice',
        title: isVi ? 'Học tập và luyện tập' : 'Learning & Practice',
        items: practiceItems,
      },
      {
        id: 'explore',
        title: isVi ? 'Khám phá' : 'Explore',
        items: exploreItems,
      },
      {
        id: 'personal',
        title: isVi ? 'Hoạt động cá nhân' : 'Personal Activity',
        items: personalItems,
      },
    ].filter((section) => section.items.length > 0);
  }, [allSiteItems, isFeatureEnabled, isVi]);
}

// Bảng trượt "Thêm" trên điện thoại.
function LearnerMoreSheet({ open, onClose, sections, triggerRef, sheetId }) {
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const closeBtnRef = useRef(null);
  const titleId = useId();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'en').startsWith('vi');

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      triggerRef?.current?.focus?.();
    };
  }, [open, onClose, triggerRef]);

  if (!open || typeof document === 'undefined') return null;

  const handleSelect = (to) => {
    onClose();
    if (to && pathname !== to) {
      navigate(to);
    }
  };

  return createPortal(
    <div className="learner-more-sheet" role="presentation">
      <div
        className="learner-more-sheet__backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        id={sheetId}
        className="learner-more-sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="learner-more-sheet__handle-row" aria-hidden="true">
          <span className="learner-more-sheet__handle" />
        </div>
        <header className="learner-more-sheet__header">
          <h2 id={titleId} className="learner-more-sheet__title">
            {isVi ? 'Tất cả chức năng' : 'All features'}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="learner-more-sheet__close hola-close-btn secondary"
            onClick={onClose}
            aria-label={isVi ? 'Đóng menu chức năng' : 'Close features menu'}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="learner-more-sheet__body">
          {sections.map((section) => (
            <section key={section.id} className="learner-more-sheet__section" aria-label={section.title}>
              <h3 className="learner-more-sheet__section-title">{section.title}</h3>
              <div className="learner-more-sheet__grid">
                {section.items.map(({ key, to, label, icon: Icon }) => {
                  const active = matchesRoute(pathname, to);
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`learner-more-sheet__item secondary ${active ? 'is-active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => handleSelect(to)}
                    >
                      <span className="learner-more-sheet__item-icon" aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      <span className="learner-more-sheet__item-label">{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Sidebar học viên (thu gọn/mở rộng).
export function LearnerSidebar({ collapsed, onToggle }) {
  const { t, i18n } = useTranslation('navigation');
  const { pathname } = useLocation();
  const allSiteItems = useAllLearnerSiteItems();
  const learnerItems = useLearnerItems();
  const moreSections = useMobileMoreSections(allSiteItems);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreTriggerRef = useRef(null);
  const moreSheetId = useId();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'en').startsWith('vi');

  const notebookRoute = pathname === '/vocabulary/review' || pathname === '/vocabulary/notebook' || pathname.startsWith('/vocabulary/notebook/');
  const learningPathRoute = pathname === '/learning-path' || pathname === '/edtech/dashboard' || pathname.startsWith('/learning-path');

  const isMoreRouteActive = useMemo(
    () => moreSections.some((section) => section.items.some((item) => matchesRoute(pathname, item.to))),
    [moreSections, pathname],
  );

  const closeMore = useCallback(() => setMoreOpen(false), []);

  // Close sheet automatically on route change
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  // Close sheet automatically when viewport transitions to desktop (> 820px)
  useEffect(() => {
    if (!moreOpen || typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(min-width: 821px)');
    const handleChange = (event) => {
      if (event.matches) setMoreOpen(false);
    };
    if (mq.matches) setMoreOpen(false);
    mq.addEventListener?.('change', handleChange);
    return () => mq.removeEventListener?.('change', handleChange);
  }, [moreOpen]);

  return (
    <>
      <aside className="learner-sidebar" aria-label="Learner navigation">
        <button
          type="button"
          className="sidebar-toggle-btn secondary"
          onClick={onToggle}
          aria-label={collapsed ? t('expandSidebar', { defaultValue: 'Mở rộng thanh điều hướng' }) : t('collapseSidebar', { defaultValue: 'Thu gọn thanh điều hướng' })}
          aria-expanded={!collapsed}
          title={collapsed ? t('expandSidebar', { defaultValue: 'Mở rộng menu' }) : t('collapseSidebar', { defaultValue: 'Thu gọn menu' })}
        >
          <ChevronLeft className="sidebar-toggle-btn__icon" />
        </button>
        <div className="learner-sidebar__brand"><Brand compact collapsed={collapsed} /></div>
        <nav className="learner-sidebar__nav">
          {learnerItems.map(({ id, code, to, label, icon: Icon, status, end, mobilePrimaryTab, available }) => {
            if (!to || available === false) {
              return (
                <div key={id ?? code} data-tour={code} className="learner-sidebar__link is-disabled" title={status ? `${label} — ${status}` : label} aria-disabled="true">
                  <span className="sidebar-link__icon"><Icon /></span>
                  <b className="sidebar-link__label">{label}</b>
                  {status && <small className="learner-sidebar__status">{status}</small>}
                </div>
              );
            }

            const isLearningPathItem = to === '/learning-path' || to === '/edtech/dashboard' || code === 'LEARNER_LEARNING_PATH';
            const isMyLearningItem = to === '/my-learning';
            const isVocabItem = to === ROUTES.VOCABULARY || code === 'LEARNER_VOCABULARY';

            const isItemActive = (isActive) => {
              if (notebookRoute) return isMyLearningItem;
              if (learningPathRoute) return isLearningPathItem;
              if (isVocabItem) return matchesRoute(pathname, ROUTES.VOCABULARY);
              return isActive;
            };

            const isAriaPage = notebookRoute
              ? (isMyLearningItem ? 'page' : false)
              : (learningPathRoute ? (isLearningPathItem ? 'page' : false) : undefined);

            return (
              <NavLink
                key={id ?? code}
                data-tour={code}
                to={to}
                end={end}
                aria-current={isAriaPage}
                className={({ isActive }) => `learner-sidebar__link ${mobilePrimaryTab ? 'is-mobile-primary' : ''} ${isItemActive(isActive) ? 'active is-active' : ''}`}
                title={collapsed ? label : undefined}
              >
                <span className="sidebar-link__icon"><Icon /></span>
                <b className="sidebar-link__label">{label}</b>
              </NavLink>
            );
          })}

          {moreSections.length > 0 && (
            <button
              ref={moreTriggerRef}
              type="button"
              className={`learner-sidebar__link learner-sidebar__more-btn secondary is-mobile-primary ${moreOpen || isMoreRouteActive ? 'active is-active' : ''}`}
              aria-expanded={moreOpen}
              aria-controls={moreSheetId}
              aria-haspopup="dialog"
              aria-label={isVi ? 'Mở tất cả chức năng' : 'Open all features'}
              onClick={() => setMoreOpen((prev) => !prev)}
            >
              <span className="sidebar-link__icon"><LayoutGrid /></span>
              <b className="sidebar-link__label">{isVi ? 'Thêm' : 'More'}</b>
            </button>
          )}
        </nav>
        <div className="learner-sidebar__tip">
          <span>VI</span>
          <div>
            <strong>{t('keepRhythm', { defaultValue: 'Keep your rhythm' })}</strong>
            <small>{t('dailyVietnamese', { defaultValue: 'A little Vietnamese every day.' })}</small>
          </div>
        </div>
      </aside>

      <LearnerMoreSheet
        open={moreOpen}
        onClose={closeMore}
        sections={moreSections}
        triggerRef={moreTriggerRef}
        sheetId={moreSheetId}
      />
    </>
  );
}

// Thanh trên cùng của học viên.
export function LearnerTopbar({ user, stats, onLogout }) {
  const { t, i18n } = useTranslation('navigation');
  const location = useLocation();
  const learnerItems = useLearnerItems();
  const { openAiSidebar, isEligible } = useAiSidebar();
  const lang = i18n.resolvedLanguage || i18n.language || 'en';
  const isVi = lang.startsWith('vi');

  const title = useMemo(() => {
    if (location.pathname === '/vocabulary/review') {
      return isVi ? 'Ôn tập từ vựng' : 'Vocabulary Review';
    }
    if (location.pathname === '/vocabulary/notebook' || location.pathname.startsWith('/vocabulary/notebook/')) {
      return isVi ? 'Sổ tay từ vựng' : 'Vocabulary Notebook';
    }
    if (location.pathname === '/regional-vietnamese') {
      return isVi ? 'Tiếng Việt vùng miền' : 'Regional Vietnamese';
    }
    if (location.pathname === '/my-learning') {
      return isVi ? 'Góc học tập' : 'My Learning';
    }
    if (location.pathname === '/progress') {
      return isVi ? 'Tiến độ học tập' : 'Learning Progress';
    }
    if (location.pathname === '/achievements') {
      return isVi ? 'Thành tích' : 'Achievements';
    }
    if (location.pathname === '/learning-path' || location.pathname === '/edtech/dashboard' || location.pathname.startsWith('/learning-path')) {
      return isVi ? 'Lộ trình học' : 'Learning Path';
    }
    return learnerItems.find((item) => item.to && (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)))?.label || t('learn');
  }, [learnerItems, location.pathname, t, isVi]);

  const level = resolveHeaderLevel({ stats, user });
  const hasEnergy = stats?.hearts != null || stats?.energy != null;
  const role = String(user?.role || '').replace(/^ROLE_/, '');
  const isAdmin = role === 'ADMIN';
  const isContentCreator = role === 'CONTENT_CREATOR';

  return (
    <header className="learner-topbar">
      <div className="learner-topbar__welcome">
        <span>HOLAVIETNAMESE</span>
        <strong>{title}</strong>
      </div>
      <div className="learner-topbar__stats" aria-label="Learning statistics">
        <Link to="/learning-path" title={isVi ? 'Trình độ hiện tại' : 'Current learning level'}>
          <GraduationCap />
          <span><small>{isVi ? 'TRÌNH ĐỘ' : 'LEVEL'}</small><b>{level}</b></span>
        </Link>
        <Link to="/progress" title={isVi ? 'Chuỗi ngày học' : 'Daily streak'}>
          <Flame className="is-flame" />
          <span><small>{isVi ? 'CHUỖI' : 'STREAK'}</small><b>{stats?.streak ?? 0}</b></span>
        </Link>
        <Link to="/progress" title={isVi ? 'Tổng điểm kinh nghiệm' : 'Total experience'}>
          <Zap />
          <span><small>{isVi ? 'TỔNG XP' : 'TOTAL XP'}</small><b>{stats?.xp ?? 0}</b></span>
        </Link>
        {hasEnergy && (
          <span className="learner-topbar__energy">
            <small>{isVi ? 'NĂNG LƯỢNG' : 'ENERGY'}</small>
            <b>{stats.hearts ?? stats.energy}</b>
          </span>
        )}
      </div>
      <div className="learner-topbar__actions">
        {isEligible && (
          <button
            type="button"
            className="learner-topbar__ai-btn secondary"
            onClick={() => openAiSidebar()}
            title={isVi ? 'Mở Hola AI' : 'Open Hola AI'}
            aria-label={isVi ? 'Mở Hola AI' : 'Open Hola AI'}
            style={{
              height: '42px',
              minHeight: '42px',
              maxHeight: '42px',
              padding: '0 16px',
              borderRadius: '13px',
              boxSizing: 'border-box',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              fontSize: '13px',
              fontWeight: 700,
              lineHeight: 1,
            }}
          >
            <Sparkles size={16} />
            <span>Hola AI</span>
          </button>
        )}
        <LanguageSwitcher compact />
        <NotificationDropdown fallbackIcon={<Bell />} />
        <UserMenu user={user} isAdmin={isAdmin} isContentCreator={isContentCreator} onLogout={onLogout} />
      </div>
    </header>
  );
}
