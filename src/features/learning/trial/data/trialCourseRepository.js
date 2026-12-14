/**
 * Dữ liệu khóa học thử: lấy khóa, bài, bài kiểm tra và chấm điểm tại máy.
 */
import rawData from './trialCoursesFull.json' with { type: 'json' };

// Chuẩn hóa dữ liệu khóa học.
function hydrateCourse(rawCourse) {
  if (!rawCourse) return null;
  const lessonBySlug = new Map((rawCourse.lessons || []).map((l) => [l.slug, l]));
  const modules = (rawCourse.modules || []).map((mod) => ({
    ...mod,
    lessons: (mod.lessonSlugs || []).map((slug) => lessonBySlug.get(slug)).filter(Boolean),
  }));
  return {
    ...rawCourse,
    modules,
  };
}

const HYDRATED_COURSES = (rawData?.courses || []).map(hydrateCourse);

export function getTrialCourses() {
  return HYDRATED_COURSES;
}

export function getTrialCourse(courseSlug) {
  if (!courseSlug) return null;
  return HYDRATED_COURSES.find(
    (c) => c.slug === courseSlug || c.id === courseSlug || c.code?.toLowerCase() === String(courseSlug).toLowerCase(),
  ) || null;
}

export function getTrialLesson(courseSlug, lessonSlug) {
  const course = getTrialCourse(courseSlug);
  if (!course) return { course: null, lesson: null };
  const lesson = (course.lessons || []).find(
    (l) => l.slug === lessonSlug || l.id === lessonSlug || l.lessonKey?.toLowerCase() === String(lessonSlug).toLowerCase(),
  ) || null;
  return { course, lesson };
}

export function getTrialQuiz(courseSlug, quizKey) {
  const course = getTrialCourse(courseSlug);
  if (!course) return { course: null, quiz: null, lesson: null };
  const quiz = course.quizzes?.[quizKey]
    || Object.values(course.quizzes || {}).find((q) => q.quizKey?.toLowerCase() === String(quizKey).toLowerCase())
    || null;
  if (!quiz) return { course, quiz: null, lesson: null };
  const lesson = (course.lessons || []).find((l) => l.lessonKey === quiz.lessonKey) || null;
  return { course, quiz, lesson };
}

// Chấm bài kiểm tra thử.
export function gradeTrialQuiz(quiz, answersMap = {}) {
  const questions = quiz?.questions || [];
  let totalPoints = 0;
  let earnedPoints = 0;
  let correctCount = 0;

  const items = questions.map((question) => {
    const pts = Number(question.points) || 1;
    totalPoints += pts;

    const userAnswer = answersMap[question.questionId] || null;
    const expectedIds = (question.correctAnswer?.optionIds || []).map(String).sort();
    const chosenIds = (userAnswer?.optionIds || []).map(String).sort();

    const isCorrect =
      expectedIds.length > 0 &&
      expectedIds.length === chosenIds.length &&
      expectedIds.every((id, i) => id === chosenIds[i]);

    if (isCorrect) {
      earnedPoints += pts;
      correctCount += 1;
    }

    return {
      questionId: question.questionId,
      questionType: question.questionType,
      prompt: question.prompt,
      promptVi: question.promptVi,
      promptEn: question.promptEn,
      options: question.options || [],
      userAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect,
      points: pts,
      earnedPoints: isCorrect ? pts : 0,
      explanationVi: question.explanationVi || '',
      explanationEn: question.explanationEn || '',
    };
  });

  const scorePercent = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const passingScore = Number(quiz?.passingScore ?? 80);
  const passed = scorePercent >= passingScore;

  return {
    quizKey: quiz?.quizKey || quiz?.id,
    quizTitle: quiz?.title || '',
    quizTitleVi: quiz?.titleVi || '',
    totalQuestions: questions.length,
    correctCount,
    totalPoints,
    earnedPoints,
    scorePercent,
    passingScore,
    passed,
    items,
  };
}
