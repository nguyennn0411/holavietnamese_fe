export class VocabularyEntry {
  constructor(data) {
    Object.assign(this, data);
  }
}

export const NOTEBOOK_MEMORY_STATUS = {
  NEW: { vi: 'Từ mới', en: 'New', className: 'is-new' },
  LEARNING: { vi: 'Đang học', en: 'Learning', className: 'is-learning' },
  REVIEW: { vi: 'Đang ghi nhớ', en: 'Reviewing', className: 'is-review' },
  MASTERED: { vi: 'Đã thuộc', en: 'Mastered', className: 'is-mastered' },
};

export function memoryStatusMeta(review) {
  const key = review?.memoryStatus;
  if (key && NOTEBOOK_MEMORY_STATUS[key]) {
    return NOTEBOOK_MEMORY_STATUS[key];
  }
  return { vi: 'Chưa có dữ liệu', en: 'No review data', className: 'is-unknown' };
}

export function formatNotebookDate(value, language = 'vi') {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleString(language.startsWith('vi') ? 'vi-VN' : 'en-US');
}
