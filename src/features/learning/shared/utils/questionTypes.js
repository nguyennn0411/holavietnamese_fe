/**
 * Chuẩn hóa loại câu hỏi và nhãn song ngữ dùng chung cho Quiz, Trial, Learning Path và Lesson.
 */

const QUESTION_TYPE_ALIASES = {
  SINGLE_CHOICE: 'MULTIPLE_CHOICE',
  MULTI_SELECT: 'MULTIPLE_SELECT',
  FILL_IN_THE_BLANK: 'FILL_BLANK',
  IMAGE_CHOICE: 'IMAGE_SELECTION',
  AUDIO_CHOICE: 'LISTENING',
};

export const QUESTION_TYPE_LABELS = {
  MULTIPLE_CHOICE: { vi: 'Trắc nghiệm', en: 'Multiple choice' },
  MULTIPLE_SELECT: { vi: 'Chọn nhiều đáp án', en: 'Multiple select' },
  TRUE_FALSE: { vi: 'Đúng / Sai', en: 'True / False' },
  FILL_BLANK: { vi: 'Điền từ', en: 'Fill in the blank' },
  TRANSLATION: { vi: 'Dịch câu', en: 'Translation' },
  MATCHING: { vi: 'Ghép cặp', en: 'Matching' },
  REORDER: { vi: 'Sắp xếp câu', en: 'Reorder sentence' },
  REORDER_SENTENCE: { vi: 'Sắp xếp câu', en: 'Reorder sentence' },
  LISTENING: { vi: 'Nghe hiểu', en: 'Listening' },
  IMAGE_SELECTION: { vi: 'Chọn hình ảnh', en: 'Image selection' },
};

export function normalizeQuestionType(rawType, fallback = 'FILL_BLANK') {
  const key = String(rawType || '').trim().toUpperCase();
  if (!key) return fallback;
  return QUESTION_TYPE_ALIASES[key] || key;
}

export function getQuestionTypeLabel(rawType, isVi = true, fallbackType = 'MULTIPLE_CHOICE') {
  const normalized = normalizeQuestionType(rawType, fallbackType);
  const entry = QUESTION_TYPE_LABELS[normalized] || QUESTION_TYPE_LABELS[String(rawType || '').trim().toUpperCase()];
  if (entry) return isVi ? entry.vi : entry.en;
  return isVi ? 'Câu hỏi' : 'Question';
}
