/**
 * Thẻ một từ trong sổ tay: từ, nghĩa, phát âm, trạng thái nhớ, sửa/xóa.
 */
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, BookOpen, BookmarkCheck, Calendar, Pencil, Trash2 } from 'lucide-react';
import { BilingualText, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { SpeakButton } from '@/shared/components/common/Ui';
import { ROUTES } from '@/constants/routes';
import { formatNotebookDate, memoryStatusMeta } from '@/features/vocabulary/models/VocabularyEntry';

export { NOTEBOOK_MEMORY_STATUS, formatNotebookDate, memoryStatusMeta } from '@/features/vocabulary/models/VocabularyEntry';

export function VocabularyCard({ entry, onEdit, onDelete, onBeforeOpenDetail, showDetails = true }) {
  const label = useBilingualLabel();
  const textLanguage = useTextLanguage();
  const location = useLocation();
  const statusMeta = memoryStatusMeta(entry?.review);
  const detailUrl = `${ROUTES.VOCABULARY_NOTEBOOK}/${entry.id}${location.search}`;
  const isCatalogWord = entry?.masterVocabularyId != null;

  const captureBeforeDetail = () => {
    onBeforeOpenDetail?.(entry);
  };

  const detailState = {
    entry,
    notebookSearch: location.search,
  };

  const nextReviewDate = formatNotebookDate(entry?.review?.nextReviewAt, textLanguage, 'date');
  const fullReviewTime = formatNotebookDate(entry?.review?.nextReviewAt, textLanguage, 'medium');

  const sourceBadgeClass = entry?.courseTitle
    ? 'dictionary-level-badge notebook-source-pill'
    : (isCatalogWord ? 'dictionary-pos notebook-source-pill' : 'dictionary-topic-badge notebook-source-pill is-personal');
  const sourceLabelText = entry?.courseTitle
    || (isCatalogWord ? label('Kho từ vựng', 'Vocabulary catalog') : label('Từ cá nhân', 'Personal word'));

  const viewTooltip = label('Xem chi tiết · View details', 'View details · Xem chi tiết');
  const editTooltip = label('Chỉnh sửa · Edit word', 'Edit word · Chỉnh sửa');
  const deleteTooltip = label('Xóa khỏi sổ tay · Remove from notebook', 'Remove from notebook · Xóa khỏi sổ tay');

  return (
    <article className="dictionary-entry notebook-word-card">
      {/* Hang 1: Nhan nguon & trang thai giong .dictionary-entry-top + BookmarkCheck */}
      <div className="dictionary-entry-top">
        <div className="dictionary-entry-badges">
          <span className={sourceBadgeClass} title={sourceLabelText}>
            {entry?.courseTitle ? (
              entry.courseTitle
            ) : isCatalogWord ? (
              <BilingualText vi="Kho từ vựng" en="Vocabulary catalog" />
            ) : (
              <BilingualText vi="Từ cá nhân" en="Personal word" />
            )}
          </span>
          <span className={`notebook-word-status ${statusMeta.className}`}>
            <BilingualText vi={statusMeta.vi} en={statusMeta.en} />
          </span>
        </div>
        <span className="notebook-word-bookmark" aria-hidden="true">
          <BookmarkCheck size={15} />
        </span>
      </div>

      {/* Ten tu & phien am dong bo Catalog (.dictionary-entry h3 & .dictionary-ipa) */}
      <h3 lang="vi">
        <Link
          to={detailUrl}
          state={detailState}
          onClick={captureBeforeDetail}
          title={entry.word}
        >
          {entry.word}
        </Link>
      </h3>
      {entry.pronunciation && (
        <p className="dictionary-ipa" title={entry.pronunciation}>
          {entry.pronunciation}
        </p>
      )}

      {/* Nghia cua tu ngay ben duoi ten tu va phien am */}
      <p className="dictionary-definition-preview notebook-word-meaning" title={entry.meaning}>
        {entry.meaning}
      </p>

      {/* Cau vi du (.dictionary-example) toi da 2 dong */}
      {entry.exampleSentence && (
        <div className="dictionary-example notebook-word-example" title={entry.exampleSentence}>
          <p className="preserve-lines" lang="vi">
            {entry.exampleSentence}
          </p>
        </div>
      )}

      {/* Thong tin bo sung: Bai hoc & ngay on tap tiep theo */}
      {(entry.lessonTitle || nextReviewDate) && (
        <div className="notebook-word-meta">
          {entry.lessonTitle && (
            <span className="notebook-word-meta__item" title={entry.lessonTitle}>
              <BookOpen size={13} aria-hidden="true" />
              <span className="notebook-word-meta__text">{entry.lessonTitle}</span>
            </span>
          )}
          {nextReviewDate && (
            <span className="notebook-word-meta__item" title={fullReviewTime || nextReviewDate}>
              <Calendar size={13} aria-hidden="true" />
              <time className="notebook-word-meta__text" dateTime={entry.review.nextReviewAt}>
                <BilingualText vi={`Ôn: ${nextReviewDate}`} en={`Review: ${nextReviewDate}`} />
              </time>
            </span>
          )}
        </div>
      )}

      {/* Hang nghe phat am nam ngay tren divider day card (dong bo Track 7 voi Catalog) */}
      <div className="dictionary-audio notebook-card-audio">
        <span>
          <SpeakButton
            text={entry.word}
            audioUrl={entry.audioUrl}
            fallbackToSpeech
            className="vocab-action-btn vocabulary-speak-btn"
          />
          <small>
            <BilingualText vi="Nghe phát âm" en="Listen" />
          </small>
        </span>
      </div>

      {/* Hang thao tac cuoi card dong bo .dictionary-entry-bottom (Track 8) */}
      <div className="dictionary-entry-bottom notebook-word-bottom">
        {showDetails ? (
          <Link
            to={detailUrl}
            state={detailState}
            onClick={captureBeforeDetail}
            className="notebook-word-detail-link"
            title={viewTooltip}
            aria-label={`${viewTooltip}: ${entry.word}`}
          >
            <BilingualText vi="Xem chi tiết" en="Details" />
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        ) : (
          <span />
        )}
        <div className="notebook-word-actions">
          <button
            type="button"
            className="vocab-action-btn notebook-icon-btn"
            onClick={() => onEdit?.(entry)}
            title={editTooltip}
            aria-label={`${editTooltip}: ${entry.word}`}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="vocab-action-btn notebook-icon-btn is-danger"
            onClick={() => onDelete?.(entry)}
            title={deleteTooltip}
            aria-label={`${deleteTooltip}: ${entry.word}`}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
