/**
 * Mô hình mục sổ tay và trạng thái ghi nhớ.
 */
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

// Nhãn/màu theo mức ghi nhớ.
export function memoryStatusMeta(review) {
  const key = review?.memoryStatus;
  if (key && NOTEBOOK_MEMORY_STATUS[key]) {
    return NOTEBOOK_MEMORY_STATUS[key];
  }
  return { vi: 'Chưa có dữ liệu', en: 'No review data', className: 'is-unknown' };
}

// Định dạng ngày theo ngôn ngữ.
export function formatNotebookDate(value, language = 'vi', style = 'medium') {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const locale = language.startsWith('vi') ? 'vi-VN' : 'en-US';
  if (style === 'date') {
    return parsed.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  if (style === 'short') {
    return parsed.toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' });
  }
  return parsed.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}
