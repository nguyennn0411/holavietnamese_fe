import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { courseLinkService } from '../src/features/learning/api/courseLinkService.js';
import axiosClient from '../src/shared/api/axiosClient.js';

const read = (path) => fs.readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('courseLinkService sends expected paths and payloads for admin and content creator roles', async () => {
  const originalAdapter = axiosClient.defaults.adapter;
  const calls = [];
  let currentRole = 'CONTENT_CREATOR';
  globalThis.localStorage = {
    getItem: (k) => {
      if (k === 'role') return currentRole;
      if (k === 'user') return JSON.stringify({ role: currentRole });
      if (k === 'token') return 'token-123';
      return null;
    },
  };
  globalThis.window = { location: { pathname: '/content/courses', search: '', assign: () => {} } };

  axiosClient.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, data: config.data ? JSON.parse(config.data) : undefined });
    return { config, status: 200, statusText: 'OK', headers: {}, data: { code: 1000, success: true, result: { ok: true } } };
  };

  try {
    await courseLinkService.getCourseContentLinks(12);
    await courseLinkService.saveCourseContentLinks(12, {
      vocabularyIds: [1, 2],
      destinationIds: [3],
      cultureArticleIds: ['van-hoa-ca-phe'],
    });
    await courseLinkService.getDestinationCourses(7);
    await courseLinkService.saveDestinationCourses(7, [10, 12]);
    await courseLinkService.getCultureCourses('van-hoa-ca-phe');
    await courseLinkService.saveCultureCourses('van-hoa-ca-phe', [12]);
    await courseLinkService.getVocabularyCourses(9);
    await courseLinkService.saveVocabularyCourses(9, [10]);

    assert.equal(calls[0].url, '/api/content/learning-content-links/courses/12');
    assert.deepEqual(calls[1].data, {
      vocabularyIds: [1, 2],
      destinationIds: [3],
      cultureArticleIds: ['van-hoa-ca-phe'],
    });
    assert.equal(calls[2].url, '/api/content/learning-content-links/destinations/7/courses');
    assert.deepEqual(calls[3].data, { courseIds: [10, 12] });
    assert.equal(calls[4].url, '/api/content/learning-content-links/culture/van-hoa-ca-phe/courses');
    assert.deepEqual(calls[5].data, { courseIds: [12] });
    assert.equal(calls[6].url, '/api/content/learning-content-links/vocabulary/9/courses');
    assert.deepEqual(calls[7].data, { courseIds: [10] });

    currentRole = 'ADMIN';
    await courseLinkService.getCourseContentLinks(12);
    assert.equal(calls[8].url, '/api/admin/learning-content-links/courses/12');
  } finally {
    axiosClient.defaults.adapter = originalAdapter;
  }
});

test('Learner detail pages use course-level RelatedCourses without duplicates', async () => {
  const related = await read('src/features/explore/components/RelatedCourses.jsx');
  const legacyWrapper = await read('src/features/explore/components/RelatedLessons.jsx');
  const destinationPage = await read('src/features/explore/pages/ExplorePages.jsx');
  const destinationContent = await read('src/features/explore/components/DestinationExploreContent.jsx');
  const culturePage = await read('src/features/culture/pages/culture/CultureDetailPage.jsx');
  const vocabPage = await read('src/features/vocabulary/pages/VocabularyDetailPage.jsx');

  assert.match(related, /\/api\/learning-context\/\$\{type\}\/\$\{encodeURIComponent\(String\(id\)\)\}\/courses/);
  assert.match(related, /seen\.has\(String\(key\)\)/);
  assert.match(related, /to=\{`\/courses\/\$\{courseId\}`\}/);
  assert.match(related, /Khóa học liên quan/);
  assert.match(related, /Related courses/);
  assert.match(legacyWrapper, /RelatedCourses/);

  assert.match(destinationPage, /<DestinationExploreContent/);
  // The destination page shows them as a horizontal "Prepare for your trip" strip.
  assert.match(destinationContent, /<RelatedCourses\s+type="destinations"\s+id=\{destinationId\}[\s\S]*?\/>/);
  assert.match(culturePage, /<RelatedCourses type="culture" id=\{article\.id\} compact \/>/);
  assert.match(vocabPage, /<RelatedCourses type="vocabulary" id=\{entry\.id\} \/>/);
});

test('Back-office Destination, Culture, Vocabulary, and CourseStudio support course-level linking with workflow guards', async () => {
  const destEditor = await read('src/features/explore/components/DestinationContentEditor.jsx');
  const destStudio = await read('src/features/explore/management/DestinationStudioEditor.jsx');
  const destDetail = await read('src/features/explore/management/DestinationManagementDetailPage.jsx');
  const culturePage = await read('src/features/culture/management/CultureManagementEditPage.jsx');
  const vocabModal = await read('src/features/vocabulary/components/management/VocabularyManagementModal.jsx');
  const courseStudio = await read('src/features/learning/management/components/CourseStudio.jsx');
  const coursePanel = await read('src/features/learning/management/components/CourseRelatedContentPanel.jsx');
  const lessonEditor = await read('src/features/learning/management/components/LessonVocabularyEditor.jsx');

  assert.match(destEditor, /id:\s*'courses'/);
  assert.match(destEditor, /courseIds/);
  assert.match(destEditor, /Khóa học đã liên kết/);
  assert.doesNotMatch(destEditor, /LessonSelector|inferredCourses|Suy ra từ bài học/);
  assert.doesNotMatch(destStudio, /inferredCourses/);
  assert.doesNotMatch(destDetail, /inferredCourses|Khóa học suy ra từ bài học/);

  assert.match(culturePage, /RelatedCoursesManager/);
  assert.match(culturePage, /courseLinkService\.saveCultureCourses/);
  assert.match(culturePage, /canEdit && !isSubmitting/);

  assert.match(vocabModal, /RelatedCoursesManager/);
  assert.match(vocabModal, /courseLinkService\.saveVocabularyCourses/);
  assert.match(vocabModal, /entry\?\.status === 'DRAFT'/);

  assert.match(courseStudio, /CourseRelatedContentPanel/);
  assert.match(coursePanel, /courseLinkService\.saveCourseContentLinks/);
  assert.match(coursePanel, /!canEdit/);

  // Lesson-level editing remains intact inside LessonVocabularyEditor
  assert.match(lessonEditor, /saveLessonLearningLinks/);
});
