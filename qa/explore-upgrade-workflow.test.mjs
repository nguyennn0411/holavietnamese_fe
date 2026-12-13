import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { destinationDraft, destinationPayload } from '../src/features/explore/models/Destination.js';

const read = (path) => fs.readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('Destination model removes CEFR and topic fields from drafts and default payloads', () => {
  const draft = destinationDraft({ id: 9, nameVi: 'Huế', nameEn: 'Hue', slug: 'hue', region: 'CENTRAL', topic: 'HISTORY', recommendedLevel: 'B1' });
  assert.equal('recommendedLevel' in draft, false);
  assert.equal('topic' in draft, false);
  const payload = destinationPayload(draft);
  assert.equal('recommendedLevel' in payload, false);
  assert.equal('topic' in payload, false);
});

test('Learner Explore page removes CEFR level filtering, learningPath call, and fallback notices while syncing map state', async () => {
  const exploreSource = await read('src/features/explore/pages/ExplorePages.jsx');
  const destinationApiSource = await read('src/features/explore/api/destinationService.js');
  const cssSource = await read('src/features/explore/components/destinations.css');

  assert.doesNotMatch(exploreSource, /learningPathService/);
  assert.doesNotMatch(exploreSource, /personalizedLevel/);
  assert.doesNotMatch(exploreSource, /levelFallback/);
  assert.doesNotMatch(exploreSource, /explore-level/);
  assert.doesNotMatch(exploreSource, /CEFR_LEVELS/);
  assert.match(destinationApiSource, /paramsOf\(filters,\s*\['keyword',\s*'region'\]\)/);

  const toolbarCssSource = await read('src/shared/components/common/SearchFilterToolbar.css');

  // Standardized SearchFilterToolbar: search submit -> Region dropdown -> Reset filters
  assert.match(exploreSource, /<SearchFilterToolbar/);
  assert.match(exploreSource, /onSubmit=/);
  assert.match(exploreSource, /submitLabel=/);
  assert.match(exploreSource, /id:\s*'region'/);
  assert.match(exploreSource, /onReset=/);

  // Syncs map selection with current filtered list
  assert.match(exploreSource, /syncedActiveId/);
  assert.match(exploreSource, /setActiveDestinationId\(null\)/);

  // Scoped toolbar CSS prevents heritage.css global button override on secondary controls
  assert.match(toolbarCssSource, /\.search-filter-toolbar button\.secondary\.search-filter-toolbar__reset/);
  assert.match(toolbarCssSource, /\.search-filter-toolbar \.hola-select-trigger/);
});

test('Content Creator DestinationStudioEditor & DestinationContentEditor preserve draft state across 4 tabs and course links', async () => {
  const studioSource = await read('src/features/explore/management/DestinationStudioEditor.jsx');
  const editorSource = await read('src/features/explore/components/DestinationContentEditor.jsx');
  const formSource = await read('src/features/explore/components/DestinationForm.jsx');

  // Neither CEFR nor topic dropdowns anywhere in Creator destination authoring forms
  assert.doesNotMatch(studioSource, /recommendedLevel|dest-topic|requireTopic|destinationTopicLabel|CONTENT_TOPIC_OPTIONS/);
  assert.doesNotMatch(formSource, /recommendedLevel|topic|CONTENT_TOPIC_OPTIONS/);

  // 4 Studio tabs sharing lifted draft + links state
  assert.match(studioSource, /id:\s*'general'/);
  assert.match(studioSource, /id:\s*'content'/);
  assert.match(studioSource, /id:\s*'links'/);
  assert.match(studioSource, /id:\s*'preview'/);
  // Landmarks joined the dirty-state check (feat(explore): destination management).
  assert.match(studioSource, /serializeEditorState\(draft, linksState(, landmarks)?\)/);
  assert.match(studioSource, /linksStatus !== 'ready'/);
  assert.match(studioSource, /maxLength=\{500\}/);
  assert.match(studioSource, /previewLang/);

  // 4 focused sub-tabs in DestinationContentEditor without LessonSelector or inferredCourses
  assert.match(editorSource, /id:\s*'vocabulary'/);
  assert.match(editorSource, /id:\s*'culture'/);
  assert.match(editorSource, /id:\s*'scenario'/);
  assert.match(editorSource, /id:\s*'courses'/);
  assert.match(editorSource, /dest-links-split/);
  assert.match(editorSource, /Khóa học đã liên kết/);
  assert.doesNotMatch(editorSource, /lessonIds|inferredCourses|Suy ra từ bài học/);
  assert.doesNotMatch(studioSource, /inferredCourses/);
});

test('Admin DestinationManagementDetailPage renders 70/30 review console, non-blocking checklist, and confirmation dialogs without CEFR or topic', async () => {
  const detailSource = await read('src/features/explore/management/DestinationManagementDetailPage.jsx');

  assert.match(detailSource, /dest-review-layout/);
  assert.match(detailSource, /Review Checklist|Checklist kiểm duyệt/);
  assert.match(detailSource, /Linked Content Inspection|Kiểm tra nội dung liên kết/);
  assert.match(detailSource, /Khóa học đã liên kết/);
  assert.match(detailSource, /entry\.status === 'PENDING_REVIEW'/);
  assert.match(detailSource, /onDecision\('APPROVE'\)/);
  assert.match(detailSource, /onDecision\('REJECT'\)/);
  assert.match(detailSource, /confirm\(\{/);
  assert.match(detailSource, /disabled=\{actionBusy\}/);
  assert.doesNotMatch(detailSource, /recommendedLevel|destinationTopicLabel|entry\.topic|inferredCourses|Khóa học suy ra từ bài học/);
});

test('Learning links hide CEFR and topic for Destinations only while keeping them for Vocabulary and Culture', async () => {
  const lessonRelated = await read('src/features/learning/lesson/components/LessonRelatedContent.jsx');
  const lessonVocabEditor = await read('src/features/learning/management/components/LessonVocabularyEditor.jsx');
  const coursePanel = await read('src/features/learning/management/components/CourseRelatedContentPanel.jsx');

  assert.match(lessonRelated, /to=\{`\/explore\/\$\{item\.slug\}`\}.*<\/Link>/);
  assert.doesNotMatch(lessonRelated, /\/explore\/.*recommendedLevel/);
  assert.match(lessonRelated, /\/vocabulary\/.*cefrLevel.*topic/);
  assert.match(lessonRelated, /\/culture\/.*recommendedLevel.*topic/);

  assert.match(lessonVocabEditor, /titleEn="Related destinations"[\s\S]*metaOf=\{item => \[item\.region, item\.status\]/);
  assert.match(lessonVocabEditor, /titleEn="Related culture content"[\s\S]*metaOf=\{item => \[item\.recommendedLevel, item\.topic, item\.status\]/);

  assert.match(coursePanel, /kind === 'destinations'[\s\S]*level: ''[\s\S]*topic: ''/);
  assert.match(coursePanel, /activeTab !== 'destinations' && item\.level/);
});
