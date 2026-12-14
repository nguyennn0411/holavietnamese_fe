/**
 * Quản lý trạng thái thanh bên AI: mở/đóng, độ rộng (kéo thay đổi), ngữ cảnh bài học hiện tại.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { isActiveTestFresh, isTestRoute, readActiveTest } from '@/features/learning/shared/utils/activeTest';

const AiSidebarContext = createContext(null);

const STORAGE_WIDTH_KEY = 'hola:ai-sidebar-width';
const STORAGE_OPEN_KEY = 'hola:ai-sidebar-open';

// Giới hạn độ rộng theo kích thước màn hình.
const getMinAllowedWidth = () => {
  if (typeof window === 'undefined') return 420;
  // Kích cỡ tối thiểu (min) là 22% màn hình
  return Math.round(window.innerWidth * 0.22);
};

const getMaxAllowedWidth = () => {
  if (typeof window === 'undefined') return 576;
  // Kích cỡ tối đa (max) là 30% màn hình
  return Math.round(window.innerWidth * 0.30);
};

const getDefaultWidth = () => {
  return getMinAllowedWidth();
};

// Provider thanh bên AI.
export function AiSidebarProvider({ children, isSidebarCollapsed, setIsSidebarCollapsed }) {
  const location = useLocation();

  // Kích cỡ mặc định khi mở luôn là min (22% màn hình)
  const [width, setWidthState] = useState(() => {
    return getDefaultWidth();
  });

  // Đảm bảo độ rộng luôn nằm trong khoảng [22%, 30%] khi resize cửa sổ
  useEffect(() => {
    const handleWindowResize = () => {
      const minW = getMinAllowedWidth();
      const maxW = getMaxAllowedWidth();
      setWidthState((prev) => {
        if (prev < minW) return minW;
        if (prev > maxW) return maxW;
        return prev;
      });
    };

    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, []);

  // Open state
  const [isOpen, setIsOpenState] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_OPEN_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Current learning context (e.g. lesson title, course title)
  const [learningContext, setLearningContext] = useState(null);

  // Initial prompt queued from another page (e.g. Lesson "Ask AI")
  const [pendingPrompt, setPendingPrompt] = useState(null);

  // Set by the learning-path final assessment while its questions are open.
  const [isAssessmentActive, setAssessmentActive] = useState(false);

  // Safety: never show Hola AI during tests or on the full standalone /ai-tutor page
  // Test routes: /quizzes/:id, /quiz-attempts/:id and their /courses/:courseId(/lessons/:lessonId) variants,
  // trial quizzes and the placement test (result pages stay allowed). See isTestRoute().
  const isQuizRoute = isTestRoute(location.pathname);
  const isStandaloneAiTutor = location.pathname === '/ai-tutor';

  // A quiz started in another tab of this browser also hides Hola AI here (the server blocks it anyway).
  const [isTestOpenElsewhere, setTestOpenElsewhere] = useState(() => isActiveTestFresh(readActiveTest()));
  useEffect(() => {
    const refresh = () => setTestOpenElsewhere(isActiveTestFresh(readActiveTest()));
    refresh();
    const timer = setInterval(refresh, 3000);
    window.addEventListener('storage', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', refresh);
    };
  }, [location.pathname]);

  const isTestActive = isQuizRoute || isAssessmentActive || isTestOpenElsewhere;
  const isEligible = !isTestActive && !isStandaloneAiTutor;

  // Entering a test closes the chat for good, so it does not pop back open afterwards.
  useEffect(() => {
    if (!isTestActive) return;
    setIsOpenState(false);
    try {
      localStorage.setItem(STORAGE_OPEN_KEY, 'false');
    } catch {
      // Ignore
    }
  }, [isTestActive]);

  const setWidth = useCallback((newWidth) => {
    const minW = getMinAllowedWidth();
    const maxW = getMaxAllowedWidth();
    // Giới hạn trong khoảng min 22% đến max 30% màn hình
    const clamped = Math.max(minW, Math.min(maxW, newWidth));
    setWidthState(clamped);
    try {
      localStorage.setItem(STORAGE_WIDTH_KEY, String(clamped));
    } catch {
      // Ignore localStorage error
    }
  }, []);

  const openAiSidebar = useCallback((prompt = null) => {
    if (!isEligible) return;
    setIsOpenState(true);
    try {
      const defaultW = getDefaultWidth();
      localStorage.setItem(STORAGE_WIDTH_KEY, String(defaultW));
      localStorage.setItem(STORAGE_OPEN_KEY, 'true');
      setWidthState(defaultW);
    } catch {
      // Ignore
    }

    // Requirement: When AI is opened, automatically collapse the left sidebar!
    if (setIsSidebarCollapsed) {
      setIsSidebarCollapsed(true);
      try {
        localStorage.setItem('hola:sidebar-collapsed', 'true');
        localStorage.setItem('hola:learner-sidebar', 'collapsed');
        localStorage.setItem('hola:guest-sidebar', 'collapsed');
      } catch {
        // Ignore
      }
    }

    if (prompt) {
      setPendingPrompt(prompt);
    }
  }, [isEligible, setIsSidebarCollapsed]);

  const closeAiSidebar = useCallback(() => {
    setIsOpenState(false);
    try {
      localStorage.setItem(STORAGE_OPEN_KEY, 'false');
    } catch {
      // Ignore
    }
  }, []);

  // Logging out closes the chat and forgets the lesson it was about: the next visitor (a guest or
  // another account) must not see the previous learner's conversation.
  useEffect(() => {
    const handleTokenChange = (event) => {
      if (event?.detail?.token) return;
      closeAiSidebar();
      setLearningContext(null);
      setPendingPrompt(null);
    };
    window.addEventListener('hola:auth-token-changed', handleTokenChange);
    return () => window.removeEventListener('hola:auth-token-changed', handleTokenChange);
  }, [closeAiSidebar]);

  const toggleAiSidebar = useCallback(() => {
    if (isOpen) {
      closeAiSidebar();
    } else {
      openAiSidebar();
    }
  }, [isOpen, closeAiSidebar, openAiSidebar]);

  const clearPendingPrompt = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  const value = useMemo(() => ({
    isOpen: isOpen && isEligible,
    rawIsOpen: isOpen,
    isEligible,
    isTestActive,
    setAssessmentActive,
    width,
    setWidth,
    learningContext,
    setLearningContext,
    pendingPrompt,
    clearPendingPrompt,
    openAiSidebar,
    closeAiSidebar,
    toggleAiSidebar,
  }), [
    isOpen,
    isEligible,
    isTestActive,
    width,
    setWidth,
    learningContext,
    pendingPrompt,
    clearPendingPrompt,
    openAiSidebar,
    closeAiSidebar,
    toggleAiSidebar,
  ]);

  return (
    <AiSidebarContext.Provider value={value}>
      {children}
    </AiSidebarContext.Provider>
  );
}

// Hook điều khiển thanh bên AI.
export function useAiSidebar() {
  const context = useContext(AiSidebarContext);
  if (!context) {
    return {
      isOpen: false,
      isEligible: false,
      isTestActive: false,
      setAssessmentActive: () => {},
      width: 345,
      setWidth: () => {},
      learningContext: null,
      setLearningContext: () => {},
      pendingPrompt: null,
      clearPendingPrompt: () => {},
      openAiSidebar: () => {},
      closeAiSidebar: () => {},
      toggleAiSidebar: () => {},
    };
  }
  return context;
}
