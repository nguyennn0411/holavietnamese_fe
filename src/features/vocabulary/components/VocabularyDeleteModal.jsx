/**
 * Hộp thoại xác nhận xóa từ khỏi sổ tay.
 */
import { useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { vocabularyService } from '@/features/vocabulary/api/vocabularyService';
import { Modal } from '@/shared/components/common/Modal';

export function VocabularyDeleteModal({ entry, onClose, onDeleted }) {
  const label = useBilingualLabel();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);

  async function remove() {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      await vocabularyService.delete(entry.id);
      onDeleted?.(entry.id);
    } catch (e) {
      setError(e?.message || label('Không thể xóa từ vựng.', 'Could not remove word.'));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <Modal
      title={label('Xóa từ khỏi sổ tay?', 'Remove word from notebook?')}
      className="notebook-delete-modal"
      busy={pending}
      onClose={onClose}
    >
      <div className="notebook-modal-body notebook-delete-body">
        <p className="notebook-delete-lead">
          <BilingualText
            vi="Bạn có chắc chắn muốn xóa từ vựng sau khỏi sổ tay cá nhân?"
            en="Are you sure you want to remove this word from your personal notebook?"
          />
        </p>

        <div className="notebook-delete-word-box">
          <strong lang="vi">{entry.word}</strong>
          {entry.meaning && <span>{entry.meaning}</span>}
        </div>

        <div className="notebook-delete-warning" role="note">
          <AlertTriangle size={17} aria-hidden="true" />
          <div>
            <p>
              <BilingualText
                vi="Thao tác này chỉ xóa mục từ trong sổ tay cá nhân của bạn, không xóa từ khỏi Kho từ vựng hệ thống."
                en="This only removes the entry from your personal notebook and does not delete the word from the System Dictionary."
              />
            </p>
            <p>
              <BilingualText
                vi="Lịch sử và tiến độ ôn tập SRS của từ này trong sổ tay cũng sẽ bị xóa vĩnh viễn."
                en="SRS review state and review history for this notebook entry will also be permanently deleted."
              />
            </p>
          </div>
        </div>

        {error && (
          <p className="notebook-modal-error" role="alert">
            <BilingualText>{error}</BilingualText>
          </p>
        )}
      </div>

      <div className="actions notebook-modal-footer notebook-form-actions">
        <button type="button" className="secondary vocab-action-btn" disabled={pending} onClick={onClose}>
          <BilingualText vi="Hủy" en="Cancel" />
        </button>
        <button type="button" className="danger vocab-action-btn" disabled={pending} onClick={remove}>
          <BilingualText vi={pending ? 'Đang xóa…' : 'Xác nhận xóa'} en={pending ? 'Deleting…' : 'Confirm delete'} />
        </button>
      </div>
    </Modal>
  );
}
