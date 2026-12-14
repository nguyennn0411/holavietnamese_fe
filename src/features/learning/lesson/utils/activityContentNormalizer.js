/**
 * Conservative presentation normalizer for ActivityContent payloads across A1–C2.
 *
 * Separates reading passages, short model sentences, question prompts,
 * translations, and supplementary body text without altering answer contracts
 * or fabricating missing translations.
 */

// Làm sạch chuỗi.
function cleanString(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n?/g, '\n').trim();
}

// Chuẩn hóa chuỗi để so sánh.
function normalizeForComparison(text) {
  return cleanString(text)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * If `prompt` starts with an exact copy of `passage` (ignoring minor whitespace
 * or line-ending differences), strip the duplicated prefix and return only the
 * remaining question text. Returns `''` if `prompt` is an exact duplicate of `passage`.
 */
function stripDuplicatePassagePrefix(passage, prompt) {
  const normPassage = normalizeForComparison(passage);
  const normPrompt = normalizeForComparison(prompt);
  if (!normPassage || !normPrompt) return cleanString(prompt);

  if (normPrompt === normPassage) {
    return '';
  }

  // Exact prefix match on normalized text
  if (normPrompt.startsWith(normPassage)) {
    const remainder = normPrompt.slice(normPassage.length).replace(/^[\s\-–—:]+/, '').trim();
    return remainder;
  }

  // Exact prefix match ignoring single-line vs multi-line whitespace collapse
  const flatPassage = normPassage.replace(/\s+/g, ' ');
  const flatPrompt = normPrompt.replace(/\s+/g, ' ');
  if (flatPrompt === flatPassage) {
    return '';
  }
  if (flatPrompt.startsWith(flatPassage)) {
    const remainder = flatPrompt.slice(flatPassage.length).replace(/^[\s\-–—:]+/, '').trim();
    return remainder;
  }

  return cleanString(prompt);
}

/**
 * Determines whether a Vietnamese text block should be styled as a short
 * isolated model sentence / pronunciation target rather than a reading passage.
 */
function isShortModelPhrase(text, activityType) {
  const cleaned = cleanString(text);
  if (!cleaned) return false;
  const type = String(activityType || '').toUpperCase();
  if (['SOUND_PATTERN', 'PRONUNCIATION'].includes(type)) {
    return !cleaned.includes('\n') && cleaned.length <= 120;
  }
  // Never style multi-line or multi-sentence passages (> 95 chars) as a large display phrase
  if (cleaned.includes('\n') || cleaned.length > 95) return false;
  const sentenceBreaks = cleaned.match(/[.!?。]\s+\S/g);
  if (sentenceBreaks && sentenceBreaks.length > 0) return false;
  return true;
}

// Chuẩn hóa nội dung hoạt động về một định dạng chung.
export function normalizeActivityContent(content = {}, activityType = '') {
  const type = String(activityType || '').toUpperCase();
  const isTranslationExercise = type === 'TRANSLATION';

  const rawTextVi = cleanString(content.textVi);
  const rawPromptVi = cleanString(content.promptVi || content.instructionVi || content.prompt || content.instruction);
  const rawPromptEn = cleanString(content.promptEn || content.instructionEn);
  const rawPrompt = cleanString(rawPromptVi || rawPromptEn);
  const rawBody = cleanString(content.body);
  const rawTranslation = cleanString(content.textEn || content.translation);
  const importedHtml = content.importedExact && typeof content.html === 'string' && content.html.trim()
    ? content.html
    : '';

  let passage = '';
  let modelSentence = '';
  let questionPrompt = rawPrompt;
  let questionPromptVi = rawPromptVi;
  let questionPromptEn = rawPromptEn;
  let richBody = '';
  let translation = '';

  if (rawTextVi) {
    if (isShortModelPhrase(rawTextVi, type)) {
      modelSentence = rawTextVi;
    } else {
      passage = rawTextVi;
    }
  }

  // Deduplicate prompt against passage or model sentence
  const primaryText = passage || modelSentence;
  if (primaryText && questionPrompt) {
    questionPrompt = stripDuplicatePassagePrefix(primaryText, questionPrompt);
  }
  if (primaryText && questionPromptVi) {
    questionPromptVi = stripDuplicatePassagePrefix(primaryText, questionPromptVi);
  }
  if (primaryText && questionPromptEn) {
    questionPromptEn = stripDuplicatePassagePrefix(primaryText, questionPromptEn);
  }
  if (rawTranslation && questionPromptEn) {
    questionPromptEn = stripDuplicatePassagePrefix(rawTranslation, questionPromptEn);
  }
  if (rawTranslation && !rawPromptVi && questionPrompt) {
    questionPrompt = stripDuplicatePassagePrefix(rawTranslation, questionPrompt);
  }

  // Deduplicate richBody against primaryText and questionPrompt
  if (rawBody) {
    const afterPrimary = primaryText ? stripDuplicatePassagePrefix(primaryText, rawBody) : rawBody;
    const afterPrompt = questionPrompt && afterPrimary
      ? stripDuplicatePassagePrefix(questionPrompt, afterPrimary)
      : afterPrimary;
    if (afterPrompt) {
      // If there is no passage/modelSentence yet and richBody is a long Vietnamese reading text, treat as richBody
      richBody = afterPrompt;
    }
  }

  // Keep translation as an optional support section (never reveal answer on TRANSLATION exercises)
  if (rawTranslation && !isTranslationExercise) {
    const normTr = normalizeForComparison(rawTranslation);
    const matchesPrimary = primaryText && normalizeForComparison(primaryText) === normTr;
    const matchesPrompt = questionPrompt && normalizeForComparison(questionPrompt) === normTr;
    const matchesBody = richBody && normalizeForComparison(richBody) === normTr;
    if (!matchesPrimary && !matchesPrompt && !matchesBody) {
      translation = rawTranslation;
    }
  }

  return {
    passage,
    modelSentence,
    questionPrompt,
    questionPromptVi: questionPromptVi || questionPrompt,
    questionPromptEn: questionPromptEn || questionPrompt,
    richBody,
    translation,
    importedHtml,
  };
}
