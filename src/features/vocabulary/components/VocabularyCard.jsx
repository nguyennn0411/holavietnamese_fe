import { generatePath, Link, useLocation } from 'react-router-dom';
import { BookOpen, BookmarkCheck, Clock3, Eye, Pencil, Trash2 } from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { SpeakButton } from '@/shared/components/common/Ui';
import { ROUTES } from '@/constants/routes';
import { formatNotebookDate, memoryStatusMeta } from '@/features/vocabulary/models/VocabularyEntry';

export { NOTEBOOK_MEMORY_STATUS, formatNotebookDate, memoryStatusMeta } from '@/features/vocabulary/models/VocabularyEntry';

export function VocabularyCard({ entry, onEdit, onDelete, onBeforeOpenDetail, showDetails = true }) {
  const label = useBilingualLabel();
  const location = useLocation();
  const statusMeta = memoryStatusMeta(entry?.review);
  const nextReviewFormatted = formatNotebookDate(entry?.review?.nextReviewAt, label('vi', 'en'));
  const detailPath = `${generatePath(ROUTES.VOCABULARY_NOTEBOOK_DETAIL, { id: String(entry.id) })}${location.search || ''}`;

  const captureBeforeDetail = () => {
    onBeforeOpenDetail?.(entry);
  };

  const detailState = {
    fromSearch: location.search || '',
    notebookScroll: typeof window !== 'undefined'
      ? {
          windowY: window.scrollY || 0,
          mainY: document.getElementById('main-content')?.scrollTop || 0,
        }
      : null,
  };

  return (
    <article className="card vocabulary-card vn-nb-card">
      {/* Hang dau: Nguon tu vung / khoa hoc + Nhan trang thai ghi nho */}
      <div className="vn-nb-card__top">
        <span className="vn-nb-card__source">
          {entry.courseTitle ? (
            entry.courseTitle
          ) : entry.masterVocabularyId != null ? (
            <BilingualText vi="Kho từ vựng" en="System dictionary" />
          ) : (
            <BilingualText vi="Từ cá nhân" en="Personal word" />
          )}
        </span>
        <span className={`vn-nb-status-badge ${statusMeta.className}`}>
          <BilingualText vi={statusMeta.vi} en={statusMeta.en} />
        </span>
      </div>

      {/* Noi dung chinh */}
      <div className="vn-nb-card__body">
        <div className="vn-nb-card__word-row">
          <h2 lang="vi">
            {showDetails ? (
              <Link
                className="vocabulary-word-link vn-nb-card__word-link"
                to={detailPath}
                state={detailState}
                onClick={captureBeforeDetail}
              >
                {entry.word}
              </Link>
            ) : (
              entry.word
            )}
          </h2>
          <span
            className="vn-nb-card__bookmark"
            title={label('Đã lưu vào sổ tay', 'Saved in notebook')}
            aria-label={label('Đã lưu vào sổ tay', 'Saved in notebook')}
          >
            <BookmarkCheck size={17} aria-hidden="true" />
          </span>
        </div>

        {entry.pronunciation && (
          <p className="vn-nb-card__pronunciation">{entry.pronunciation}</p>
        )}

        <p className="meaning preserve-lines vn-nb-card__meaning">{entry.meaning}</p>

        {entry.exampleSentence && (
          <blockquote lang="vi" className="preserve-lines vn-nb-card__example">
            {entry.exampleSentence}
          </blockquote>
        )}

        {(entry.lessonTitle || nextReviewFormatted) && (
          <div className="vn-nb-card__meta">
            {entry.lessonTitle && (
              <span className="vn-nb-card__meta-item">
                <BookOpen size={13} aria-hidden="true" />
                <span>{entry.lessonTitle}</span>
              </span>
            )}
            {nextReviewFormatted && (
              <span className="vn-nb-card__meta-item">
                <Clock3 size={13} aria-hidden="true" />
                <span>
                  <BilingualText vi="Ôn tiếp:" en="Next review:" />{' '}
                  <time dateTime={entry.review.nextReviewAt}>{nextReviewFormatted}</time>
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Hang cuoi: Phat am, Xem chi tiet, Sua, Xoa */}
      <div className="actions vocab-action-group vn-nb-card__actions">
        <SpeakButton
          text={entry.word}
          audioUrl={entry.audioUrl}
          className="vocab-action-btn vocab-action-btn--speak vn-nb-action-speak"
        />
        <div className="vn-nb-card__actions-right">
          {showDetails && (
            <Link
              className="button secondary vocab-action-btn vocab-action-btn--view vn-nb-action-detail"
              to={detailPath}
              state={detailState}
              onClick={captureBeforeDetail}
            >
              <Eye size={14} aria-hidden="true" />
              <BilingualText vi="Xem chi tiết" en="Details" />
            </Link>
          )}
          <button
            type="button"
            className="secondary vn-nb-action-icon"
            title={label('Chỉnh sửa từ', 'Edit word')}
            aria-label={label(`Chỉnh sửa ${entry.word}`, `Edit ${entry.word}`)}
            onClick={() => onEdit(entry)}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="secondary vn-nb-action-icon is-danger"
            title={label('Xóa khỏi sổ tay', 'Remove from notebook')}
            aria-label={label(`Xóa ${entry.word}`, `Delete ${entry.word}`)}
            onClick={() => onDelete(entry)}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
