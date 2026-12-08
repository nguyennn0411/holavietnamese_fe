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
});

test('VocabularyNotebookPage renders redesigned header, 4 non-overlapping SRS stat cards, filter toolbar, and sync listeners', async () => {
  const source = await read('src/features/vocabulary/pages/VocabularyNotebookPage.jsx');
  const filterSource = await read('src/features/vocabulary/components/VocabularyFilter.jsx');
  const searchSource = await read('src/features/vocabulary/components/VocabularySearch.jsx');
  const cssSource = await read('src/features/vocabulary/components/vocabulary.css');

  // Header links & CTAs
  assert.match(source, /ROUTES\.VOCABULARY/);
  assert.match(source, /ROUTES\.MY_LEARNING/);
  assert.match(source, /ROUTES\.VOCABULARY_REVIEW/);
  assert.match(source, /Sổ tay từ vựng/);
  assert.match(source, /Lưu giữ từ mới, ôn tập và ghi nhớ mỗi ngày\./);
  assert.match(source, /Ôn tập ngay/);
  assert.match(source, /Thêm từ/);

  // 4 SRS summary cards without fake 0s on error or double-counting dueWords
  assert.match(source, /vocabularyService\.summary/);
  assert.match(source, /summaryUnavailable/);
  assert.match(source, /summary\.totalWords != null/);
  assert.match(source, /Tổng số từ đã lưu/);
  assert.match(source, /Cần ôn hôm nay/);
  assert.match(source, /Đang học/);
  assert.match(source, /Đã thuộc/);
  assert.doesNotMatch(source, /dueWords.*\+.*learningWords|learningWords.*\+.*dueWords/);

  // URL-preserved filter toolbar order: Search -> Course -> Lesson -> Reset
  const searchIdx = source.indexOf('<VocabularySearch');
  const filterIdx = source.indexOf('<VocabularyFilter');
  const resetIdx = source.indexOf('onClick={resetFilters}');
  assert.ok(searchIdx > 0 && searchIdx < filterIdx && filterIdx < resetIdx);
  assert.match(source, /useSearchParams/);
  assert.match(source, /setTimeout\([\s\S]*250\)/);
  assert.match(filterSource, /HolaNativeSelect/);
  assert.match(filterSource, /String\(l\.courseId\) === String\(courseId\)/);
  assert.match(searchSource, /vn-nb-search-icon/);

  // Event sync + page adjustment after delete + 2-column grid CSS
  assert.match(source, /VOCABULARY_NOTEBOOK_CHANGED_EVENT/);
  assert.match(source, /data\.content\?\.length === 0 && page > 0/);
  assert.match(cssSource, /\.vocabulary-notebook-page \.vn-nb-card-grid[\s\S]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(cssSource, /\.vocabulary-notebook-page \.vn-nb-stats-grid[\s\S]*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
});

test('Notebook detail modal, form modal, and delete modal preserve filters, master lock, and delete warnings', async () => {
  const detailSource = await read('src/features/vocabulary/pages/VocabularyNotebookDetailPage.jsx');
  const formSource = await read('src/features/vocabulary/components/VocabularyForm.jsx');
  const deleteSource = await read('src/features/vocabulary/components/VocabularyDeleteModal.jsx');
  const cardSource = await read('src/features/vocabulary/components/VocabularyCard.jsx');

  // Detail modal renders dedicated layout (not VocabularyCard), preserves location.search + scroll snapshot
  assert.doesNotMatch(detailSource, /<VocabularyCard/);
  assert.match(detailSource, /vn-nb-detail/);
  assert.match(detailSource, /location\.search/);
  assert.match(detailSource, /restoreScroll/);
  assert.match(cardSource, /location\.search/);
  assert.match(cardSource, /notebookScroll/);

  // Form splits into 2 sections, locks word+meaning on system words, prevents double submit
  assert.match(formSource, /Thông tin từ vựng/);
  assert.match(formSource, /Thông tin cá nhân/);
  assert.match(formSource, /vn-nb-form-row-2/);
  assert.match(formSource, /readOnly=\{isSystemWord\}/);
  assert.match(formSource, /submitting\.current/);

  // Delete modal warns about notebook-only deletion & SRS history removal
  assert.match(deleteSource, /entry\.word/);
  assert.match(deleteSource, /không xóa từ khỏi Kho từ vựng hệ thống/);
  assert.match(deleteSource, /tiến độ ôn tập SRS/);
});
