import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  getTrialCourses,
  getTrialCourse,
  getTrialLesson,
  getTrialQuiz,
  gradeTrialQuiz,
} from '../src/features/learning/trial/data/trialCourseRepository.js';
import { TRIAL_COURSE_SUMMARIES } from '../src/features/learning/trial/data/trialCourseSummaries.js';
import {
  computeCourseProgress,
  computeLessonProgress,
} from '../src/features/learning/trial/data/trialProgressStorage.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Trial catalog exposes 2 easy A1 courses with hydrated modules, flashcards, media and quizzes', () => {
  const courses = getTrialCourses();
  assert.equal(courses.length, 2);
  assert.deepEqual(
    courses.map((c) => c.slug),
    ['hoc-thu-1', 'hoc-thu-2'],
  );

  for (const course of courses) {
    assert.equal(course.level, 'A1');
    assert.equal(course.isFree, true);
    assert.ok(course.modules.length >= 1);
    assert.ok(course.lessons.length >= 2 && course.lessons.length <= 3, 'trial courses stay short');

    const moduleLessonCount = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
    assert.equal(moduleLessonCount, course.lessons.length);

    for (const lesson of course.lessons) {
      assert.equal(lesson.activities.length, 3, `${lesson.slug} has learn, vocabulary and quiz steps`);
      const vocabAct = lesson.activities.find((a) => a.activityType === 'VOCABULARY');
      assert.ok(vocabAct, `${lesson.slug} includes interactive VOCABULARY flashcards`);
      assert.ok(vocabAct.contentJson.items.length >= 5 && vocabAct.contentJson.items.length <= 8);

      assert.ok(lesson.infographicUrl?.startsWith('/images/trial/'), `${lesson.slug} has local infographic`);
      const absImg = path.join(ROOT, 'public', lesson.infographicUrl.replace(/^\//, ''));
      assert.equal(existsSync(absImg), true, `Missing infographic asset: ${absImg}`);

      const quizAct = lesson.activities.find((a) => a.activityType === 'QUIZ');
      assert.ok(quizAct?.quizKey, `${lesson.slug} links a lesson quiz`);
      assert.equal(course.quizzes[quizAct.quizKey]?.questions?.length, 4);
      for (const question of course.quizzes[quizAct.quizKey].questions) {
        const optionIds = question.options.map((option) => option.id);
        assert.equal(question.correctAnswer.optionIds.length, 1);
        assert.ok(optionIds.includes(question.correctAnswer.optionIds[0]));
      }
    }
  }
});

test('Lightweight trial summaries stay synchronized with full repository data', () => {
  assert.equal(TRIAL_COURSE_SUMMARIES.length, 2);
  for (const summary of TRIAL_COURSE_SUMMARIES) {
    const full = getTrialCourse(summary.slug);
    assert.ok(full);
    assert.equal(summary.totalLessons, full.totalLessons);
    assert.equal(summary.moduleCount, full.moduleCount);
    assert.equal(summary.vocabCount, full.vocabCount);
    assert.equal(summary.questionCount, full.questionCount);
    assert.equal(summary.totalActivities, full.lessons.reduce((sum, lesson) => sum + lesson.activities.length, 0));
    assert.deepEqual(summary.previewLessons.map((l) => l.slug), full.lessons.map((l) => l.slug));
    assert.equal(summary.firstLessonSlug, full.lessons[0].slug);
  }
});

test('Trial quiz grading scores answers accurately and provides bilingual explanations', () => {
  const { quiz } = getTrialQuiz('hoc-thu-2', 'HOC-THU-2-L01-Q');
  assert.ok(quiz);
  assert.equal(quiz.questions.length, 4);

  const allCorrectAnswers = Object.fromEntries(
    quiz.questions.map((q) => [q.questionId, { optionIds: q.correctAnswer.optionIds }]),
  );
  const perfect = gradeTrialQuiz(quiz, allCorrectAnswers);
  assert.equal(perfect.scorePercent, 100);
  assert.equal(perfect.passed, true);
  assert.equal(perfect.correctCount, 4);
  assert.ok(perfect.items.every((item) => item.isCorrect && item.explanationVi && item.explanationEn));

  const empty = gradeTrialQuiz(quiz, {});
  assert.equal(empty.scorePercent, 0);
  assert.equal(empty.passed, false);
  assert.equal(empty.correctCount, 0);
});

test('Lesson and course trial progress calculators reflect completed activities and quizzes', () => {
  const { course, lesson } = getTrialLesson('hoc-thu-2', 'hoc-thu-2-xin-chao');
  assert.ok(course && lesson);

  const initial = computeLessonProgress(lesson, { completedActivities: {}, quizResults: {}, lastVisited: {} });
  assert.equal(initial.progressPercent, 0);
  assert.equal(initial.isCompleted, false);

  const completedActivities = Object.fromEntries(
    lesson.activities.map((a) => [a.id, { completedAt: '2026-12-05T00:00:00Z' }]),
  );
  const doneLesson = computeLessonProgress(lesson, { completedActivities, quizResults: {}, lastVisited: {} });
  assert.equal(doneLesson.progressPercent, 100);
  assert.equal(doneLesson.isCompleted, true);

  const courseProg = computeCourseProgress(course, {
    completedActivities,
    quizResults: { 'HOC-THU-2-L01-Q': { scorePercent: 100, passed: true } },
    lastVisited: { 'hoc-thu-2': lesson.slug },
  });
  assert.equal(courseProg.completedLessons, 1);
  assert.equal(courseProg.passedQuizzes, 1);
  assert.equal(courseProg.hasStarted, true);
  assert.ok(courseProg.progressPercentage > 0);
});

test('GuestHome displays trial courses section and AppRouter mounts public trial routes', async () => {
  const guestHome = await fs.readFile(
    new URL('../src/features/home/components/home/guest/GuestHome.jsx', import.meta.url),
    'utf8',
  );
  assert.ok(guestHome.includes('GuestTrialCoursesSection'));

  const router = await fs.readFile(
    new URL('../src/app/router/AppRouter.jsx', import.meta.url),
    'utf8',
  );
  for (const key of ['TRIAL', 'TRIAL_COURSE_DETAIL', 'TRIAL_LESSON', 'TRIAL_QUIZ']) {
    assert.ok(router.includes(`ROUTES.${key}`), `Router mounts ROUTES.${key}`);
  }
  const trialIndex = router.indexOf('ROUTES.TRIAL_QUIZ');
  const authIndex = router.indexOf('<Route element={<RequireAuth />}>');
  assert.ok(trialIndex > 0 && trialIndex < authIndex, 'Trial routes are public before RequireAuth');
});

test('trial course passages are not cut off in the middle of a quotation', async () => {
  const { getTrialCourses: courses } = await import('../src/features/learning/trial/data/trialCourseRepository.js');
  const broken = [];
  const visit = (value) => {
    if (typeof value === 'string') {
      if (value.split('“').length !== value.split('”').length) broken.push(value);
    } else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(courses());
  assert.deepEqual(broken, []);
});
