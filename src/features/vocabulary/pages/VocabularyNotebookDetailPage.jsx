/**
 * Chi tiết một từ trong sổ tay (dạng hộp thoại và dạng trang).
 */
import { useMemo } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Clock3,
  FileText,
  GraduationCap,
  Pencil,
  Trash2,
} from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { Modal } from '@/shared/components/common/Modal';
import { SpeakButton } from '@/shared/components/common/Ui';
import { useVocabularyEntry } from '@/features/vocabulary/hooks/useVocabulary';
import { formatNotebookDate, memoryStatusMeta } from '@/features/vocabulary/models/VocabularyEntry';
import { ROUTES } from '@/constants/routes';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import '@/features/vocabulary/components/dictionary.css';
import '@/features/vocabulary/components/vocabulary-notebook.css';

// Hộp thoại chi tiết.
export function VocabularyNotebookDetailModal({
  entryId,
  initialEntry = null,
  entryOverride = null,
  onClose,
  onEdit,
  onDelete,
}) {
  const label = useBilingualLabel();
  const resource = useVocabularyEntry(entryId);

  const resolvedEntry = useMemo(() => {
    if (entryOverride && String(entryOverride.id) === String(entryId)) {
      return entryOverride;
    }
    if (resource.data && String(resource.data.id) === String(entryId)) {
      return resource.data;
    }
    if (initialEntry && String(initialEntry.id) === String(entryId)) {
      return initialEntry;
    }
    return null;
  }, [entryOverride, resource.data, initialEntry, entryId]);

  const notFound = resource.error?.status === 404 || (resource.error && !resolvedEntry && !resource.loading);
  const lang = label('vi', 'en');
  const statusMeta = memoryStatusMeta(resolvedEntry?.review);
  const nextReview = formatNotebookDate(resolvedEntry?.review?.nextReviewAt, lang);
  const lastReviewed = formatNotebookDate(resolvedEntry?.review?.lastReviewedAt, lang);
  const savedAt = formatNotebookDate(resolvedEntry?.createdAt, lang);

  return (
    <Modal
      title={label('Chi tiết từ vựng', 'Vocabulary details')}
      className="notebook-detail-modal"
      onClose={onClose}
    >
      {resource.loading && !resolvedEntry ? (
        <div className="notebook-modal-body notebook-detail-loading">
          <div className="resource-skeleton" aria-busy="true" aria-label={label('Đang tải chi tiết từ vựng…', 'Loading vocabulary details…')}>
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--row" />
            <div className="skeleton skeleton--row" />
          </div>
        </div>
      ) : notFound && !resolvedEntry ? (
        <div className="notebook-modal-body notebook-detail-empty" role="alert">
          <div className="notebook-detail-notfound">
            <AlertCircle size={24} aria-hidden="true" />
            <div>
              <h3>
                <BilingualText
                  vi="Không tìm thấy từ vựng trong sổ tay"
                  en="Vocabulary word not found"
                />
              </h3>
              <p>
                <BilingualText
                  vi={resource.error?.status === 404
                    ? 'Mục từ này không còn tồn tại trong sổ tay hoặc đã bị xóa trước đó.'
                    : (resource.error?.message || 'Không thể tải thông tin chi tiết của từ vựng lúc này.')}
                  en={resource.error?.status === 404
                    ? 'This vocabulary entry no longer exists in your notebook or was previously deleted.'
                    : (resource.error?.message || 'Could not load vocabulary details right now.')}
                />
              </p>
              <div className="actions" style={{ marginTop: 14 }}>
                {resource.error?.status !== 404 && (
                  <button type="button" className="secondary vocab-action-btn" onClick={resource.reload}>
                    <BilingualText vi="Thử lại" en="Try again" />
                  </button>
                )}
                <button type="button" className="vocab-action-btn" onClick={onClose}>
                  <BilingualText vi="Quay lại danh sách sổ tay" en="Back to notebook" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : resolvedEntry ? (
        <>
          <div className="notebook-modal-body notebook-detail-body">
            {/* Nhan nguon tu + trang thai ghi nho */}
            <div className="notebook-detail-badges">
              <span className={`notebook-detail-source ${resolvedEntry.courseTitle ? 'is-course' : (resolvedEntry.masterVocabularyId != null ? 'is-catalog' : 'is-personal')}`}>
                {resolvedEntry.courseTitle ? (
                  resolvedEntry.courseTitle
                ) : resolvedEntry.masterVocabularyId != null ? (
                  <BilingualText vi="Kho từ vựng hệ thống" en="System dictionary" />
                ) : (
                  <BilingualText vi="Từ cá nhân" en="Personal word" />
                )}
              </span>
              <span className={`notebook-word-status ${statusMeta.className}`}>
                <BilingualText vi={statusMeta.vi} en={statusMeta.en} />
              </span>
            </div>

            {/* Ten tu + Nut nghe phat am + Phien am IPA dong bo .dictionary-word-header */}
            <header className="dictionary-word-header notebook-detail-hero">
              <div className="dictionary-word-title">
                <h1 lang="vi">{resolvedEntry.word}</h1>
                <div className="dictionary-audio notebook-detail-audio">
                  <span>
                    <SpeakButton
                      text={resolvedEntry.word}
                      audioUrl={resolvedEntry.audioUrl}
                      fallbackToSpeech
                      className="vocab-action-btn vocabulary-speak-btn"
                    />
                  </span>
                </div>
              </div>
              {resolvedEntry.pronunciation && (
                <p className="dictionary-ipa notebook-detail-pronunciation">
                  {resolvedEntry.pronunciation}
                </p>
              )}
            </header>

            {/* Nghia cua tu */}
            <section className="notebook-detail-section">
              <h3 className="notebook-detail-label">
                <BilingualText vi="Nghĩa của từ" en="Meaning" />
              </h3>
              <p className="notebook-detail-meaning preserve-lines">{resolvedEntry.meaning}</p>
            </section>

            {/* Cau vi du */}
            {resolvedEntry.exampleSentence && (
              <section className="notebook-detail-section">
                <h3 className="notebook-detail-label">
                  <BilingualText vi="Câu ví dụ" en="Example sentence" />
                </h3>
                <blockquote lang="vi" className="dictionary-example notebook-detail-example preserve-lines">
                  {resolvedEntry.exampleSentence}
                </blockquote>
              </section>
            )}

            {/* Ghi chu ca nhan */}
            {resolvedEntry.note && (
              <section className="notebook-detail-section">
                <h3 className="notebook-detail-label">
                  <FileText size={13} aria-hidden="true" />
                  <BilingualText vi="Ghi chú cá nhân" en="Personal note" />
                </h3>
                <p className="dictionary-usage-note notebook-detail-note preserve-lines">{resolvedEntry.note}</p>
              </section>
            )}

            {/* Thong tin khoa hoc/bai hoc, trang thai & lich on tap SRS */}
            <dl className="notebook-detail-meta">
              {(resolvedEntry.courseTitle || resolvedEntry.lessonTitle) && (
                <div className="notebook-detail-meta-card">
                  <dt>
                    <GraduationCap size={14} aria-hidden="true" />
                    <BilingualText vi="Khóa học & bài học" en="Course & lesson" />
                  </dt>
                  <dd>
                    {resolvedEntry.courseTitle && <strong>{resolvedEntry.courseTitle}</strong>}
                    {resolvedEntry.lessonTitle && (
                      <span className="notebook-detail-submeta">
                        <BookOpen size={13} aria-hidden="true" /> {resolvedEntry.lessonTitle}
                      </span>
                    )}
                  </dd>
                </div>
              )}

              <div className="notebook-detail-meta-card">
                <dt>
                  <Clock3 size={14} aria-hidden="true" />
                  <BilingualText vi="Tiến độ & lịch ôn tập" en="Memory status & schedule" />
                </dt>
                <dd>
                  <strong><BilingualText vi={statusMeta.vi} en={statusMeta.en} /></strong>
                  {nextReview && (
                    <span className="notebook-detail-submeta">
                      <BilingualText vi="Ôn tiếp theo:" en="Next review:" />{' '}
                      <time dateTime={resolvedEntry.review.nextReviewAt}>{nextReview}</time>
                    </span>
                  )}
                  {lastReviewed && (
                    <span className="notebook-detail-submeta">
                      <BilingualText vi="Ôn gần nhất:" en="Last reviewed:" />{' '}
                      <time dateTime={resolvedEntry.review.lastReviewedAt}>{lastReviewed}</time>
                    </span>
                  )}
                </dd>
              </div>

              {savedAt && (
                <div className="notebook-detail-meta-card">
                  <dt>
                    <Calendar size={14} aria-hidden="true" />
                    <BilingualText vi="Thời gian lưu từ" en="Saved on" />
                  </dt>
                  <dd>
                    <time dateTime={resolvedEntry.createdAt}>{savedAt}</time>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="actions notebook-modal-footer notebook-detail-footer">
            <button
              type="button"
              className="secondary vocab-action-btn"
              onClick={() => onEdit?.(resolvedEntry)}
            >
              <Pencil size={15} aria-hidden="true" />
              <BilingualText vi="Chỉnh sửa" en="Edit" />
            </button>
            <button
              type="button"
              className="danger secondary vocab-action-btn"
              onClick={() => onDelete?.(resolvedEntry)}
            >
              <Trash2 size={15} aria-hidden="true" />
              <BilingualText vi="Xóa khỏi sổ tay" en="Remove from notebook" />
            </button>
          </div>
        </>
      ) : null}
    </Modal>
  );
}

// Trang chi tiết.
export function VocabularyNotebookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = `${ROUTES.VOCABULARY_NOTEBOOK}${location.search || ''}`;

  return (
    <VocabularyNotebookDetailModal
      entryId={id}
      initialEntry={location.state?.entry || null}
      onClose={() => navigate(backTo, { replace: true })}
    />
  );
}
