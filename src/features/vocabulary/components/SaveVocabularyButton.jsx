/**
 * Nút lưu từ vào sổ tay (hiện trạng thái đã lưu).
 */
import { BilingualText, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/context/AuthContext';
import { ROUTES } from '@/constants/routes';
import { Notice } from '@/shared/components/common/Ui';
import { vocabularyService } from '@/features/vocabulary/api/vocabularyService';
import { Bookmark, BookmarkCheck } from 'lucide-react';

export function SaveVocabularyButton({
  entry,
  lessonId = null,
  compact = false,
  showLabel = false,
  initialSavedEntry = null,
  checking = false,
  checkError,
  onSaved,
  onDeleted,
  onError,
}) {
  useTextLanguage();
  const label = useBilingualLabel();
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const submitting = useRef(false);
  const entryIdentity = entry?.masterVocabularyId ?? entry?.id ?? `${entry?.wordVi || entry?.word || ''}|${entry?.meaningEn || entry?.meaning || ''}`;
  const activeIdentityRef = useRef(entryIdentity);
  activeIdentityRef.current = entryIdentity;
  const [pending, setPending] = useState(false);
  const [savedEntry, setSavedEntry] = useState(initialSavedEntry);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const isLabeledCompact = compact && showLabel;
  const displayWord = entry?.word || entry?.wordVi || '';

  useEffect(() => {
    if (!checking) setSavedEntry(initialSavedEntry);
  }, [initialSavedEntry, checking, entryIdentity]);

  useEffect(() => {
    setMessage('');
    setError('');
  }, [entryIdentity]);

  async function save(event) {
    event?.preventDefault();
    event?.stopPropagation();
    if (submitting.current) return;
    if (!isAuthenticated) {
      navigate(ROUTES.LOGIN, { state: { from: location.pathname + location.search } });
      return;
    }
    const requestIdentity = entryIdentity;
    submitting.current = true;
    setPending(true);
    setError('');
    setMessage('');
    try {
      if (savedEntry) {
        const removed = savedEntry;
        try {
          await vocabularyService.delete(removed.id);
        } catch (deleteError) {
          // Dong bo trang thai neu muc tu da bi xoa truoc do.
          if (deleteError?.status !== 404) throw deleteError;
        }
        if (activeIdentityRef.current === requestIdentity) {
          setSavedEntry(null);
        }
        const text = label(`Đã xóa “${removed.word}” khỏi sổ tay.`, `Removed “${removed.word}” from your notebook.`);
        if (compact) toast.success(text);
        else if (activeIdentityRef.current === requestIdentity) setMessage(text);
        onDeleted?.(removed);
      } else {
        let saved;
        try {
          saved = await vocabularyService.saveWord(entry, lessonId);
        } catch (saveError) {
          // Neu bi trung theo masterVocabularyId, nap lai ban ghi da luu de tranh lech trang thai.
          const masterId = entry?.masterVocabularyId ?? entry?.id;
          if (saveError?.status === 409 && masterId != null) {
            const existing = await vocabularyService.findByMaster(masterId).catch(() => null);
            if (existing) {
              if (activeIdentityRef.current === requestIdentity) {
                setSavedEntry(existing);
              }
              const info = label(`“${existing.word}” đã có trong sổ tay.`, `“${existing.word}” is already in your notebook.`);
              if (compact) toast.info(info);
              else if (activeIdentityRef.current === requestIdentity) setMessage(info);
              onSaved?.(existing);
              return;
            }
          }
          throw saveError;
        }
        if (!saved?.id) {
          throw new Error(label('Máy chủ chưa xác nhận từ vựng đã được lưu. Vui lòng thử lại.', 'Server did not confirm saving. Please try again.'));
        }
        if (activeIdentityRef.current === requestIdentity) {
          setSavedEntry(saved);
        }
        const text = label(`Đã lưu “${saved.word}” vào sổ tay.`, `Saved “${saved.word}” to your notebook.`);
        if (compact) toast.success(text);
        else if (activeIdentityRef.current === requestIdentity) setMessage(text);
        onSaved?.(saved);
      }
    } catch (failure) {
      const failureMessage = failure?.message || label('Không thể cập nhật sổ tay.', 'Unable to update notebook.');
      if (compact) toast.error(failureMessage);
      else if (activeIdentityRef.current === requestIdentity) setError(failureMessage);
      onError?.(failure);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const buttonText = isLabeledCompact
    ? (pending
      ? (savedEntry ? label('Đang xóa…', 'Removing…') : label('Đang lưu…', 'Saving…'))
      : (savedEntry ? label('Đã lưu', 'Saved') : label('Lưu từ', 'Save word')))
    : (pending
      ? (savedEntry ? label('Đang xóa…', 'Removing…') : label('Đang lưu…', 'Saving…'))
      : (savedEntry ? label('Đã lưu vào sổ tay', 'Saved to notebook') : label('Lưu vào sổ tay', 'Save to notebook')));

  const tooltip = savedEntry
    ? label('Đã lưu – Nhấn để bỏ lưu', 'Saved – Click to remove')
    : label('Lưu từ', 'Save word');

  const ariaLabel = compact
    ? (pending
      ? (savedEntry ? label('Đang xóa…', 'Removing…') : label('Đang lưu…', 'Saving…'))
      : savedEntry
        ? label(`Đã lưu “${displayWord}” – Nhấn để bỏ lưu`, `Saved “${displayWord}” – Click to remove`)
        : label(`Lưu từ “${displayWord}”`, `Save word “${displayWord}”`))
    : undefined;

  const wrapperClass = compact
    ? (isLabeledCompact ? 'vocabulary-card-save vocabulary-card-save--labeled' : 'vocabulary-card-save')
    : 'actions vocabulary-detail-save';

  const buttonClass = compact
    ? `${isLabeledCompact ? 'vocabulary-save-pill' : 'vocabulary-save-icon'} vocab-action-btn${savedEntry ? ' is-saved' : ''}`
    : undefined;

  const iconSize = isLabeledCompact ? 15 : 18;

  return (
    <>
      <div className={wrapperClass}>
        <button
          type="button"
          className={buttonClass}
          aria-label={ariaLabel}
          aria-pressed={!!savedEntry}
          aria-busy={pending}
          title={tooltip}
          disabled={loading || pending || checking || Boolean(checkError)}
          onClick={save}
        >
          {savedEntry ? <BookmarkCheck size={iconSize} aria-hidden="true" /> : <Bookmark size={iconSize} aria-hidden="true" />}
          {compact && !showLabel ? (
            <span className="sr-only">{buttonText}</span>
          ) : isLabeledCompact ? (
            <span>{buttonText}</span>
          ) : (
            <span><BilingualText>{pending ? (savedEntry ? 'Đang xóa…' : 'Đang lưu…') : savedEntry ? 'Đã lưu vào sổ tay' : 'Lưu vào sổ tay'}</BilingualText></span>
          )}
        </button>
      </div>
      {!compact && message && (
        <Notice kind="success">
          <BilingualText>{message}</BilingualText>{' '}
          {savedEntry && <Link to={ROUTES.VOCABULARY_NOTEBOOK}><BilingualText>{"Mở sổ tay"}</BilingualText></Link>}
        </Notice>
      )}
      {!compact && error && <Notice kind="error"><BilingualText>{error}</BilingualText></Notice>}
    </>
  );
}
