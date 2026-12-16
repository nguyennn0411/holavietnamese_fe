/**
 * Mô hình từ vựng quản trị: trạng thái, chủ đề, cấp độ, chuyển đổi form ↔ API.
 */
import { bilingualLabel } from '@/shared/components/common/BilingualText';
import { normalizePartOfSpeech } from '@/features/vocabulary/models/Dictionary';

export const VOCABULARY_STATUSES = ['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED'];
export const VOCABULARY_TOPICS = ['FOOD', 'TRAVEL', 'DAILY_LIFE', 'WORK', 'FAMILY', 'CULTURE', 'HISTORY', 'EDUCATION', 'TRANSPORTATION', 'SHOPPING'];
export const VOCABULARY_CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** Only a value from the list is sent; anything else (empty, unknown) becomes null, never a made-up level. */
const oneOf = (value, allowed) => {
  const text = String(value ?? '').trim().toUpperCase();
  return allowed.includes(text) ? text : null;
};

export const newExample = () => ({ exampleVi: '', translationEn: '', audioUrl: '', displayOrder: 0 });
export const newMeaning = () => ({ translationEn: '', definitionEn: '', definitionVi: '', labels: [], usageNote: '', displayOrder: 0, examples: [] });

// Tạo bản nháp form từ dữ liệu từ.
export function vocabularyDraft(entry) {
  return {
    word: entry?.word ?? '',
    pronunciation: entry?.pronunciation ?? '',
    partOfSpeech: entry?.partOfSpeech ? normalizePartOfSpeech(entry.partOfSpeech) : '',
    cefrLevel: entry?.cefrLevel ?? '',
    topic: entry?.topic ?? '',
    audioUrl: entry?.audioUrl ?? '',
    status: entry?.status ?? 'DRAFT',
    meanings: entry ? (entry.meanings ?? []).map((meaning) => ({
      translationEn: meaning.translationEn ?? '',
      definitionEn: meaning.definitionEn ?? '',
      definitionVi: meaning.definitionVi ?? '',
      labels: meaning.labels ?? [],
      usageNote: meaning.usageNote ?? '',
      displayOrder: meaning.displayOrder ?? 0,
      examples: (meaning.examples ?? []).map((example) => ({
        exampleVi: example.exampleVi ?? '',
        translationEn: example.translationEn ?? '',
        audioUrl: example.audioUrl ?? '',
        displayOrder: example.displayOrder ?? 0,
      })),
    })) : [newMeaning()],
  };
}

// Tạo dữ liệu gửi API từ form.
export function vocabularyPayload(draft) {
  const required = (value, label, maxLength) => {
    const text = value.trim();
    if (!text) throw new Error(bilingualLabel(`${label} không được để trống.`, `${bilingualLabel(label)} cannot be empty.`));
    if (maxLength && text.length > maxLength) throw new Error(bilingualLabel(`${label} tối đa ${maxLength} ký tự.`, `${bilingualLabel(label)} max ${maxLength} characters.`));
    return text;
  };
  const optional = (value) => value.trim() || null;
  const order = (value) => {
    if (value === '' || value == null) return null;
    const number = Number(value);
    if (!Number.isInteger(number) || number < 0) throw new Error(bilingualLabel('Thứ tự phải là số nguyên không âm.', 'Order index must be a non-negative integer.'));
    return number;
  };
  if (!draft.meanings.length) throw new Error(bilingualLabel('Cần ít nhất một nghĩa.', 'At least one meaning is required.'));
  for (const meaning of draft.meanings) if (![meaning.translationEn, meaning.definitionVi, meaning.definitionEn].some(value => value?.trim())) throw new Error(bilingualLabel('Mỗi nghĩa cần định nghĩa tiếng Việt hoặc nghĩa tiếng Anh.', 'Each meaning requires either a Vietnamese definition or an English meaning.'));
  return {
    word: required(draft.word, 'Từ vựng', 200),
    pronunciation: optional(draft.pronunciation),
    partOfSpeech: normalizePartOfSpeech(required(draft.partOfSpeech, 'Từ loại', 40)),
    cefrLevel: oneOf(draft.cefrLevel, VOCABULARY_CEFR_LEVELS),
    topic: oneOf(draft.topic, VOCABULARY_TOPICS),
    audioUrl: optional(draft.audioUrl),
    status: draft.status,
    meanings: draft.meanings.map((meaning) => ({
      translationEn: meaning.translationEn.trim() ? required(meaning.translationEn, 'Bản dịch nghĩa', 500) : null,
      definitionEn: optional(meaning.definitionEn),
      definitionVi: optional(meaning.definitionVi || ''),
      labels: meaning.labelsInput == null ? (meaning.labels || []) : meaning.labelsInput.split(',').map(value => value.trim()).filter(Boolean),
      usageNote: optional(meaning.usageNote),
      displayOrder: order(meaning.displayOrder),
      examples: meaning.examples.map((example) => ({
        exampleVi: required(example.exampleVi, 'Ví dụ tiếng Việt'),
        translationEn: optional(example.translationEn),
        audioUrl: optional(example.audioUrl),
        displayOrder: order(example.displayOrder),
      })),
    })),
  };
}
