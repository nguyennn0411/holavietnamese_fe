/**
 * Lưu câu trả lời khảo sát ban đầu (lý do, trình độ, mục tiêu, kết quả kiểm tra) theo từng tài khoản.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/features/auth/context/AuthContext';

export const LEGACY_STORAGE_KEY = 'hola:onboarding:v1';

export const ONBOARDING_STEPS = [
  '/onboarding/reason',
  '/onboarding/level',
  '/onboarding/benefits',
  '/onboarding/daily-goal',
  '/onboarding/learning-path',
];

const ALL_RESUMABLE_STEPS = new Set([
  ...ONBOARDING_STEPS,
  '/onboarding/placement-test',
  '/onboarding/first-lesson',
  '/onboarding/completed',
]);

// Khóa lưu trữ riêng cho từng người dùng.
export const getStorageKey = (user) => {
  const id = user?.userId || user?.id;
  if (id && user?.createdAt) {
    return `hola:onboarding:user:${id}:${encodeURIComponent(user.createdAt)}`;
  }
  if (id) {
    return `hola:onboarding:user:${id}`;
  }
  return 'hola:onboarding:guest';
};

// Deprecated alias for backwards compatibility
export const STORAGE_KEY = LEGACY_STORAGE_KEY;

// Dữ liệu khảo sát ban đầu (rỗng).
export const initialOnboardingData = {
  version: 1,
  ownerKey: null,
  hasStarted: false,
  hasSeenOnboarding: false,
  hasSkippedOnboarding: false,
  lastStep: null,
  completedSteps: [],
  learningReasons: [],
  currentLevel: null,
  selectedLevel: null,
  assessedLevel: null,
  placementScore: null,
  tierScores: null,
  dailyGoalMinutes: 10,
  learningPath: null,
  firstLessonCompleted: false,
  placementTestCompleted: false,
  placementResult: null,
  firstLessonResult: null,
  recommendation: null,
  requestedDestination: null,
  guestExperienceCompleted: false,
  onboardingCompleted: false,
  syncStatus: null,
  updatedAt: null,
  placementQuestionIndex: 0,
  placementAnswers: [],
  placementQuestions: null,
  lessonQuestionIndex: 0,
  lessonAnswers: [],
};

// Kiểm tra người dùng đã hoàn tất khảo sát hoặc đã có lộ trình thực sự từ backend chưa.
// Không suy luận từ giá trị CEFR mặc định khi onboardingCompleted chưa được xác nhận.
export function hasExistingLearningPersonalization(user) {
  if (!user) return false;
  if (user.onboardingCompleted === true) return true;
  return Boolean(
    user.hasLearningPath === true
    || Number(user.pathRevision) > 0
    || (Array.isArray(user.activePath) && user.activePath.length > 0)
  );
}

// Kiểm tra bản nháp có dữ liệu thực sự do học viên nhập để tiếp tục không.
export function hasOnboardingDraft(data) {
  if (!data || data.onboardingCompleted) return false;
  return Boolean(
    (Array.isArray(data.learningReasons) && data.learningReasons.length > 0)
    || data.currentLevel
    || data.selectedLevel
    || data.assessedLevel
    || (Array.isArray(data.completedSteps) && data.completedSteps.length > 0)
    || (Array.isArray(data.placementAnswers) && data.placementAnswers.some((item) => item != null))
    || data.placementTestCompleted
    || data.firstLessonCompleted
    || data.learningPath
  );
}

// Tính tiến độ khảo sát dựa trên các bước thực tế.
export function calculateOnboardingProgress(data) {
  const totalSteps = ONBOARDING_STEPS.length;
  if (!data) {
    return { completedCount: 0, totalSteps, percent: 0, hasDraft: false, lastStep: ONBOARDING_STEPS[0] };
  }
  const done = new Set(Array.isArray(data.completedSteps) ? data.completedSteps : []);
  if (data.learningReasons?.length > 0) done.add('/onboarding/reason');
  if (data.currentLevel || data.selectedLevel) done.add('/onboarding/level');
  if (done.has('/onboarding/benefits')) done.add('/onboarding/benefits');
  if (done.has('/onboarding/daily-goal') && data.dailyGoalMinutes) done.add('/onboarding/daily-goal');
  if (data.onboardingCompleted) ONBOARDING_STEPS.forEach((s) => done.add(s));
  const completedCount = ONBOARDING_STEPS.filter((step) => done.has(step)).length;
  const percent = Math.round((completedCount / totalSteps) * 100);
  return {
    completedCount,
    totalSteps,
    percent,
    hasDraft: hasOnboardingDraft(data),
    lastStep: resolveResumeStep(data),
  };
}

// Xác định bước hợp lệ tiếp theo để khôi phục khảo sát.
export function resolveResumeStep(data) {
  if (!data || data.onboardingCompleted) return '/onboarding/reason';
  if (data.placementTestCompleted && data.placementResult) return '/onboarding/completed';

  const hasReasons = Array.isArray(data.learningReasons) && data.learningReasons.length > 0;
  const hasLevel = Boolean(data.currentLevel || data.selectedLevel);

  const canEnter = (step) => {
    if (step === '/onboarding/reason') return true;
    if (!hasReasons) return false;
    if (step === '/onboarding/level' || step === '/onboarding/placement-test' || step === '/onboarding/first-lesson') return true;
    if (!hasLevel) return false;
    if (step === '/onboarding/benefits' || step === '/onboarding/daily-goal' || step === '/onboarding/learning-path') return true;
    return false;
  };

  if (data.lastStep && ALL_RESUMABLE_STEPS.has(data.lastStep) && canEnter(data.lastStep)) {
    return data.lastStep;
  }
  if (!hasReasons) return '/onboarding/reason';
  if (!hasLevel) return '/onboarding/level';
  const done = new Set(Array.isArray(data.completedSteps) ? data.completedSteps : []);
  if (!done.has('/onboarding/benefits')) return '/onboarding/benefits';
  if (!done.has('/onboarding/daily-goal')) return '/onboarding/daily-goal';
  return '/onboarding/learning-path';
}

// Đọc dữ liệu đã lưu và xác thực chủ sở hữu.
export const readStoredOnboardingDraft = (key) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return initialOnboardingData;
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1) return initialOnboardingData;
    if (key !== 'hola:onboarding:guest' && parsed.ownerKey && parsed.ownerKey !== key) {
      return initialOnboardingData;
    }
    return { ...initialOnboardingData, ...parsed };
  } catch {
    return initialOnboardingData;
  }
};

// Ghi nhận cờ điều hướng (đã giới thiệu / đã bỏ qua) theo từng tài khoản.
export function recordOnboardingNavigationFlags(user, flags = {}) {
  const key = getStorageKey(user);
  if (!key || key === 'hola:onboarding:guest') return false;
  try {
    const existing = readStoredOnboardingDraft(key);
    const next = {
      ...existing,
      ...(typeof flags.hasSeenOnboarding === 'boolean' ? { hasSeenOnboarding: flags.hasSeenOnboarding } : {}),
      ...(typeof flags.hasSkippedOnboarding === 'boolean' ? { hasSkippedOnboarding: flags.hasSkippedOnboarding } : {}),
      version: 1,
      ownerKey: key,
      updatedAt: existing.updatedAt || new Date().toISOString(),
    };
    localStorage.setItem(key, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

// Chỉ tự động mở onboarding một lần duy nhất cho học viên mới chưa có dữ liệu cá nhân hóa.
export function isEligibleForFirstTimeOnboarding(user) {
  if (!user) return false;
  const role = String(user.role || '').replace(/^ROLE_/, '').toUpperCase();
  if (role === 'ADMIN' || role === 'CONTENT_CREATOR') return false;
  if (hasExistingLearningPersonalization(user)) return false;
  const key = getStorageKey(user);
  if (!key || key === 'hola:onboarding:guest') return false;
  const stored = readStoredOnboardingDraft(key);
  if (stored.hasSeenOnboarding || stored.hasSkippedOnboarding || hasOnboardingDraft(stored)) {
    return false;
  }
  return true;
}

const OnboardingContext = createContext(null);

// Provider khảo sát.
export function OnboardingProvider({ children }) {
  const auth = useAuth();
  const storageKey = useMemo(
    () => getStorageKey(auth?.user),
    [auth?.user?.userId, auth?.user?.id, auth?.user?.createdAt]
  );

  const [data, setData] = useState(() => readStoredOnboardingDraft(storageKey));
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const currentKeyRef = useRef(storageKey);
  const dataRef = useRef(data);
  dataRef.current = data;

  const persistDraft = useCallback((key, draft) => {
    try {
      localStorage.setItem(key, JSON.stringify(draft));
      if (key === 'hola:onboarding:guest') {
        sessionStorage.setItem('hola:onboarding:guest-session', draft.updatedAt || '');
      }
      setSaveStatus('saved');
      return true;
    } catch (err) {
      console.warn('Failed to save onboarding draft to localStorage:', err);
      setSaveStatus('error');
      return false;
    }
  }, []);

  // Sync in-memory state whenever active user / storageKey changes
  useEffect(() => {
    if (currentKeyRef.current !== storageKey) {
      const oldKey = currentKeyRef.current;
      currentKeyRef.current = storageKey;
      const saved = readStoredOnboardingDraft(storageKey);
      setSaveStatus('idle');
      try {
        const guestHandoff = oldKey === 'hola:onboarding:guest'
          && storageKey !== oldKey
          && saved.updatedAt == null
          && dataRef.current.updatedAt != null
          && sessionStorage.getItem('hola:onboarding:guest-session') === dataRef.current.updatedAt;
        if (guestHandoff) {
          const claimed = { ...dataRef.current, ownerKey: storageKey, syncStatus: null };
          persistDraft(storageKey, claimed);
          sessionStorage.removeItem('hola:onboarding:guest-session');
          setData(claimed);
        } else {
          setData(saved);
        }
      } catch {
        setData(saved);
      }
    }
  }, [storageKey, persistDraft]);

  // Reset only in-memory state on global reset event (logout / registration); keep persisted account drafts.
  useEffect(() => {
    const handleReset = () => {
      setData(initialOnboardingData);
      setSaveStatus('idle');
    };
    window.addEventListener('hola:onboarding-reset', handleReset);
    return () => window.removeEventListener('hola:onboarding-reset', handleReset);
  }, []);

  const update = useCallback((changes) => {
    setSaveStatus('saving');
    setData((previous) => {
      const next = {
        ...previous,
        ...changes,
        hasStarted: true,
        hasSeenOnboarding: true,
        version: 1,
        updatedAt: new Date().toISOString(),
        ownerKey: currentKeyRef.current === 'hola:onboarding:guest' ? null : currentKeyRef.current,
      };
      dataRef.current = next;
      persistDraft(currentKeyRef.current, next);
      return next;
    });
  }, [persistDraft]);

  const markStepVisited = useCallback((stepPath, completedStepPath = null) => {
    setData((previous) => {
      const existingCompleted = Array.isArray(previous.completedSteps) ? previous.completedSteps : [];
      const completedSet = new Set(existingCompleted);
      if (completedStepPath) completedSet.add(completedStepPath);
      const nextCompleted = Array.from(completedSet);
      const hasInput = hasOnboardingDraft({ ...previous, completedSteps: nextCompleted });
      const nextLastStep = hasInput || stepPath !== '/onboarding/reason' ? stepPath : previous.lastStep;
      if (
        previous.hasSeenOnboarding
        && previous.lastStep === nextLastStep
        && nextCompleted.length === existingCompleted.length
      ) {
        return previous;
      }
      const next = {
        ...previous,
        hasSeenOnboarding: true,
        hasStarted: hasInput ? true : previous.hasStarted,
        lastStep: nextLastStep,
        completedSteps: nextCompleted,
        version: 1,
        updatedAt: new Date().toISOString(),
        ownerKey: currentKeyRef.current === 'hola:onboarding:guest' ? null : currentKeyRef.current,
      };
      dataRef.current = next;
      persistDraft(currentKeyRef.current, next);
      return next;
    });
  }, [persistDraft]);

  const markSkipped = useCallback(() => {
    setData((previous) => {
      const next = {
        ...previous,
        hasSeenOnboarding: true,
        hasSkippedOnboarding: true,
        version: 1,
        updatedAt: new Date().toISOString(),
        ownerKey: currentKeyRef.current === 'hola:onboarding:guest' ? null : currentKeyRef.current,
      };
      dataRef.current = next;
      persistDraft(currentKeyRef.current, next);
      return next;
    });
  }, [persistDraft]);

  const flushDraft = useCallback(() => {
    if (!hasOnboardingDraft(dataRef.current) && !dataRef.current.hasSeenOnboarding && !dataRef.current.hasSkippedOnboarding) {
      return true;
    }
    return persistDraft(currentKeyRef.current, {
      ...dataRef.current,
      version: 1,
      updatedAt: new Date().toISOString(),
      ownerKey: currentKeyRef.current === 'hola:onboarding:guest' ? null : currentKeyRef.current,
    });
  }, [persistDraft]);

  const reset = useCallback(() => {
    const restarted = {
      ...initialOnboardingData,
      hasSeenOnboarding: true,
      hasSkippedOnboarding: Boolean(dataRef.current?.hasSkippedOnboarding),
      ownerKey: currentKeyRef.current === 'hola:onboarding:guest' ? null : currentKeyRef.current,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      if (currentKeyRef.current === 'hola:onboarding:guest') {
        localStorage.removeItem(currentKeyRef.current);
        sessionStorage.removeItem('hola:onboarding:guest-session');
      } else {
        localStorage.setItem(currentKeyRef.current, JSON.stringify(restarted));
      }
    } catch {
      // Ignore storage removal errors
    }
    dataRef.current = restarted;
    setData(restarted);
    setSaveStatus('idle');
  }, []);

  const value = useMemo(
    () => ({
      data,
      update,
      reset,
      storageKey,
      saveStatus,
      markStepVisited,
      markSkipped,
      flushDraft,
    }),
    [data, update, reset, storageKey, saveStatus, markStepVisited, markSkipped, flushDraft]
  );
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

// Hook đọc/cập nhật dữ liệu khảo sát.
export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return context;
}
