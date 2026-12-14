/**
 * Centralized EN/VI localization helpers and activity-type display labels
 * for the Lesson Learning Workspace.
 */

export const ACTIVITY_TYPE_LABELS = {
  TEXT: { vi: 'Bài đọc', en: 'Reading' },
  IMAGE: { vi: 'Hình ảnh minh họa', en: 'Visual guide' },
  AUDIO: { vi: 'Luyện nghe', en: 'Audio' },
  VIDEO: { vi: 'Video bài học', en: 'Lesson video' },
  VOCABULARY: { vi: 'Từ vựng', en: 'Vocabulary' },
  FLASHCARD: { vi: 'Thẻ ghi nhớ', en: 'Flashcards' },
  DIALOGUE: { vi: 'Hội thoại', en: 'Dialogue' },
  GRAMMAR: { vi: 'Ngữ pháp', en: 'Grammar' },
  SOUND_PATTERN: { vi: 'Mẫu âm & phát âm', en: 'Sound pattern' },
  MULTIPLE_CHOICE: { vi: 'Trắc nghiệm', en: 'Multiple choice' },
  FILL_BLANK: { vi: 'Điền vào chỗ trống', en: 'Fill in the blank' },
  MATCHING: { vi: 'Ghép cặp', en: 'Matching' },
  REORDER_SENTENCE: { vi: 'Sắp xếp câu', en: 'Sentence ordering' },
  LISTEN_AND_CHOOSE: { vi: 'Nghe và chọn', en: 'Listen and choose' },
  LISTEN_AND_TYPE: { vi: 'Nghe và viết', en: 'Listen and type' },
  LISTENING: { vi: 'Luyện nghe hiểu', en: 'Listening practice' },
  TRANSLATION: { vi: 'Luyện dịch', en: 'Translation' },
  PRACTICE: { vi: 'Luyện tập', en: 'Practice' },
  QUIZ: { vi: 'Bài kiểm tra', en: 'Quiz' },
  PRONUNCIATION: { vi: 'Luyện phát âm', en: 'Pronunciation' },
  AI_CONVERSATION: { vi: 'Hội thoại cùng AI', en: 'AI conversation' },
  AI_ROLEPLAY: { vi: 'Đóng vai cùng AI', en: 'AI roleplay' },
};

function cleanText(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed && trimmed.toLowerCase() !== 'undefined' && trimmed.toLowerCase() !== 'null'
    ? trimmed
    : '';
}

// Nhãn song ngữ của loại hoạt động.
export function getActivityTypePair(type) {
  const key = String(type || '').toUpperCase().trim();
  if (ACTIVITY_TYPE_LABELS[key]) {
    return ACTIVITY_TYPE_LABELS[key];
  }
  const readable = key
    ? key.toLowerCase().replaceAll('_', ' ').replace(/^\w/, (ch) => ch.toUpperCase())
    : '';
  return {
    vi: readable || 'Hoạt động',
    en: readable || 'Activity',
  };
}

export function getActivityTypeLabel(type, lang = 'vi') {
  const pair = getActivityTypePair(type);
  return lang === 'vi' ? pair.vi : pair.en;
}

/**
 * Resolves a clean { vi, en } pair from an API object's bilingual fields
 * without fabricating translations or returning blank/undefined strings.
 *
 * Legacy `baseKey` (e.g. `title`) is treated as the English/default fallback
 * when `titleEn` is absent, and as Vietnamese fallback when `titleVi` is absent.
 */
export function getLocalizedPair(item, baseKey = 'title', fallback = { vi: '', en: '' }) {
  if (!item || typeof item !== 'object') {
    return { vi: cleanText(fallback.vi), en: cleanText(fallback.en) };
  }
  const viRaw = cleanText(item[`${baseKey}Vi`]);
  const enRaw = cleanText(item[`${baseKey}En`]);
  const legacyRaw = cleanText(item[baseKey]);

  const vi = viRaw || legacyRaw || enRaw || cleanText(fallback.vi);
  const en = enRaw || legacyRaw || viRaw || cleanText(fallback.en);

  return { vi, en };
}

// Lấy văn bản theo ngôn ngữ.
export function getLocalizedText(item, lang = 'vi', baseKey = 'title', fallback = { vi: '', en: '' }) {
  const pair = getLocalizedPair(item, baseKey, fallback);
  return lang === 'vi' ? pair.vi : pair.en;
}

// Thời lượng song ngữ.
export function formatDurationPair(minutes) {
  const value = Number(minutes);
  if (!Number.isFinite(value) || value <= 0) return null;
  return {
    vi: `${value} phút`,
    en: `${value} min`,
  };
}
