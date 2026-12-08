import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock3,
  FileText,
  GraduationCap,
  Pencil,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { Modal } from '@/shared/components/common/Modal';
import { SpeakButton } from '@/shared/components/common/Ui';
import { VocabularyForm } from '@/features/vocabulary/components/VocabularyForm';
import { VocabularyDeleteModal } from '@/features/vocabulary/components/VocabularyDeleteModal';
import { formatNotebookDate, memoryStatusMeta } from '@/features/vocabulary/models/VocabularyEntry';
import { useVocabularyEntry, useVocabularyOptions } from '@/features/vocabulary/hooks/useVocabulary';
import { VocabularyNotebookPage } from '@/features/vocabulary/pages/VocabularyNotebookPage';
import { ROUTES } from '@/constants/routes';
import '@/features/vocabulary/components/vocabulary.css';

export function VocabularyNotebookDetailPage() {
  const { id } = useParams();
  const label = useBilingualLabel();
  const location = useLocation();
  const navigate = useNavigate();
  const resource = useVocabularyEntry(id);
  const [savedNotice, setSavedNotice] = useState(false);

  const searchQuery = location.search || location.state?.fromSearch || '';
  const backTo = `${ROUTES.VOCABULARY_NOTEBOOK}${searchQuery}`;
  const closeState = { restoreScroll: location.state?.notebookScroll || null };

  const handleClose = () => {
    navigate(backTo, { replace: true, state: closeState });
  };

  return (
    <>
      <VocabularyNotebookPage />
      <section className="vocabulary-detail-page vocabulary-ui vocabulary-notebook-detail">
        <Modal
          title={label('Chi tiết từ vựng', 'Vocabulary details')}
          className="vn-nb-modal vn-nb-modal--detail"
          onClose={handleClose}
        >
          {savedNotice && (
            <div className="vn-nb-status-banner" role="status" style={{ marginBottom: 16 }}>
              <span><BilingualText vi="Đã cập nhật thông tin từ vựng." en="Vocabulary entry updated." /></span>
            </div>
          )}

          <ResourceState resource={resource}>
            {entry => (
              <NotebookEntryDetails
                key={entry.id}
                entry={entry}
                backTo={backTo}
                closeState={closeState}
                onSaved={() => {
                  setSavedNotice(true);
                  toast.success(label('Đã cập nhật từ vựng.', 'Updated vocabulary word.'));
                  resource.reload();
                }}
              />
            )}
          </ResourceState>

          <div className="vocabulary-detail-footer vn-nb-detail-footer">
            <Link className="vn-nb-back-link" to={backTo} state={closeState} replace>
              <ArrowLeft size={15} aria-hidden="true" />
              <BilingualText vi="Về sổ tay từ vựng" en="Back to notebook" />
            </Link>
          </div>
        </Modal>
      </section>
    </>
  );
}

function NotebookEntryDetails({ entry, backTo, closeState, onSaved }) {
  const label = useBilingualLabel();
  const navigate = useNavigate();
  const options = useVocabularyOptions();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const lang = label('vi', 'en');
  const statusMeta = memoryStatusMeta(entry?.review);
  const nextReview = formatNotebookDate(entry?.review?.nextReviewAt, lang);
  const lastReviewed = formatNotebookDate(entry?.review?.lastReviewedAt, lang);
  const savedAt = formatNotebookDate(entry?.createdAt, lang);

  return (
    <div className="vn-nb-detail">
      {/* 1. Ten tu vung va nut phat am */}
      <div className="vn-nb-detail__hero">
        <div className="vn-nb-detail__title-block">
          <div className="vn-nb-detail__badges">
            <span className="vn-nb-card__source">
              {entry.courseTitle ? (
                entry.courseTitle
              ) : entry.masterVocabularyId != null ? (
                <BilingualText vi="Kho từ vựng hệ thống" en="System dictionary" />
              ) : (
                <BilingualText vi="Từ cá nhân" en="Personal word" />
              )}
            </span>
            <span className={`vn-nb-status-badge ${statusMeta.className}`}>
              <BilingualText vi={statusMeta.vi} en={statusMeta.en} />
            </span>
          </div>
          <h3 lang="vi">{entry.word}</h3>
        </div>
        <SpeakButton
          text={entry.word}
          audioUrl={entry.audioUrl}
          className="vocab-action-btn vocab-action-btn--speak vn-nb-action-speak"
        />
      </div>

      {/* 2. Phien am va nghia */}
      <div className="vn-nb-detail__block">
        {entry.pronunciation && (
          <p className="vn-nb-detail__pronunciation">
            <strong><BilingualText vi="Phiên âm:" en="Pronunciation:" /></strong>{' '}
            <span>{entry.pronunciation}</span>
          </p>
        )}
        <div className="vn-nb-detail__label">
          <BilingualText vi="Nghĩa của từ" en="Meaning" />
        </div>
        <p className="vn-nb-detail__meaning preserve-lines">{entry.meaning}</p>
      </div>

      {/* 3. Cau vi du */}
      {entry.exampleSentence && (
        <div className="vn-nb-detail__block">
          <div className="vn-nb-detail__label">
            <BilingualText vi="Câu ví dụ" en="Example sentence" />
          </div>
          <blockquote lang="vi" className="vn-nb-detail__example preserve-lines">
            {entry.exampleSentence}
          </blockquote>
        </div>
      )}

      {/* 4. Ghi chu ca nhan */}
      <div className="vn-nb-detail__block">
        <div className="vn-nb-detail__label">
          <FileText size={14} aria-hidden="true" />
          <BilingualText vi="Ghi chú cá nhân" en="Personal note" />
        </div>
        {entry.note ? (
          <p className="vn-nb-detail__note preserve-lines">{entry.note}</p>
        ) : (
          <p className="muted m-0" style={{ fontSize: 13 }}>
            <BilingualText vi="Chưa có ghi chú cá nhân." en="No personal note added yet." />
          </p>
        )}
      </div>

      {/* 5, 6, 7. Thong tin SRS, nguon khoa hoc/bai hoc va thoi gian luu */}
      <dl className="vn-nb-detail__meta-grid">
        <div className="vn-nb-detail__meta-card">
          <dt><Clock3 size={14} aria-hidden="true" /> <BilingualText vi="Trạng thái & lịch ôn tập" en="Memory status & next review" /></dt>
          <dd>
            <strong><BilingualText vi={statusMeta.vi} en={statusMeta.en} /></strong>
            {nextReview && (
              <span className="vn-nb-detail__submeta">
                <BilingualText vi="Ôn tiếp theo:" en="Next review:" />{' '}
                <time dateTime={entry.review.nextReviewAt}>{nextReview}</time>
              </span>
            )}
            {lastReviewed && (
              <span className="vn-nb-detail__submeta">
                <BilingualText vi="Ôn gần nhất:" en="Last reviewed:" />{' '}
                <time dateTime={entry.review.lastReviewedAt}>{lastReviewed}</time>
              </span>
            )}
          </dd>
        </div>

        {(entry.courseTitle || entry.lessonTitle) && (
          <div className="vn-nb-detail__meta-card">
            <dt><GraduationCap size={14} aria-hidden="true" /> <BilingualText vi="Nguồn bài học" en="Course & lesson source" /></dt>
            <dd>
              {entry.courseTitle && <strong>{entry.courseTitle}</strong>}
              {entry.lessonTitle && (
                <span className="vn-nb-detail__submeta">
                  <BookOpen size={13} aria-hidden="true" /> {entry.lessonTitle}
                </span>
              )}
            </dd>
          </div>
        )}

        {savedAt && (
          <div className="vn-nb-detail__meta-card">
            <dt><Calendar size={14} aria-hidden="true" /> <BilingualText vi="Thời gian lưu từ" en="Saved on" /></dt>
            <dd>
              <time dateTime={entry.createdAt}>{savedAt}</time>
            </dd>
          </div>
        )}
      </dl>

      {/* 8. Nut chinh sua va xoa */}
      <div className="actions vn-nb-detail__actions">
        <button type="button" className="secondary" onClick={() => setEditing(true)}>
          <Pencil size={15} aria-hidden="true" />
          <BilingualText vi="Chỉnh sửa" en="Edit" />
        </button>
        <button type="button" className="danger secondary" onClick={() => setDeleting(true)}>
          <Trash2 size={15} aria-hidden="true" />
          <BilingualText vi="Xóa khỏi sổ tay" en="Remove from notebook" />
        </button>
      </div>

      {editing && (
        <VocabularyForm
          entry={entry}
          lessons={options.data?.lessons || []}
          lessonOptions={options}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onSaved();
          }}
        />
      )}

      {deleting && (
        <VocabularyDeleteModal
          entry={entry}
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            const msg = label('Đã xóa từ vựng khỏi sổ tay.', 'Removed word from notebook.');
            toast.success(msg);
            navigate(backTo, {
              replace: true,
              state: { ...closeState, vocabularyMessage: msg },
            });
          }}
        />
      )}
    </div>
  );
}
