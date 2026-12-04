import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  canImportVocabulary,
  canManageExploreLinks,
  canReadExplore,
  canReadVocabulary,
  canReviewExplore,
  canReviewVocabulary,
  canWriteExplore,
  canWriteVocabulary,
} from '../src/utils/permissions/contentAccess.js';

test('administrator can read and review but cannot edit Vocabulary or Explore', () => {
  const administrator = { role: 'ADMIN', permissions: [] };
  assert.equal(canReadVocabulary(administrator), true);
  assert.equal(canWriteVocabulary(administrator), false);
  assert.equal(canImportVocabulary(administrator), false);
  assert.equal(canReviewVocabulary(administrator), true);
  assert.equal(canReadExplore(administrator), true);
  assert.equal(canWriteExplore(administrator), false);
  assert.equal(canManageExploreLinks(administrator), false);
  assert.equal(canReviewExplore(administrator), true);
});

test('content creator receives the module management baseline', () => {
  const manager = { role: 'CONTENT_CREATOR', permissions: [] };
  assert.equal(canReadVocabulary(manager), true);
  assert.equal(canWriteVocabulary(manager), true);
  assert.equal(canImportVocabulary(manager), true);
  assert.equal(canReadExplore(manager), true);
  assert.equal(canWriteExplore(manager), true);
  assert.equal(canManageExploreLinks(manager), true);
});

test('an administrator can receive a narrowly scoped content permission', () => {
  const vocabularyReader = { role: 'ADMIN', permissions: ['VOCABULARY_READ'] };
  const exploreLinkManager = { role: 'ADMIN', permissions: ['EXPLORE_LINK_WRITE'] };
  assert.equal(canReadVocabulary(vocabularyReader), true);
  assert.equal(canWriteVocabulary(vocabularyReader), false);
  assert.equal(canReadExplore(exploreLinkManager), true);
  assert.equal(canManageExploreLinks(exploreLinkManager), true);
  assert.equal(canWriteExplore(exploreLinkManager), false);
});

test('content creators can view Vocabulary import history without website-course imports', () => {
  const page = readFileSync(new URL('../src/features/content-import/pages/ContentImportHistoryPage.jsx', import.meta.url), 'utf8');
  const route = readFileSync(new URL('../src/shared/components/common/BackOfficeRoute.jsx', import.meta.url), 'utf8');

  assert.match(route, /importPath \? canImportVocabulary\(user\)/);
  assert.doesNotMatch(page, /websiteImportService/);
});

test('content authoring navigation belongs to Content Creator and Admin receives review queues', () => {
  const layout = readFileSync(new URL('../src/shared/layouts/BackOfficeLayout.jsx', import.meta.url), 'utf8');
  const contentPages = readFileSync(new URL('../src/features/learning/management/pages/ContentManagementPages.jsx', import.meta.url), 'utf8');
  const quizPages = readFileSync(new URL('../src/features/learning/management/pages/QuizManagementPages.jsx', import.meta.url), 'utf8');

  assert.match(layout, /managerAuthoringPaths/);
  assert.match(layout, /isContentCreator && !isAdmin/);
  assert.match(layout, /isAdmin \? '(?:Duyệt khóa học|Khóa học)' : 'Khóa học'/);
  assert.match(layout, /to === ROUTES\.ADMIN_VOCABULARY && isAdmin\)\s*\{\s*resolvedLabel = '(?:Duyệt từ vựng|Từ vựng)'/);
  assert.match(layout, /to === ROUTES\.ADMIN_VOCABULARY\) finalTo = ROUTES\.CONTENT_VOCABULARY/);
  assert.match(layout, /to === ROUTES\.ADMIN_DESTINATIONS\) finalTo = ROUTES\.CONTENT_DESTINATIONS/);

  assert.match(contentPages, /const canCreate = isContentCreator && !isAdmin && kind === 'courses'/);
  assert.doesNotMatch(contentPages, /isAdmin && kind === 'quizzes'/);

  assert.doesNotMatch(quizPages, /<Navigate to="\/content\/courses" replace\/>/);
  assert.match(quizPages, /const canEdit\s*=\s*isContentCreator\s*&&\s*!isAdmin/);
  assert.match(quizPages, /Tạo và quản lý câu hỏi dùng trong các bài học và quiz của bạn/);
});

test('Vocabulary and Destination actions keep the Culture management button treatment', () => {
  const actions = readFileSync(new URL('../src/shared/components/common/AdminTableActions.jsx', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles/admin.css', import.meta.url), 'utf8');
  const vocabulary = readFileSync(new URL('../src/features/vocabulary/management/VocabularyManagementPage.jsx', import.meta.url), 'utf8');
  const destinations = readFileSync(new URL('../src/features/explore/management/DestinationsManagementPage.jsx', import.meta.url), 'utf8');

  assert.match(actions, /warning: RotateCcw/);
  assert.match(styles, /\.admin-content \.admin-row-action--detail/);
  assert.match(styles, /background: #f0fdfa; border-color: #99f6e4/);
  assert.match(styles, /\.admin-content \.admin-row-action--delete/);
  assert.match(styles, /width: 32px; min-width: 32px; padding: 0/);
  assert.match(vocabulary, /tone="warning"/);
  assert.match(vocabulary, /vi="Xem" en="View"/);
  assert.match(destinations, /tone="neutral"/);
  assert.match(destinations, /label\('Xem', 'View'\)/);
});
