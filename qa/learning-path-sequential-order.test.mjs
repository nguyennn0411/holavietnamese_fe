import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  courseUnitNumber,
  inCourseOrder,
  lockRoadmapStages,
  withSequentialPathLocks,
} from '../src/features/learning/learning-path/utils/courseOrder.js';

const read = (path) => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('inCourseOrder sorts out-of-order A2 courses into strict A2.1 -> A2.2 -> A2.3 -> A2.4 -> A2.10 sequence', () => {
  const scrambled = [
    { id: 22, level: 'A2', code: 'BV-A2-02', title: 'Dining, Shopping and Transport', titleVi: 'A2.2 Ăn uống, mua sắm và đi lại' },
    { id: 21, level: 'A2', code: 'BV-A2-01', title: 'Daily Routines', titleVi: 'A2.1 Sinh hoạt hằng ngày' },
    { id: 30, level: 'A2', code: 'BV-A2-10', title: 'A2.10 Review & Capstone', titleVi: 'A2.10 Ôn tập tổng hợp' },
    { id: 24, level: 'A2', code: 'BV-A2-04', title: 'Travel and Accommodation', titleVi: 'A2.4 Du lịch và lưu trú' },
    { id: 23, level: 'A2', code: 'BV-A2-03', title: 'Health and Medical Visits', titleVi: 'A2.3 Sức khỏe và đi khám bệnh' },
  ];

  const ordered = inCourseOrder(scrambled);
  assert.deepEqual(
    ordered.map((course) => course.titleVi),
    [
      'A2.1 Sinh hoạt hằng ngày',
      'A2.2 Ăn uống, mua sắm và đi lại',
      'A2.3 Sức khỏe và đi khám bệnh',
      'A2.4 Du lịch và lưu trú',
      'A2.10 Ôn tập tổng hợp',
    ],
  );
});

test('inCourseOrder places Foundation (unit 0) before unit 1 and orders across CEFR levels', () => {
  const courses = [
    { id: 5, level: 'B1', code: 'BV-B1-01', title: 'B1.1 Work & Economy', titleVi: 'B1.1 Công việc và kinh tế' },
    { id: 2, level: 'A1', code: 'BV-A1-01', title: 'A1.1 Meeting People', titleVi: 'A1.1 Làm quen và chào hỏi' },
    { id: 1, level: 'A1', code: 'BV-A1-00', title: 'Foundation Level 1 (A1)', titleVi: 'Nền tảng Tiếng Việt A1' },
  ];

  assert.equal(courseUnitNumber(courses[2]), 0);
  assert.deepEqual(inCourseOrder(courses).map((c) => c.code), ['BV-A1-00', 'BV-A1-01', 'BV-B1-01']);
});

test('withSequentialPathLocks sorts activePath and unlocks only one course at a time until preceding course completes', () => {
  const unsortedActivePath = [
    { id: 102, level: 'A2', titleVi: 'A2.2 Ăn uống, mua sắm và đi lại', totalLessons: 4, courseCompleted: false },
    { id: 101, level: 'A2', titleVi: 'A2.1 Sinh hoạt hằng ngày', totalLessons: 5, courseCompleted: false },
    { id: 104, level: 'A2', titleVi: 'A2.4 Du lịch và lưu trú', totalLessons: 4, courseCompleted: false },
    { id: 103, level: 'A2', titleVi: 'A2.3 Sức khỏe và đi khám bệnh', totalLessons: 4, courseCompleted: false },
  ];

  const initial = withSequentialPathLocks(unsortedActivePath);
  assert.deepEqual(initial.map((c) => c.id), [101, 102, 103, 104]);
  assert.deepEqual(initial.map((c) => c.pathLocked), [false, true, true, true]);
  assert.equal(initial[1].unlockAfterCourseId, 101);
  assert.equal(initial[1].unlockAfterTitleVi, 'A2.1 Sinh hoạt hằng ngày');
  assert.equal(initial[2].unlockAfterCourseId, 102);
  assert.equal(initial[3].unlockAfterCourseId, 103);

  const afterFirstCompleted = withSequentialPathLocks(
    unsortedActivePath.map((c) => (c.id === 101 ? { ...c, courseCompleted: true } : c)),
  );
  assert.deepEqual(afterFirstCompleted.map((c) => c.pathLocked), [false, false, true, true]);
  assert.equal(afterFirstCompleted[1].unlockAfterCourseId, undefined);
  assert.equal(afterFirstCompleted[2].unlockAfterCourseId, 102);
});

test('lockRoadmapStages locks all non-completed lessons and module milestones for locked path courses', () => {
  const lockedStages = lockRoadmapStages([
    {
      id: 1,
      lessons: [
        { id: 11, state: 'COMPLETED' },
        { id: 12, state: 'AVAILABLE' },
      ],
      milestone: { type: 'MODULE_CHECKPOINT', state: 'AVAILABLE' },
      assessment: { id: 99, state: 'AVAILABLE' },
    },
  ]);

  assert.equal(lockedStages[0].lessons[0].state, 'COMPLETED');
  assert.equal(lockedStages[0].lessons[1].state, 'LOCKED');
  assert.equal(lockedStages[0].milestone.state, 'LOCKED');
  assert.equal(lockedStages[0].assessment.state, 'LOCKED');
});

test('Learning Path UI supports selective course application and blocks locked path courses', async () => {
  const [page, progressionCard, picker, courseDetail] = await Promise.all([
    read('../src/features/learning/learning-path/pages/LearningPathPage.jsx'),
    read('../src/features/learning/learning-path/components/NextLevelProgressionCard.jsx'),
    read('../src/features/learning/learning-path/components/ApplyPathDialog.jsx'),
    read('../src/features/learning/course/pages/CourseDetailPage.jsx'),
  ]);

  assert.match(page, /withSequentialPathLocks/);
  assert.match(page, /lockRoadmapStages/);
  assert.match(page, /toggleRecommendedCourse/);
  assert.match(page, /applyInlineSelectedCourses/);
  assert.match(page, /initialSelectedIds=\{activePath\.map\(courseIdOf\)\}/);
  assert.match(picker, /initialSelectedIds/);
  assert.match(progressionCard, /withSequentialPathLocks/);
  assert.match(progressionCard, /active-course-locked-cta/);
  assert.match(progressionCard, /onCustomizePath/);
  assert.match(courseDetail, /Boolean\(course\?\.pathLocked\)/);
  assert.match(courseDetail, /PATH_LOCKED/);
});
