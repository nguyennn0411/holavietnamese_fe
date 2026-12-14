/**
 * Hook tải danh sách bài học (khóa tuần tự) và thông tin tiếp tục khóa học.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { courseService } from '@/features/learning/course/api/courseService';
import { learningService } from '@/features/learning/api/learningService';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { applySequentialLessonLocks, isLessonCompleted } from '@/features/learning/lesson/utils/lessonAccess';

// Danh sách bài của khóa.
export function useLessons(courseId) {
  return useAsyncResource(useCallback(() => learningService.lessons(courseId), [courseId]));
}

/**
 * Separates course-level data loading (course metadata, ordered lessons,
 * enrollment progress) from lesson-level activation (`learningService.start`),
 * so navigating between lessons in the same course keeps the workspace,
 * header, and sidebar mounted without full-page reloads or flickering.
 */
export function useLearning(courseId, lessonId) {
  const [courseState, setCourseState] = useState({
    courseId: null,
    course: null,
    lessons: [],
    progress: null,
    loading: true,
    error: null,
  });
  const [courseRevision, setCourseRevision] = useState(0);
  const courseSeqRef = useRef(0);

  const [startedLessonsById, setStartedLessonsById] = useState({});
  const [lessonError, setLessonError] = useState(null);
  const startSeqRef = useRef(0);

  // 1. Course-level loader — runs ONLY when courseId changes or reload() is explicitly triggered
  useEffect(() => {
    const seq = ++courseSeqRef.current;
    const isSameCourse = String(courseState.courseId) === String(courseId);

    if (!isSameCourse) {
      setCourseState({
        courseId,
        course: null,
        lessons: [],
        progress: null,
        loading: true,
        error: null,
      });
      setStartedLessonsById({});
      setLessonError(null);
    }

    let cancelled = false;
    Promise.all([
      courseService.detail(courseId),
      learningService.lessons(courseId),
      learningService.progress(courseId),
    ]).then(
      ([course, rawLessons, progress]) => {
        if (cancelled || courseSeqRef.current !== seq) return;
        const sequencedLessons = applySequentialLessonLocks(rawLessons);
        setCourseState({
          courseId,
          course,
          lessons: sequencedLessons,
          progress,
          loading: false,
          error: null,
        });
      },
      (error) => {
        if (cancelled || courseSeqRef.current !== seq) return;
        setCourseState((prev) => ({
          ...prev,
          courseId,
          loading: false,
          error,
        }));
      }
    );

    return () => {
      cancelled = true;
    };
  }, [courseId, courseRevision]);

  const sequencedLessons = courseState.lessons;
  const lessonIndex = useMemo(
    () => sequencedLessons.findIndex((l) => String(l.id) === String(lessonId)),
    [sequencedLessons, lessonId]
  );
  const requestedLesson = lessonIndex >= 0 ? sequencedLessons[lessonIndex] : null;
  const isLocked = Boolean(requestedLesson?.isLocked);

  // 2. Lesson-level activation — calls learningService.start(lessonId) once per lesson switch
  //    to preserve backend access validation, session tracking, and lastAccessedLessonId.
  useEffect(() => {
    if (courseState.loading || !courseState.course || !requestedLesson || isLocked) {
      return;
    }

    const seq = ++startSeqRef.current;
    let cancelled = false;
    setLessonError(null);

    learningService.start(lessonId).then(
      (startedLesson) => {
        if (cancelled || startSeqRef.current !== seq) return;
        if (startedLesson && String(startedLesson.id) === String(lessonId)) {
          setStartedLessonsById((prev) => ({
            ...prev,
            [String(lessonId)]: startedLesson,
          }));
        }
      },
      (error) => {
        if (cancelled || startSeqRef.current !== seq) return;
        // Only surface fatal access/auth errors; preserve workspace for transient failures
        if (error?.status === 401 || error?.status === 403) {
          setLessonError(error);
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [courseId, lessonId, courseState.loading, Boolean(courseState.course), Boolean(requestedLesson), isLocked]);

  const reload = useCallback(() => {
    setCourseRevision((v) => v + 1);
  }, []);

  const updateCourseProgress = useCallback((nextProgress) => {
    if (!nextProgress) return;
    setCourseState((prev) => ({
      ...prev,
      progress: nextProgress,
    }));
  }, []);

  const data = useMemo(() => {
    if (!courseState.course || String(courseState.courseId) !== String(courseId)) {
      return null;
    }
    if (lessonIndex < 0) {
      return null;
    }

    if (isLocked) {
      const requiredLesson = sequencedLessons
        .slice(0, lessonIndex)
        .find((item) => !isLessonCompleted(item));
      return {
        course: courseState.course,
        lesson: requestedLesson,
        lessons: sequencedLessons,
        progress: courseState.progress,
        locked: true,
        requiredLesson,
      };
    }

    const started = startedLessonsById[String(lessonId)];
    const activeLesson = started
      ? { ...requestedLesson, ...started, isLocked: false }
      : { ...requestedLesson, isLocked: false };

    return {
      course: courseState.course,
      lesson: activeLesson,
      lessons: sequencedLessons.map((item) =>
        String(item.id) === String(activeLesson.id)
          ? { ...item, ...activeLesson, isLocked: false }
          : item
      ),
      progress: courseState.progress,
      locked: false,
      requiredLesson: null,
    };
  }, [
    courseState.course,
    courseState.courseId,
    courseState.progress,
    courseId,
    lessonId,
    lessonIndex,
    isLocked,
    requestedLesson,
    sequencedLessons,
    startedLessonsById,
  ]);

  const notFoundError = useMemo(() => {
    if (!courseState.loading && courseState.course && lessonIndex < 0) {
      return new Error('This lesson is not part of this course.');
    }
    return null;
  }, [courseState.loading, courseState.course, lessonIndex]);

  return {
    data,
    loading: courseState.loading && !data,
    error: courseState.error || lessonError || notFoundError,
    isValidating: courseState.loading,
    reload,
    updateCourseProgress,
  };
}

// Thông tin tiếp tục học.
export function useResumeCourse(courseId) {
  return useAsyncResource(useCallback(async () => {
    const [courses, lessons] = await Promise.all([
      courseService.myCourses(),
      learningService.lessons(courseId),
    ]);
    const course = courses.find((c) => String(c.courseId) === String(courseId));
    let target = lessons.find((l) => String(l.id) === String(course?.lastAccessedLessonId));
    if (target && isLessonCompleted(target)) {
      const idx = lessons.findIndex((l) => String(l.id) === String(target.id));
      target =
        lessons.slice(idx + 1).find((l) => !isLessonCompleted(l)) ||
        lessons.find((l) => !isLessonCompleted(l)) ||
        target;
    } else if (!target) {
      target = lessons.find((l) => !isLessonCompleted(l)) || lessons[0];
    }
    return target?.id || null;
  }, [courseId]));
}
