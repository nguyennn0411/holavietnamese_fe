/**
 * Lưu câu trả lời khảo sát ban đầu (lý do, trình độ, mục tiêu, kết quả kiểm tra) theo từng tài khoản.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/features/auth/context/AuthContext';

export const LEGACY_STORAGE_KEY = 'hola:onboarding:v1';

// Khóa lưu trữ riêng cho từng người dùng.
export const getStorageKey = (user) => {
  const id = user?.userId || user?.id;
  if (id && user?.createdAt) {
    return `hola:onboarding:user:${id}:${encodeURIComponent(user.createdAt)}`;
  }
  return 'hola:onboarding:guest';
};

// Deprecated alias for backwards compatibility
export const STORAGE_KEY = LEGACY_STORAGE_KEY;

// Dữ liệu khảo sát ban đầu (rỗng).
export const initialOnboardingData = {
  version: 1,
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
  updatedAt: null,
  placementQuestionIndex: 0,
  placementAnswers: [],
  placementQuestions: null,
  lessonQuestionIndex: 0,
  lessonAnswers: [],
};

// Đọc dữ liệu đã lưu.
const readStored = (key) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return initialOnboardingData;
    const parsed = JSON.parse(raw);
    return parsed?.version === 1 ? { ...initialOnboardingData, ...parsed } : initialOnboardingData;
  } catch {
    return initialOnboardingData;
  }
};

const OnboardingContext = createContext(null);

// Provider khảo sát.
export function OnboardingProvider({ children }) {
  const auth = useAuth();
  const storageKey = useMemo(() => getStorageKey(auth?.user), [auth?.user?.userId, auth?.user?.id, auth?.user?.createdAt]);

  const [data, setData] = useState(() => readStored(storageKey));
  const currentKeyRef = useRef(storageKey);

  // Sync in-memory state whenever active user / storageKey changes
  useEffect(() => {
    if (currentKeyRef.current !== storageKey) {
      const oldKey = currentKeyRef.current;
      currentKeyRef.current = storageKey;
      const saved = readStored(storageKey);
      try {
        const guestHandoff = oldKey === 'hola:onboarding:guest'
          && storageKey !== oldKey
          && saved.updatedAt == null
          && data.updatedAt != null
          && sessionStorage.getItem('hola:onboarding:guest-session') === data.updatedAt;
        if (guestHandoff) {
          const claimed = { ...data, ownerKey: storageKey, syncStatus: null };
          localStorage.setItem(storageKey, JSON.stringify(claimed));
          sessionStorage.removeItem('hola:onboarding:guest-session');
          setData(claimed);
        } else {
          setData(saved);
        }
      } catch {
        setData(saved);
      }
    }
  }, [storageKey]);

  // Listen for global reset event (e.g., logout or new registration)
  useEffect(() => {
    const handleReset = () => {
      setData(initialOnboardingData);
    };
    window.addEventListener('hola:onboarding-reset', handleReset);
    return () => window.removeEventListener('hola:onboarding-reset', handleReset);
  }, []);

  const update = useCallback((changes) => {
    setData((previous) => {
      const next = { ...previous, ...changes, version: 1, updatedAt: new Date().toISOString(),
        ownerKey: currentKeyRef.current === 'hola:onboarding:guest' ? null : currentKeyRef.current };
      try {
        localStorage.setItem(currentKeyRef.current, JSON.stringify(next));
        if (currentKeyRef.current === 'hola:onboarding:guest')
          sessionStorage.setItem('hola:onboarding:guest-session', next.updatedAt);
      } catch (err) {
        console.warn('Failed to save onboarding to localStorage:', err);
      }
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(currentKeyRef.current);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem('hola:onboarding:guest');
      sessionStorage.removeItem('hola:onboarding:guest-session');
    } catch {}
    setData(initialOnboardingData);
  }, []);

  const value = useMemo(() => ({ data, update, reset, storageKey }), [data, update, reset, storageKey]);
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

// Hook đọc/cập nhật dữ liệu khảo sát.
export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return context;
}
