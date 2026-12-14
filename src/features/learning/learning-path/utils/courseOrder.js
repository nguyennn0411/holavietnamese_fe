/**
 * Sắp xếp khóa học theo cấp độ (A1 → C2) và số thứ tự unit.
 */
export const LEVEL_ORDER = Object.freeze(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

const RANGE_PATTERN = /\b(A1|A2|B1|B2|C1|C2)\s*[-–/]\s*(A1|A2|B1|B2|C1|C2)\b/i;
const UNIT_NUMBER_PATTERN = /\b(?:A1|A2|B1|B2|C1|C2)\s*[._-]\s*(\d+)\b/i;
const FOUNDATION_PATTERN = /\b(foundation|nền\s*tảng|nen\s*tang|nhập\s*môn|nhap\s*mon)\b/i;

export const courseIdOf = (item) => item?.courseId ?? item?.id;

// Vị trí cấp độ của khóa học.
export function levelIndexOf(course) {
  const directMin = String(course?.levelMin || '').trim().toUpperCase();
  if (LEVEL_ORDER.includes(directMin)) {
    return LEVEL_ORDER.indexOf(directMin);
  }
  const combined = `${course?.level || ''} ${course?.code || ''} ${course?.title || ''}`;
  const rangeMatch = combined.match(RANGE_PATTERN);
  if (rangeMatch) {
    const a = LEVEL_ORDER.indexOf(rangeMatch[1].toUpperCase());
    const b = LEVEL_ORDER.indexOf(rangeMatch[2].toUpperCase());
    return Math.min(a, b);
  }
  const level = String(course?.level || '').trim().toUpperCase();
  const idx = LEVEL_ORDER.indexOf(level);
  return idx < 0 ? LEVEL_ORDER.length : idx;
}

// Số unit trong tên khóa học.
export function courseUnitNumber(course) {
  for (const field of [course?.code, course?.titleVi, course?.title, course?.slug]) {
    const text = String(field || '').trim();
    if (!text) continue;
    const match = text.match(UNIT_NUMBER_PATTERN);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  const titles = `${course?.titleVi || ''} ${course?.title || ''}`;
  if (FOUNDATION_PATTERN.test(titles)) {
    return 0;
  }
  return Number.MAX_SAFE_INTEGER;
}

// So sánh chuỗi có số theo thứ tự tự nhiên.
const naturalTextCompare = (a, b) =>
  String(a || '').localeCompare(String(b || ''), 'en', { numeric: true, sensitivity: 'base' });

/**
 * Sorts courses strictly by CEFR level (A1 -> C2), then curriculum unit number
 * ("BV-A1-00" / "A2.1" before "A2.2", "A2.10" after "A2.9"), then code/title/id.
 */
export function inCourseOrder(courses = []) {
  return [...courses].sort((a, b) => (
    levelIndexOf(a) - levelIndexOf(b)
    || courseUnitNumber(a) - courseUnitNumber(b)
    || naturalTextCompare(a?.code, b?.code)
    || naturalTextCompare(a?.titleVi, b?.titleVi)
    || naturalTextCompare(a?.title, b?.title)
    || Number(courseIdOf(a) || 0) - Number(courseIdOf(b) || 0)
  ));
}

/**
 * Orders an active learning path in curriculum sequence and marks later courses
 * as pathLocked until every preceding course with published lessons is completed.
 */
export function withSequentialPathLocks(courses = []) {
  const ordered = inCourseOrder(courses);
  let blocked = false;
  let previous = null;

  return ordered.map((course) => {
    const completed = Boolean(course?.courseCompleted);
    const locked = blocked && !completed;
    const next = {
      ...course,
      pathLocked: locked,
    };

    if (locked && previous) {
      next.unlockAfterCourseId = courseIdOf(previous);
      next.unlockAfterTitle = previous.title || previous.titleVi || '';
      next.unlockAfterTitleVi = previous.titleVi || previous.title || '';
    } else {
      delete next.unlockAfterCourseId;
      delete next.unlockAfterTitle;
      delete next.unlockAfterTitleVi;
    }

    const hasPublishedLessons = course?.totalLessons == null ? true : Number(course.totalLessons) > 0;
    if (!completed && hasPublishedLessons) {
      blocked = true;
    }
    previous = next;
    return next;
  });
}

/**
 * Forces non-completed lessons and assessments in a roadmap preview of a locked course
 * to render in LOCKED state so learners cannot skip ahead.
 */
export function lockRoadmapStages(stages = []) {
  return (stages || []).map((stage) => ({
    ...stage,
    lessons: (stage.lessons || []).map((lesson) => (
      lesson?.state === 'COMPLETED' ? lesson : { ...lesson, state: 'LOCKED' }
    )),
    milestone: stage?.milestone?.state === 'COMPLETED'
      ? stage.milestone
      : { ...(stage?.milestone || { type: 'MODULE_CHECKPOINT' }), state: 'LOCKED' },
    assessment: stage?.assessment
      ? (stage.assessment.state === 'COMPLETED' ? stage.assessment : { ...stage.assessment, state: 'LOCKED' })
      : stage?.assessment,
  }));
}
