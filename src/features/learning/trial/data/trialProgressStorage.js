/**
 * Lưu tiến độ học thử của khách trong localStorage (chuyển lên tài khoản sau khi đăng ký).
 */
const STORAGE_KEY = 'hola:trial-progress:v1';

const EMPTY_STATE = {
  completedActivities: {},
  quizResults: {},
  lastVisited: {},
};

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage restriction errors in sandboxed/private browsers
  }
  return null;
}

// Đọc tiến độ.
export function readTrialProgress() {
  const storage = getStorage();
  if (!storage) return { ...EMPTY_STATE };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_STATE };
    const parsed = JSON.parse(raw);
    return {
      completedActivities: parsed?.completedActivities && typeof parsed.completedActivities === 'object' ? parsed.completedActivities : {},
      quizResults: parsed?.quizResults && typeof parsed.quizResults === 'object' ? parsed.quizResults : {},
      lastVisited: parsed?.lastVisited && typeof parsed.lastVisited === 'object' ? parsed.lastVisited : {},
    };
  } catch {
    return { ...EMPTY_STATE };
  }
}

function writeTrialProgress(nextState) {
  const storage = getStorage();
  if (!storage) return nextState;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    window.dispatchEvent(new CustomEvent('hola:trial-progress-updated'));
  } catch {
    // Ignore quota or private-browsing errors
  }
  return nextState;
}

// Đánh dấu hoạt động hoàn thành.
export function markTrialActivityComplete(activityId) {
  const state = readTrialProgress();
  if (!activityId) return state;
  const next = {
    ...state,
    completedActivities: {
      ...state.completedActivities,
      [activityId]: { completedAt: new Date().toISOString() },
    },
  };
  return writeTrialProgress(next);
}

// Lưu kết quả bài kiểm tra.
export function saveTrialQuizResult(quizKey, result, linkedActivityId = null) {
  const state = readTrialProgress();
  const prevBest = state.quizResults[quizKey];
  const bestScore = Math.max(prevBest?.scorePercent ?? 0, result.scorePercent ?? 0);
  const passed = Boolean(prevBest?.passed || result.passed);

  const nextCompletedActivities = { ...state.completedActivities };
  if (linkedActivityId) {
    nextCompletedActivities[linkedActivityId] = { completedAt: new Date().toISOString() };
  }

  const next = {
    ...state,
    completedActivities: nextCompletedActivities,
    quizResults: {
      ...state.quizResults,
      [quizKey]: {
        scorePercent: result.scorePercent,
        bestScore,
        passed,
        correctCount: result.correctCount,
        totalQuestions: result.totalQuestions,
        completedAt: new Date().toISOString(),
      },
    },
  };
  return writeTrialProgress(next);
}

// Ghi bài học vừa xem.
export function recordLastVisitedLesson(courseSlug, lessonSlug) {
  const state = readTrialProgress();
  if (!courseSlug || !lessonSlug) return state;
  if (state.lastVisited[courseSlug] === lessonSlug) return state;
  const next = {
    ...state,
    lastVisited: {
      ...state.lastVisited,
      [courseSlug]: lessonSlug,
    },
  };
  return writeTrialProgress(next);
}

// Xóa tiến độ.
export function resetTrialProgress(course = null) {
  if (!course) {
    return writeTrialProgress({ ...EMPTY_STATE });
  }
  const state = readTrialProgress();
  const actIds = new Set();
  const quizKeys = new Set(Object.keys(course.quizzes || {}));
  (course.lessons || []).forEach((lesson) => {
    (lesson.activities || []).forEach((act) => actIds.add(act.id));
  });

  const completedActivities = Object.fromEntries(
    Object.entries(state.completedActivities).filter(([id]) => !actIds.has(id)),
  );
  const quizResults = Object.fromEntries(
    Object.entries(state.quizResults).filter(([key]) => !quizKeys.has(key)),
  );
  const lastVisited = { ...state.lastVisited };
  delete lastVisited[course.slug];

  return writeTrialProgress({ completedActivities, quizResults, lastVisited });
}

// Tính tiến độ bài / khóa.
export function computeLessonProgress(lesson, progressState = readTrialProgress()) {
  const activities = lesson?.activities || [];
  const completedList = activities
    .filter((act) => {
      if (progressState.completedActivities?.[act.id]) return true;
      if (act.activityType === 'QUIZ' && act.quizKey && progressState.quizResults?.[act.quizKey]) {
        return true;
      }
      return false;
    })
    .map((act) => ({ activityId: act.id, status: 'COMPLETED' }));

  const totalCount = activities.length;
  const completedCount = completedList.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    progressPercent,
    completedCount,
    totalCount,
    isCompleted: totalCount > 0 && completedCount === totalCount,
    activities: completedList,
  };
}

export function computeCourseProgress(course, progressState = readTrialProgress()) {
  const lessons = course?.lessons || [];
  let completedLessons = 0;
  let completedActivities = 0;
  let totalActivities = 0;
  let firstIncompleteSlug = null;

  lessons.forEach((lesson) => {
    const lp = computeLessonProgress(lesson, progressState);
    completedActivities += lp.completedCount;
    totalActivities += lp.totalCount;
    if (lp.isCompleted) {
      completedLessons += 1;
    } else if (!firstIncompleteSlug) {
      firstIncompleteSlug = lesson.slug;
    }
  });

  const totalLessons = lessons.length;
  const progressPercentage = totalActivities > 0
    ? Math.round((completedActivities / totalActivities) * 100)
    : 0;

  const quizKeys = Object.keys(course?.quizzes || {});
  const passedQuizzes = quizKeys.filter((k) => progressState.quizResults?.[k]?.passed).length;

  const lastVisitedSlug = progressState.lastVisited?.[course?.slug];
  const validLastVisited = lessons.some((l) => l.slug === lastVisitedSlug) ? lastVisitedSlug : null;

  return {
    completedLessons,
    totalLessons,
    completedActivities,
    totalActivities,
    progressPercentage,
    passedQuizzes,
    totalQuizzes: quizKeys.length,
    resumeLessonSlug: validLastVisited || firstIncompleteSlug || lessons[0]?.slug || null,
    hasStarted: completedActivities > 0 || Boolean(validLastVisited),
    isCompleted: totalLessons > 0 && completedLessons === totalLessons,
  };
}

// Tổng hợp tiến độ để gửi khi đăng ký.
export function collectTrialSummaryForRegister(progressState = readTrialProgress()) {
  const quizEntries = Object.entries(progressState.quizResults || {});
  if (!quizEntries.length) return undefined;
  return quizEntries.map(([quizKey, result]) => ({
    quizKey,
    scorePercent: result.scorePercent,
    passed: result.passed,
  }));
}
