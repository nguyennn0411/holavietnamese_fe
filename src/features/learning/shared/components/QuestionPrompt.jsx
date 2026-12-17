/**
 * Hiển thị nội dung câu hỏi chuẩn hóa: phân biệt câu ngắn, đoạn đọc hiểu dài, câu điền từ, dịch và media.
 */
import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { MediaPlayer } from '@/features/learning/shared/components/MediaPlayer';
import { normalizeQuestionType } from '@/features/learning/shared/utils/questionTypes';

function splitPassageAndQuestion(text, normalizedType) {
  const raw = String(text || '').trim();
  if (!raw) return { passage: '', questionText: '', isLongForm: false };

  // Explicit blank-line separation where the first part is a passage/context and the trailing part is a question.
  const doubleNewlineIdx = raw.lastIndexOf('\n\n');
  if (doubleNewlineIdx > 0) {
    const head = raw.slice(0, doubleNewlineIdx).trim();
    const tail = raw.slice(doubleNewlineIdx + 2).trim();
    if (head.length >= 100 && tail.length > 0 && tail.length <= 240) {
      return { passage: head, questionText: tail, isLongForm: true };
    }
    if (normalizedType === 'TRANSLATION' && head.length > 0 && tail.length > 0) {
      return { passage: tail, questionText: head, isLongForm: false };
    }
  }

  // Explicit "Câu hỏi:" / "Question:" marker on a new line.
  const markerMatch = raw.match(/\n\s*((?:Câu hỏi|Question)\s*:\s*[\s\S]+)$/i);
  if (markerMatch && markerMatch.index > 60) {
    const head = raw.slice(0, markerMatch.index).trim();
    const tail = markerMatch[1].trim();
    return { passage: head, questionText: tail, isLongForm: true };
  }

  // Translation or Fill-blank with single newline between instruction and source/blank sentence.
  if (normalizedType === 'TRANSLATION' || normalizedType === 'FILL_BLANK') {
    const firstNewline = raw.indexOf('\n');
    if (firstNewline > 0) {
      const firstLine = raw.slice(0, firstNewline).trim();
      const rest = raw.slice(firstNewline + 1).trim();
      if (firstLine.length <= 140 && rest.length > 0) {
        return { passage: rest, questionText: firstLine, isLongForm: rest.length >= 180 };
      }
    }
  }

  const lineCount = raw.split('\n').length;
  const isLongForm = raw.length >= 180 || lineCount >= 3;
  return { passage: '', questionText: raw, isLongForm };
}

export function QuestionPrompt({ question, headingRef, compact = false }) {
  const { i18n } = useTranslation();
  const bLabel = useBilingualLabel();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('vi');
  const normalizedType = normalizeQuestionType(question?.questionType, 'MULTIPLE_CHOICE');

  const rawPrompt = isVi
    ? (question?.promptVi || question?.prompt || question?.promptEn || '')
    : (question?.promptEn || question?.prompt || question?.promptVi || '');
  const structuredPassage = isVi
    ? (question?.passageVi || question?.passage || question?.passageEn || '')
    : (question?.passageEn || question?.passage || question?.passageVi || '');

  const parsed = structuredPassage
    ? { passage: structuredPassage.trim(), questionText: rawPrompt.trim(), isLongForm: true }
    : splitPassageAndQuestion(rawPrompt, normalizedType);

  const hasSplitPassage = Boolean(parsed.passage && parsed.questionText);
  const isLongSingleBlock = !hasSplitPassage && parsed.isLongForm;

  return (
    <div className={`question-prompt-block ${compact ? 'is-compact' : ''}`}>
      {hasSplitPassage && (
        <div className="question-passage-box vn-diacritic-safe" lang={isVi ? 'vi' : undefined}>
          {parsed.passage}
        </div>
      )}

      {parsed.questionText && (
        isLongSingleBlock ? (
          <div
            ref={headingRef}
            tabIndex={headingRef ? -1 : undefined}
            className="question-passage-box question-passage-box--standalone vn-diacritic-safe outline-none"
          >
            {parsed.questionText}
          </div>
        ) : (
          <h2
            ref={headingRef}
            tabIndex={headingRef ? -1 : undefined}
            className={`question-prompt-heading ${compact ? 'is-compact' : ''} vn-diacritic-safe outline-none`}
          >
            {parsed.questionText}
          </h2>
        )
      )}

      {!compact && question?.imageUrl && (
        <div className="question-media-frame">
          <ContentImage
            className="question-media max-h-72 w-auto object-contain rounded-xl"
            src={question.imageUrl}
            alt={bLabel('Hình minh họa câu hỏi', 'Question illustration')}
          />
        </div>
      )}

      {!compact && question?.audioUrl && (
        <div className="question-listening-box">
          <div className="question-listening-label">
            <Volume2 size={15} aria-hidden="true" />
            <BilingualText vi="Nghe đoạn âm thanh" en="Listen to the audio" />
          </div>
          <MediaPlayer audioUrl={question.audioUrl} />
        </div>
      )}
    </div>
  );
}
