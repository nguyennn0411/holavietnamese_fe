/**
 * Xây dựng dữ liệu xem trước roadmap (module, bài học, cột mốc/quiz cuối khóa)
 * cho bất kỳ khóa học nào từ dữ liệu chi tiết khóa học thực tế trên hệ thống.
 */
import { courseIdOf } from './courseOrder.js';

export function normalizeCourseIdKey(value) {
  if (value == null) return '';
  const raw = typeof value === 'object' ? courseIdOf(value) : value;
  return raw == null ? '' : String(raw).trim();
}

export function isSameCourseId(a, b) {
  const keyA = normalizeCourseIdKey(a);
  const keyB = normalizeCourseIdKey(b);
  return Boolean(keyA && keyB && keyA === keyB);
}

function unwrapPayload(payload) {
  if (payload && typeof payload === 'object' && !Array.isArray(payload) && payload.result !== undefined) {
    return payload.result;
  }
  return payload;
}

function resolveEnrollmentFlag({ courseDetail, enrollment, fallbackCourse }) {
  const validStatuses = new Set(['ACTIVE', 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']);
  if (typeof enrollment?.isEnrolled === 'boolean') return enrollment.isEnrolled;
  if (typeof enrollment?.enrolled === 'boolean') return enrollment.enrolled;
  if (enrollment?.status && validStatuses.has(String(enrollment.status).toUpperCase())) return true;
  if (courseDetail?.enrollment?.status && validStatuses.has(String(courseDetail.enrollment.status).toUpperCase())) {
    return true;
  }
  if (typeof courseDetail?.isEnrolled === 'boolean') return courseDetail.isEnrolled;
  if (typeof fallbackCourse?.isEnrolled === 'boolean') return fallbackCourse.isEnrolled;
  return false;
}

function normalizeModulesFromCourse(detail, extraLessons = []) {
  const rawModules = Array.isArray(detail?.modules) ? detail.modules : [];
  const courseLessons = Array.isArray(detail?.lessons) ? detail.lessons : [];
  const supplementalLessons = Array.isArray(extraLessons) ? extraLessons : [];

  const lessonById = new Map();
  [...courseLessons, ...supplementalLessons].forEach((lesson) => {
    if (lesson?.id != null) {
      const key = String(lesson.id);
      lessonById.set(key, { ...(lessonById.get(key) || {}), ...lesson });
    }
  });

  if (rawModules.length > 0) {
    const usedLessonIds = new Set();
    const normalizedModules = rawModules.map((mod, idx) => {
      const modId = mod?.id ?? `module-${idx + 1}`;
      const modLessonsRaw = Array.isArray(mod?.lessons) ? mod.lessons : [];
      const mergedLessons = modLessonsRaw.map((lesson) => {
        if (lesson?.id == null) return lesson;
        const key = String(lesson.id);
        usedLessonIds.add(key);
        const extra = lessonById.get(key);
        return extra ? { ...extra, ...lesson, learningStatus: lesson.learningStatus || extra.learningStatus } : lesson;
      });

      // Attach supplemental lessons that reference this moduleId if module.lessons was omitted
      lessonById.forEach((lesson, key) => {
        if (!usedLessonIds.has(key) && lesson?.moduleId != null && String(lesson.moduleId) === String(mod?.id)) {
          usedLessonIds.add(key);
          mergedLessons.push(lesson);
        }
      });

      return {
        ...mod,
        id: modId,
        title: mod?.title || mod?.titleEn || mod?.titleVi || mod?.metadata?.titleVi || '',
        titleVi: mod?.titleVi || mod?.metadata?.titleVi || mod?.title || '',
        titleEn: mod?.titleEn || mod?.metadata?.titleEn || mod?.title || '',
        description: mod?.description || mod?.metadata?.descriptionEn || mod?.descriptionEn || '',
        descriptionVi: mod?.descriptionVi || mod?.metadata?.descriptionVi || mod?.description || '',
        descriptionEn: mod?.descriptionEn || mod?.metadata?.descriptionEn || mod?.description || '',
        lessons: mergedLessons,
      };
    });

    const ungrouped = [];
    lessonById.forEach((lesson, key) => {
      if (!usedLessonIds.has(key)) {
        ungrouped.push(lesson);
      }
    });

    if (ungrouped.length > 0) {
      normalizedModules.push({
        id: `ungrouped-${courseIdOf(detail) ?? 'course'}`,
        title: 'Additional Lessons',
        titleVi: 'Bài học bổ sung',
        titleEn: 'Additional Lessons',
        lessons: ungrouped,
      });
    }

    return normalizedModules;
  }

  const allLessons = lessonById.size > 0
    ? Array.from(lessonById.values())
    : [...courseLessons, ...supplementalLessons];

  if (allLessons.length === 0) {
    return [];
  }

  // Group by lesson.moduleId when modules array is absent on course payload
  const groupedByModule = new Map();
  const ungrouped = [];
  allLessons.forEach((lesson) => {
    if (lesson?.moduleId != null) {
      const mKey = String(lesson.moduleId);
      if (!groupedByModule.has(mKey)) {
        groupedByModule.set(mKey, {
          id: lesson.moduleId,
          title: lesson.moduleTitle || `Module ${groupedByModule.size + 1}`,
          titleVi: lesson.moduleTitleVi || lesson.moduleTitle || `Học phần ${groupedByModule.size + 1}`,
          titleEn: lesson.moduleTitleEn || lesson.moduleTitle || `Module ${groupedByModule.size + 1}`,
          lessons: [],
        });
      }
      groupedByModule.get(mKey).lessons.push(lesson);
    } else {
      ungrouped.push(lesson);
    }
  });

  if (groupedByModule.size > 0) {
    const grouped = Array.from(groupedByModule.values());
    if (ungrouped.length > 0) {
      grouped.push({
        id: `ungrouped-${courseIdOf(detail) ?? 'course'}`,
        title: 'Additional Lessons',
        titleVi: 'Bài học bổ sung',
        titleEn: 'Additional Lessons',
        lessons: ungrouped,
      });
    }
    return grouped;
  }

  return [
    {
      id: `course-module-${courseIdOf(detail) ?? '1'}`,
      title: 'Course Content',
      titleVi: 'Nội dung khóa học',
      titleEn: 'Course Content',
      lessons: allLessons,
    },
  ];
}

export function buildCourseRoadmapPreview({
  courseId,
  courseDetail,
  lessonsList = [],
  enrollment = null,
  fallbackCourse = null,
}) {
  const detail = unwrapPayload(courseDetail) || {};
  const resolvedId = courseIdOf(detail) ?? courseIdOf(fallbackCourse) ?? courseId;
  const isEnrolled = resolveEnrollmentFlag({
    courseDetail: detail,
    enrollment: unwrapPayload(enrollment),
    fallbackCourse,
  });
  const pathLocked = Boolean(fallbackCourse?.pathLocked ?? detail?.pathLocked);

  const roadmapCourse = {
    ...(fallbackCourse || {}),
    ...detail,
    id: resolvedId,
    courseId: resolvedId,
    title: detail.title || fallbackCourse?.title || '',
    titleVi: detail.titleVi || detail.title_vi || fallbackCourse?.titleVi || detail.title || fallbackCourse?.title || '',
    titleEn: detail.titleEn || detail.title_en || fallbackCourse?.titleEn || detail.title || fallbackCourse?.title || '',
    description: detail.description || fallbackCourse?.description || '',
    descriptionVi: detail.descriptionVi || detail.description_vi || fallbackCourse?.descriptionVi || detail.description || '',
    descriptionEn: detail.descriptionEn || detail.description_en || fallbackCourse?.descriptionEn || detail.description || '',
    level: detail.level || fallbackCourse?.level || '',
    levelMin: detail.levelMin ?? fallbackCourse?.levelMin ?? detail.level ?? fallbackCourse?.level ?? '',
    levelMax: detail.levelMax ?? fallbackCourse?.levelMax ?? detail.level ?? fallbackCourse?.level ?? '',
    isEnrolled,
    pathLocked,
  };

  const modules = normalizeModulesFromCourse(detail, unwrapPayload(lessonsList));
  let previousCompleted = true;

  const stagesWithLessons = modules.map((mod, idx) => {
    const rawLessons = Array.isArray(mod.lessons) ? mod.lessons : [];
    const lessons = rawLessons.map((lesson, lessonIdx) => {
      const rawStatus = String(lesson?.state || lesson?.learningStatus || '').toUpperCase();
      const isCompleted = rawStatus === 'COMPLETED';
      const isInProgress = rawStatus === 'IN_PROGRESS';

      let state = 'LOCKED';
      let canAccess = false;
      let lockReason = !isEnrolled
        ? 'ENROLLMENT_REQUIRED'
        : pathLocked
          ? 'PATH_COURSE_LOCKED'
          : 'LESSON_LOCKED';

      if (isCompleted) {
        state = 'COMPLETED';
        canAccess = isEnrolled && !pathLocked;
        lockReason = undefined;
      } else if (isEnrolled && !pathLocked && !lesson?.isLocked && previousCompleted) {
        state = isInProgress ? 'IN_PROGRESS' : 'AVAILABLE';
        canAccess = true;
        lockReason = undefined;
        previousCompleted = false;
      } else {
        previousCompleted = false;
      }

      return {
        ...lesson,
        id: lesson?.id ?? `lesson-${idx + 1}-${lessonIdx + 1}`,
        title: lesson?.title || lesson?.titleEn || lesson?.titleVi || '',
        titleVi: lesson?.titleVi || lesson?.title || '',
        titleEn: lesson?.titleEn || lesson?.title || '',
        description: lesson?.description || lesson?.objectiveEn || '',
        descriptionVi: lesson?.descriptionVi || lesson?.objectiveVi || lesson?.description || '',
        descriptionEn: lesson?.descriptionEn || lesson?.objectiveEn || lesson?.description || '',
        state,
        canAccess,
        ...(lockReason ? { lockReason } : {}),
      };
    });

    return {
      id: mod.id ?? `stage-${idx + 1}`,
      title: mod.title,
      titleVi: mod.titleVi,
      titleEn: mod.titleEn,
      description: mod.description,
      descriptionVi: mod.descriptionVi,
      descriptionEn: mod.descriptionEn,
      lessons,
      rawAssessment: mod.assessment || mod.quiz || null,
    };
  });

  const allCourseLessonsCompleted = stagesWithLessons.length > 0
    && stagesWithLessons.every(stage => stage.lessons.length > 0 && stage.lessons.every(l => l.state === 'COMPLETED'));

  const finalQuizId = detail?.finalAssessmentQuizId
    ?? detail?.finalQuizId
    ?? detail?.finalQuiz?.id
    ?? fallbackCourse?.finalQuizId
    ?? null;
  const finalQuizPassed = Boolean(detail?.finalQuizPassed ?? fallbackCourse?.finalQuizPassed);

  const roadmap = stagesWithLessons.map((stage, idx) => {
    const isLastStage = idx === stagesWithLessons.length - 1;
    const allModuleLessonsDone = stage.lessons.length > 0 && stage.lessons.every(l => l.state === 'COMPLETED');
    const defaultLockReason = !isEnrolled
      ? 'ENROLLMENT_REQUIRED'
      : pathLocked
        ? 'PATH_COURSE_LOCKED'
        : 'FINAL_ASSESSMENT_LOCKED';

    let assessment = stage.rawAssessment ? { ...stage.rawAssessment } : null;
    if (!assessment && isLastStage && finalQuizId != null) {
      assessment = {
        id: finalQuizId,
        title: detail?.finalQuiz?.title || 'Final Course Assessment',
        titleVi: detail?.finalQuiz?.titleVi || 'Bài kiểm tra cuối khóa',
        titleEn: detail?.finalQuiz?.titleEn || detail?.finalQuiz?.title || 'Final Course Assessment',
      };
    }

    let milestoneState = 'LOCKED';
    if (assessment) {
      if (assessment.state === 'COMPLETED' || (isLastStage && finalQuizPassed)) {
        milestoneState = 'COMPLETED';
      } else if (isEnrolled && !pathLocked && (isLastStage ? allCourseLessonsCompleted : allModuleLessonsDone)) {
        milestoneState = 'AVAILABLE';
      }
      assessment = {
        ...assessment,
        state: milestoneState,
        ...(milestoneState === 'LOCKED' ? { lockReason: assessment.lockReason || defaultLockReason } : {}),
      };
    } else if (isEnrolled && !pathLocked && allModuleLessonsDone) {
      milestoneState = 'COMPLETED';
    }

    const { rawAssessment: _omit, ...cleanStage } = stage;
    return {
      ...cleanStage,
      milestone: {
        type: assessment && isLastStage ? 'FINAL_ASSESSMENT' : 'MODULE_CHECKPOINT',
        state: milestoneState,
      },
      ...(assessment ? { assessment } : {}),
    };
  });

  return {
    roadmapCourse,
    roadmap,
    roadmapPreview: !isEnrolled,
  };
}

export async function fetchCourseRoadmapPreview(
  courseId,
  fallbackCourse = null,
  { signal, loaders } = {},
) {
  let detailLoader = loaders?.detail;
  let enrollmentLoader = loaders?.enrollmentStatus;
  let lessonsLoader = loaders?.lessons;

  if (!detailLoader || !enrollmentLoader) {
    const { courseService } = await import('@/features/learning/course/api/courseService');
    detailLoader = detailLoader || ((id) => courseService.detail(id));
    enrollmentLoader = enrollmentLoader || ((id) => courseService.enrollmentStatus(id));
  }

  const [detailRes, enrollmentRes] = await Promise.allSettled([
    detailLoader(courseId),
    enrollmentLoader(courseId),
  ]);

  if (signal?.aborted) {
    const abortErr = new Error('Request aborted');
    abortErr.name = 'AbortError';
    throw abortErr;
  }

  if (detailRes.status !== 'fulfilled' || !detailRes.value) {
    throw detailRes.reason || new Error('Không thể tải nội dung lộ trình của khóa học này.');
  }

  const courseDetail = unwrapPayload(detailRes.value);
  const enrollment = enrollmentRes.status === 'fulfilled' ? enrollmentRes.value : null;

  let lessonsList = [];
  const hasEmbeddedLessons = (Array.isArray(courseDetail?.modules)
    && courseDetail.modules.some(mod => Array.isArray(mod?.lessons) && mod.lessons.length > 0))
    || (Array.isArray(courseDetail?.lessons) && courseDetail.lessons.length > 0);

  if (!hasEmbeddedLessons) {
    try {
      if (!lessonsLoader) {
        const { httpClient } = await import('@/shared/api/httpClient');
        lessonsLoader = (id, reqSignal) => httpClient(`/courses/${id}/lessons`, reqSignal ? { signal: reqSignal } : {});
      }
      const fetched = await lessonsLoader(courseId, signal);
      const unwrapped = unwrapPayload(fetched);
      if (Array.isArray(unwrapped)) {
        lessonsList = unwrapped;
      }
    } catch {
      // Unenrolled or empty course lessons endpoint may reject; fall back to courseDetail modules.
    }
  }

  return buildCourseRoadmapPreview({
    courseId,
    courseDetail,
    lessonsList,
    enrollment,
    fallbackCourse,
  });
}
