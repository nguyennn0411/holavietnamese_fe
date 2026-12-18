import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  buildCourseRoadmapPreview,
  fetchCourseRoadmapPreview,
  isSameCourseId,
  normalizeCourseIdKey,
} from '../src/features/learning/learning-path/utils/roadmapPreview.js';

const read = (path) => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('isSameCourseId matches numeric, string, id, and courseId representations safely', () => {
  assert.equal(normalizeCourseIdKey({ courseId: 22 }), '22');
  assert.equal(normalizeCourseIdKey({ id: '22' }), '22');
  assert.equal(isSameCourseId({ courseId: 22 }, { id: '22' }), true);
  assert.equal(isSameCourseId(22, '22'), true);
  assert.equal(isSameCourseId({ id: 21 }, { id: 22 }), false);
  assert.equal(isSameCourseId(null, 22), false);
});

test('buildCourseRoadmapPreview builds locked preview stages with modules, lessons, and final assessment for post-onboarding unapplied courses', () => {
  const preview = buildCourseRoadmapPreview({
    courseId: 202,
    fallbackCourse: {
      courseId: 202,
      level: 'A1',
      title: 'A1.2 Family & Friends',
      titleVi: 'A1.2 Gia đình và bạn bè',
      isEnrolled: false,
    },
    courseDetail: {
      id: 202,
      level: 'A1',
      title: 'A1.2 Family & Friends',
      titleVi: 'A1.2 Gia đình và bạn bè',
      finalAssessmentQuizId: 901,
      modules: [
        {
          id: 11,
          title: 'Family Members',
          titleVi: 'Thành viên gia đình',
          lessons: [
            { id: 1001, title: 'Parents & Siblings', titleVi: 'Bố mẹ và anh chị em', descriptionVi: 'Từ vựng gia đình' },
            { id: 1002, title: 'Pronouns at Home', titleVi: 'Cách xưng hô trong nhà' },
          ],
        },
        {
          id: 12,
          title: 'Visiting Relatives',
          titleVi: 'Thăm hỏi họ hàng',
          lessons: [
            { id: 1003, title: 'Polite Greetings', titleVi: 'Lời chào lễ phép' },
          ],
        },
      ],
    },
    enrollment: null,
  });

  assert.equal(preview.roadmapPreview, true);
  assert.equal(preview.roadmapCourse.id, 202);
  assert.equal(preview.roadmapCourse.isEnrolled, false);
  assert.equal(preview.roadmapCourse.titleVi, 'A1.2 Gia đình và bạn bè');
  assert.equal(preview.roadmap.length, 2);

  assert.equal(preview.roadmap[0].titleVi, 'Thành viên gia đình');
  assert.deepEqual(
    preview.roadmap[0].lessons.map(l => ({ id: l.id, state: l.state, canAccess: l.canAccess, lockReason: l.lockReason })),
    [
      { id: 1001, state: 'LOCKED', canAccess: false, lockReason: 'ENROLLMENT_REQUIRED' },
      { id: 1002, state: 'LOCKED', canAccess: false, lockReason: 'ENROLLMENT_REQUIRED' },
    ],
  );
  assert.equal(preview.roadmap[0].milestone.state, 'LOCKED');

  assert.equal(preview.roadmap[1].milestone.type, 'FINAL_ASSESSMENT');
  assert.equal(preview.roadmap[1].milestone.state, 'LOCKED');
  assert.equal(preview.roadmap[1].assessment.id, 901);
  assert.equal(preview.roadmap[1].assessment.state, 'LOCKED');
  assert.equal(preview.roadmap[1].assessment.lockReason, 'ENROLLMENT_REQUIRED');
});

test('buildCourseRoadmapPreview groups flat lessons by moduleId when courseDetail has no modules array', () => {
  const preview = buildCourseRoadmapPreview({
    courseId: 303,
    courseDetail: {
      id: 303,
      title: 'A2.1 Daily Routines',
      titleVi: 'A2.1 Sinh hoạt hằng ngày',
      modules: [],
    },
    lessonsList: [
      { id: 1, moduleId: 50, moduleTitle: 'Buổi sáng', title: 'Thức dậy' },
      { id: 2, moduleId: 50, moduleTitle: 'Buổi sáng', title: 'Ăn sáng' },
      { id: 3, moduleId: 51, moduleTitle: 'Buổi tối', title: 'Nghỉ ngơi' },
    ],
    enrollment: { status: 'ACTIVE', isEnrolled: true },
  });

  assert.equal(preview.roadmapPreview, false);
  assert.equal(preview.roadmapCourse.isEnrolled, true);
  assert.equal(preview.roadmap.length, 2);
  assert.equal(preview.roadmap[0].lessons[0].state, 'AVAILABLE');
  assert.equal(preview.roadmap[0].lessons[0].canAccess, true);
  assert.equal(preview.roadmap[0].lessons[1].state, 'LOCKED');
  assert.equal(preview.roadmap[1].lessons[0].state, 'LOCKED');
});

test('fetchCourseRoadmapPreview loads course curriculum and falls back to lessons endpoint when embedded modules have no lessons', async () => {
  let lessonsCalled = false;
  const preview = await fetchCourseRoadmapPreview(
    404,
    { courseId: 404, titleVi: 'A1.3 Mua sắm ngoài chợ', level: 'A1' },
    {
      loaders: {
        detail: async (id) => ({ id, title: 'A1.3 Market Shopping', modules: [] }),
        enrollmentStatus: async () => null,
        lessons: async () => {
          lessonsCalled = true;
          return [
            { id: 5001, moduleId: 88, moduleTitle: 'Chợ truyền thống', titleVi: 'Hỏi giá và mặc cả' },
          ];
        },
      },
    },
  );

  assert.equal(lessonsCalled, true);
  assert.equal(preview.roadmapPreview, true);
  assert.equal(preview.roadmapCourse.id, 404);
  assert.equal(preview.roadmapCourse.titleVi, 'A1.3 Mua sắm ngoài chợ');
  assert.equal(preview.roadmap.length, 1);
  assert.equal(preview.roadmap[0].lessons[0].titleVi, 'Hỏi giá và mặc cả');
  assert.equal(preview.roadmap[0].lessons[0].state, 'LOCKED');
});

test('useLearningPath and LearningPathPage support previewing any recommended course roadmap after onboarding', async () => {
  const [hook, page, progressionCard, courseCard] = await Promise.all([
    read('../src/features/learning/learning-path/hooks/useLearningPath.js'),
    read('../src/features/learning/learning-path/pages/LearningPathPage.jsx'),
    read('../src/features/learning/learning-path/components/NextLevelProgressionCard.jsx'),
    read('../src/features/learning/course/components/CourseCard.jsx'),
  ]);

  assert.match(hook, /fetchCourseRoadmapPreview/);
  assert.match(hook, /roadmapCacheRef/);
  assert.match(hook, /isSameCourseId\(mePayload\.roadmapCourse, targetKey\)/);
  assert.match(page, /const roadmapTabCourses = useMemo/);
  assert.match(page, /roadmapTabCourses\.length > 1/);
  assert.match(page, /selectRoadmapCourseAndScroll\(id, course\)/);
  assert.match(page, /recommendedIdsKey/);
  assert.match(progressionCard, /isSameCourseId\(roadmapCourseId, cId\)/);
  assert.match(courseCard, /onPreviewRoadmap/);
});
