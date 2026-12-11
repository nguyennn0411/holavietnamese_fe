import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  formatNotebookDate,
  memoryStatusMeta,
} from '../src/features/vocabulary/models/VocabularyEntry.js';

const read = (path) => fs.readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('Notebook memory status helper maps backend SRS states cleanly without inventing dates', () => {
  assert.equal(memoryStatusMeta({ memoryStatus: 'NEW' }).vi, 'Từ mới');
  assert.equal(memoryStatusMeta({ memoryStatus: 'LEARNING' }).vi, 'Đang học');
  assert.equal(memoryStatusMeta({ memoryStatus: 'REVIEW' }).vi, 'Đang ghi nhớ');
  assert.equal(memoryStatusMeta({ memoryStatus: 'MASTERED' }).vi, 'Đã thuộc');
  assert.equal(memoryStatusMeta(null).vi, 'Chưa có dữ liệu');
  assert.equal(memoryStatusMeta(undefined).en, 'No review data');

  assert.equal(formatNotebookDate(null), null);
  assert.equal(formatNotebookDate(''), null);
  assert.equal(formatNotebookDate('not-a-date'), null);
  assert.ok(typeof formatNotebookDate('2026-12-08T00:00:00Z', 'vi') === 'string');
  const dateOnly = formatNotebookDate('2026-12-08T14:35:00Z', 'vi', 'date');
  assert.ok(typeof dateOnly === 'string' && !dateOnly.includes(':'));
});

test('VocabularyNotebookPage reuses Catalog design tokens/components, summary stats, filter order, and 5-column responsive CSS', async () => {
  const source = await read('src/features/vocabulary/pages/VocabularyNotebookPage.jsx');
  const filterSource = await read('src/features/vocabulary/components/VocabularyFilter.jsx');
  const searchSource = await read('src/features/vocabulary/components/VocabularySearch.jsx');
  const notebookCss = await read('src/features/vocabulary/components/vocabulary-notebook.css');
  const heritageCss = await read('src/styles/heritage.css');
  const catalogSource = await read('src/features/vocabulary/pages/VocabularyCatalogPage.jsx');
  const dictionaryCss = await read('src/features/vocabulary/components/dictionary.css');

  // Reuses dictionary.css + isolated vocabulary-notebook.css without mutating Catalog
  assert.match(source, /import ['"](?:\.\.\/|@\/features\/vocabulary\/)components\/dictionary\.css['"]/);
  assert.match(source, /import ['"](?:\.\.\/|@\/features\/vocabulary\/)components\/vocabulary-notebook\.css['"]/);
  assert.doesNotMatch(source, /components\/vocabulary\.css/);
  assert.match(source, /className="vocabulary-ui dictionary-page vocabulary-notebook-page"/);
  assert.match(source, /ROUTES\.VOCABULARY/);
  assert.match(source, /ROUTES\.VOCABULARY_REVIEW/);
  assert.match(source, /Sổ tay.*từ vựng/);
  assert.match(source, /Ôn tập ngay/);
  assert.match(source, /Thêm từ/);
  assert.match(source, /PAGE_SIZE = 20/);
  assert.match(source, /<Pagination[\s\S]*onChange=/);
  assert.match(source, /<EmptyState/);

  // Summary block mirrors Catalog .dictionary-learning-hub + .dictionary-mastery-grid
  assert.match(source, /dictionary-learning-hub/);
  assert.match(source, /dictionary-mastery-grid/);
  assert.match(source, /dictionary-mastery-rate/);
  assert.match(source, /vocabularyService\.summary/);
  assert.match(source, /summaryUnavailable/);
  assert.match(source, /summary\.totalWords != null/);
  assert.match(source, /Tổng số từ đã lưu/);
  assert.match(source, /Cần ôn hôm nay/);
  assert.match(source, /Đang học/);
  assert.match(source, /Đã thuộc/);
  assert.doesNotMatch(source, /dueWords.*\+.*learningWords|learningWords.*\+.*dueWords/);

  // Filter toolbar mirrors Catalog .dictionary-lookup in strict order: Search -> Course -> Lesson -> Reset
  assert.match(source, /dictionary-lookup/);
  assert.match(source, /dictionary-search-tools/);
  assert.match(source, /dictionary-learning-filters/);
  assert.match(source, /dictionary-reset-filter/);
  const searchIdx = source.indexOf('<VocabularySearch');
  const filterIdx = source.indexOf('<VocabularyFilter');
  const resetIdx = source.indexOf('onClick={resetFilters}');
  assert.ok(searchIdx > 0 && searchIdx < filterIdx && filterIdx < resetIdx);
  assert.match(source, /useSearchParams/);
  assert.match(filterSource, /HolaNativeSelect/);
  assert.match(filterSource, /String\(l\.courseId\) === String\(courseId\)/);
  assert.match(searchSource, /vn-nb-search-icon/);
  assert.match(searchSource, /dictionary-search-box/);

  // Shared Catalog 5/4/3/2/1 @container grid + deduplicated single active modal coordinator
  assert.match(source, /VOCABULARY_NOTEBOOK_CHANGED_EVENT/);
  assert.match(source, /activeModalType\s*=\s*modalState\?\.type \|\| \(routeId \? 'DETAIL' : null\)/);
  assert.match(source, /data\.content\?\.length === 0 && page > 0/);
  assert.match(source, /<div className="dictionary-entry-grid-container">/);
  assert.match(source, /<div className="dictionary-entry-grid">/);
  assert.match(catalogSource, /<div className="dictionary-entry-grid-container">/);
  assert.match(dictionaryCss, /container-type:\s*inline-size/);
  assert.match(dictionaryCss, /@container dictionary-grid \(min-width:520px\)[\s\S]*repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(dictionaryCss, /@container dictionary-grid \(min-width:760px\)[\s\S]*repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(dictionaryCss, /@container dictionary-grid \(min-width:950px\)[\s\S]*repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(dictionaryCss, /@container dictionary-grid \(min-width:1180px\)[\s\S]*repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(dictionaryCss, /\.dictionary-entry-bottom[\s\S]*margin-top:auto/);
  assert.match(notebookCss, /\.modal\.notebook-detail-modal/);
  assert.match(notebookCss, /\.modal\.notebook-form-modal/);
  assert.match(notebookCss, /\.modal\.notebook-delete-modal/);
  assert.doesNotMatch(notebookCss, /!important/);
  assert.doesNotMatch(heritageCss, /\.vocabulary-notebook-page\s+\.(card-grid|vocabulary-card)/);
  assert.match(catalogSource, /partOfSpeechLabel/);
  assert.match(catalogSource, /<SaveVocabularyButton/);
  const globalCss = await read('src/styles.css');
  assert.match(globalCss, /:not\(\.speak-button\):not\(\[class\*="vocab-action-"\]\):hover/);
  const selectSource = await read('src/shared/components/common/HolaSelect.jsx');
  assert.match(selectSource, /closest\('dialog'\)/);
  assert.match(selectSource, /FloatingPortal root=\{portalRoot\}/);
});

test('VocabularyCard aligns with Catalog .dictionary-entry and standalone modals prevent stacking and preserve contracts', async () => {
  const detailSource = await read('src/features/vocabulary/pages/VocabularyNotebookDetailPage.jsx');
  const formSource = await read('src/features/vocabulary/components/VocabularyForm.jsx');
  const deleteSource = await read('src/features/vocabulary/components/VocabularyDeleteModal.jsx');
  const elementsSource = await read('src/features/vocabulary/components/DictionaryElements.jsx');
  const saveButtonSource = await read('src/features/vocabulary/components/SaveVocabularyButton.jsx');
  const cardSource = await read('src/features/vocabulary/components/VocabularyCard.jsx');
  const routerSource = await read('src/app/router/AppRouter.jsx');
  const dictionaryCss = await read('src/features/vocabulary/components/dictionary.css');
  const notebookCss = await read('src/features/vocabulary/components/vocabulary-notebook.css');

  // Layout route keeps VocabularyNotebookPage mounted cleanly for both list & :id detail routes
  assert.match(routerSource, /<Route element=\{<VocabularyNotebookPage \/>\}>\s*<Route path=\{ROUTES\.VOCABULARY_NOTEBOOK\} element=\{null\} \/>\s*<Route path=\{ROUTES\.VOCABULARY_NOTEBOOK_DETAIL\} element=\{null\} \/>\s*<\/Route>/);

  // Catalog .dictionary-entry class hierarchy & subgrid slot order reused in VocabularyCard
  const order = [
    'dictionary-entry notebook-word-card',
    'dictionary-entry-top',
    'dictionary-entry-badges',
    'dictionary-ipa',
    'dictionary-definition-preview',
    'dictionary-example',
    'notebook-word-meta',
    'dictionary-audio',
    'dictionary-entry-bottom',
    'notebook-word-detail-link',
    'notebook-word-actions',
  ];
  let prev = 0;
  for (const marker of order) {
    const idx = cardSource.indexOf(marker);
    assert.ok(idx > prev, `Expected ${marker} after index ${prev} in VocabularyCard`);
    prev = idx;
  }

  assert.match(cardSource, /<BookmarkCheck/);
  assert.match(cardSource, /<SpeakButton[\s\S]*vocabulary-speak-btn/);
  assert.match(cardSource, /formatNotebookDate\([^)]*'date'\)/);
  assert.match(cardSource, /<ArrowUpRight/);
  assert.match(cardSource, /<Pencil/);
  assert.match(cardSource, /<Trash2/);
  assert.match(cardSource, /Xem chi tiết/);
  assert.match(cardSource, /Chỉnh sửa · Edit word/);
  assert.match(cardSource, /Xóa khỏi sổ tay · Remove from notebook/);
  assert.match(cardSource, /location\.search/);

  // Shared alignment, compact pinned save button, and consistent white-on-orange SpeakButton
  assert.match(dictionaryCss, /\.dictionary-entry-top\{display:grid;grid-template-columns:minmax\(0,1fr\) auto/);
  assert.match(dictionaryCss, /@supports \(grid-template-rows:subgrid\)/);
  assert.match(dictionaryCss, /background:var\(--color-red\);color:#ffffff/);
  assert.match(dictionaryCss, /background:var\(--color-red-hover\);color:#ffffff/);
  assert.match(saveButtonSource, /vocab-action-btn/);
  assert.match(elementsSource, /DictionaryAudio[\s\S]*vocabulary-speak-btn/);
  assert.match(elementsSource, /dictionary-example-audio[\s\S]*vocab-action-btn/);
  assert.match(notebookCss, /@supports \(grid-template-rows: subgrid\)/);
  assert.match(notebookCss, /\.modal\.notebook-detail-modal \.dictionary-audio \.speak-button\.vocab-action-btn:hover:not\(:disabled\)[\s\S]*color:\s*#ffffff/);

  // Detail modal uses dedicated notebook-detail-modal, delegates edit/delete without stacking dialogs, and handles 404 cleanly
  assert.match(detailSource, /import ['"](?:\.\.\/|@\/features\/vocabulary\/)components\/dictionary\.css['"]/);
  assert.match(detailSource, /import ['"](?:\.\.\/|@\/features\/vocabulary\/)components\/vocabulary-notebook\.css['"]/);
  assert.match(detailSource, /className="notebook-detail-modal"/);
  assert.match(detailSource, /dictionary-word-header/);
  assert.match(detailSource, /<SpeakButton[\s\S]*vocabulary-speak-btn/);
  assert.match(detailSource, /error\?\.status === 404/);
  assert.doesNotMatch(detailSource, /components\/vocabulary\.css/);
  assert.doesNotMatch(detailSource, /<VocabularyCard/);
  assert.doesNotMatch(detailSource, /<VocabularyForm|<VocabularyDeleteModal/);

  // Form uses standalone notebook-form-modal, resets controlled fields cleanly, splits into 2 sections, locks word+meaning on system words
  assert.match(formSource, /className="notebook-form-modal"/);
  assert.match(formSource, /Thông tin từ vựng/);
  assert.match(formSource, /Thông tin cá nhân/);
  assert.match(formSource, /notebook-form-row-2/);
  assert.match(formSource, /readOnly=\{isSystemWord\}/);
  assert.match(formSource, /submitting\.current/);

  // Delete modal uses standalone notebook-delete-modal and warns about notebook-only deletion & SRS history removal
  assert.match(deleteSource, /className="notebook-delete-modal"/);
  assert.match(deleteSource, /entry\.word/);
  assert.match(deleteSource, /không xóa từ khỏi Kho từ vựng hệ thống/);
  assert.match(deleteSource, /tiến độ ôn tập SRS/);
});

test('MyLearningPage removes duplicate saved-vocabulary tab, keeps 4 KPI cards linking to Notebook, and handles legacy tab=vocabulary safely', async () => {
  const myLearning = await read('src/features/learning/overview/pages/MyLearningPage.jsx');
  const reviewPage = await read('src/features/vocabulary/pages/VocabularyReviewPage.jsx');
  const accountCss = await read('src/styles/account.css');
  const designSystemCss = await read('src/styles/design-system.css');

  // Only two valid tabs remain: courses and quiz
  assert.match(myLearning, /const LEARNING_TABS = new Set\(\['courses', 'quiz'\]\)/);
  assert.doesNotMatch(myLearning, /id:\s*'vocabulary'|Từ vựng đã lưu \(|recentVocab|mylearning-vocab-grid|mylearning-word-chip|SpeakButton/);

  // Legacy ?tab=vocabulary URL falls back safely to default courses tab and cleans query string
  assert.match(myLearning, /const isValidRequestedTab = LEARNING_TABS\.has\(requestedTab\)/);
  assert.match(myLearning, /next\.delete\('tab'\)/);
  assert.match(myLearning, /setSearchParams\(next,\s*\{\s*replace:\s*true\s*\}\)/);

  // All 4 KPI stat cards kept; Saved words KPI navigates to ROUTES.VOCABULARY_NOTEBOOK using overview count without extra list call
  assert.match(myLearning, /Bài đã học/);
  assert.match(myLearning, /Từ đã lưu/);
  assert.match(myLearning, /Chuỗi học tập/);
  assert.match(myLearning, /Thời gian học/);
  assert.match(myLearning, /<Link[\s\S]*to=\{ROUTES\.VOCABULARY_NOTEBOOK\}[\s\S]*data\.savedVocabCount \?\? 0[\s\S]*Mở sổ tay[\s\S]*<ArrowUpRight/);
  assert.doesNotMatch(myLearning, /vocabularyService\.list/);

  // VocabularyReviewPage back-to-learning links point directly to ROUTES.MY_LEARNING without ?tab=vocabulary
  assert.doesNotMatch(reviewPage, /\?tab=vocabulary/);
  assert.match(reviewPage, /to=\{ROUTES\.MY_LEARNING\}[\s\S]*← Góc học tập/);
  // The second "Về góc học tập" link was removed on purpose (commit "remove button from notebook").
  assert.doesNotMatch(reviewPage, /Về góc học tập/);

  // Unused saved-vocabulary styles removed cleanly from account.css and design-system.css
  assert.doesNotMatch(accountCss, /\.mylearning-vocab-|\.mylearning-word-/);
  assert.doesNotMatch(designSystemCss, /\.mylearning-vocab-card/);
});
