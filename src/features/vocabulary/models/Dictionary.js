/**
 * Hàm hỗ trợ từ điển: lấy nghĩa theo ngôn ngữ, từ loại, tạo truy vấn tìm kiếm, tô đậm từ.
 */
export const dictionaryMeaning = meaning => (meaning?.translationEn || meaning?.definitionVi || meaning?.definitionEn || '').trim().slice(0, 1000);

export const definitionOf = (meaning, language = 'vi') => {
  const isVi = String(language).toLowerCase().startsWith('vi');
  return isVi
    ? meaning?.definitionVi || meaning?.translationEn || meaning?.definitionEn || ''
    : meaning?.definitionEn || meaning?.translationEn || meaning?.definitionVi || '';
};

const normalizedSearchText = value => String(value || '').normalize('NFC').trim().toLocaleLowerCase('en');

// Tìm nghĩa khớp với từ khóa.
export function matchingMeaning(entry, keyword) {
  const meanings = entry?.meanings || [];
  const needle = normalizedSearchText(keyword);
  if (!needle || meanings.length === 0) return meanings[0];

  return meanings
    .map((meaning, index) => {
      const translation = normalizedSearchText(meaning?.translationEn);
      const score = translation === needle ? 0 : translation.startsWith(needle) ? 1 : translation.includes(needle) ? 2 : 3;
      return { meaning, index, score };
    })
    .sort((left, right) => left.score - right.score || left.index - right.index)[0]?.meaning;
}

// Nhãn từ loại song ngữ theo chuẩn canonical đầy đủ.
export const PARTS_OF_SPEECH = {
  noun: { vi: 'Danh từ', en: 'Noun' },
  verb: { vi: 'Động từ', en: 'Verb' },
  adjective: { vi: 'Tính từ', en: 'Adjective' },
  adverb: { vi: 'Phó từ', en: 'Adverb' },
  pronoun: { vi: 'Đại từ', en: 'Pronoun' },
  numeral: { vi: 'Số từ', en: 'Numeral' },
  particle: { vi: 'Trợ từ', en: 'Particle' },
  conjunction: { vi: 'Liên từ', en: 'Conjunction' },
  preposition: { vi: 'Giới từ', en: 'Preposition' },
  interjection: { vi: 'Thán từ', en: 'Interjection' },
  phrase: { vi: 'Cụm từ', en: 'Phrase' },
  proverb: { vi: 'Tục ngữ', en: 'Proverb' },
  'proper noun': { vi: 'Tên riêng', en: 'Proper noun' },
  abbreviation: { vi: 'Viết tắt', en: 'Abbreviation' },
  determiner: { vi: 'Định từ', en: 'Determiner' },
  prefix: { vi: 'Tiền tố', en: 'Prefix' },
  suffix: { vi: 'Hậu tố', en: 'Suffix' },
  classifier: { vi: 'Loại từ', en: 'Classifier' },
};

export const PART_OF_SPEECH_ALIASES = {
  adj: 'adjective',
  adv: 'adverb',
  pron: 'pronoun',
  num: 'numeral',
  conj: 'conjunction',
  prep: 'preposition',
  intj: 'interjection',
  name: 'proper noun',
  abbrev: 'abbreviation',
  det: 'determiner',
};

export const PART_OF_SPEECH_CODES = Object.keys(PARTS_OF_SPEECH);

export const normalizePartOfSpeech = (value) => {
  const trimmed = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (PARTS_OF_SPEECH[lower]) return lower;
  if (PART_OF_SPEECH_ALIASES[lower]) return PART_OF_SPEECH_ALIASES[lower];
  return trimmed;
};

export const partOfSpeechLabel = (value, language = 'vi') => {
  const canonical = normalizePartOfSpeech(value);
  const labels = PARTS_OF_SPEECH[canonical];
  if (!labels) return value;
  return String(language).toLowerCase().startsWith('vi') ? labels.vi : labels.en;
};

// Tạo tham số tìm kiếm.
export function dictionaryQuery(params) {
  const rawPage = Number(params.get('page') || 0);
  const rawPartOfSpeech = (params.get('partOfSpeech') || '').trim();
  return {
    keyword: params.get('keyword') || '',
    level: params.get('level') || '',
    topic: params.get('topic') || '',
    partOfSpeech: normalizePartOfSpeech(rawPartOfSpeech),
    page: Number.isSafeInteger(rawPage) && rawPage >= 0 ? rawPage : 0,
    size: 20,
  };
}

// Tách câu thành các đoạn để tô đậm từ.
export function highlightedParts(text, word) {
  if (!text || !word) return [{ text: text || '', match: false }];
  const input = text.normalize('NFC'), target = word.normalize('NFC');
  const lower = input.toLocaleLowerCase('vi'), needle = target.toLocaleLowerCase('vi');
  const result = []; let cursor = 0, index;
  while ((index = lower.indexOf(needle, cursor)) >= 0) {
    if (index > cursor) result.push({ text: input.slice(cursor, index), match: false });
    result.push({ text: input.slice(index, index + target.length), match: true }); cursor = index + target.length;
  }
  if (cursor < input.length) result.push({ text: input.slice(cursor), match: false });
  return result;
}
