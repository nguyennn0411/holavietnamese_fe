import { useRef, useState } from 'react';
import { BookOpen, Info } from 'lucide-react';
import { BilingualText, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { vocabularyService } from '@/features/vocabulary/api/vocabularyService';
import { Modal } from '@/shared/components/common/Modal';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';

export function VocabularyForm({ entry, initialValues, lessonId = null, lessons = [], lessonOptions, onSaved, onClose }) {
  useTextLanguage();
  const label = useBilingualLabel();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const values = entry || initialValues || {};
  const isSystemWord = entry?.masterVocabularyId != null;

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const form = new FormData(event.currentTarget);
    const selectedLesson = form.get('lessonId');
    const data = {
      lessonId: lessonId ?? (selectedLesson ? Number(selectedLesson) : null),
      ...(isSystemWord ? { masterVocabularyId: entry.masterVocabularyId } : {}),
      ...Object.fromEntries(['word', 'meaning', 'pronunciation', 'exampleSentence', 'note'].map(key => [key, form.get(key)])),
    };
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      const saved = entry ? await vocabularyService.update(entry.id, data) : await vocabularyService.add(data);
      onSaved(saved);
    } catch (e) {
      setError(e?.message || label('Không thể lưu từ vựng.', 'Could not save vocabulary word.'));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <Modal
      title={entry ? label('Chỉnh sửa từ vựng', 'Edit vocabulary word') : label('Thêm từ vựng mới', 'Add vocabulary word')}
      className="vn-nb-modal vn-nb-modal--form"
      onClose={onClose}
      busy={pending}
    >
      <form className="vn-nb-form" onSubmit={submit}>
        {isSystemWord && (
          <div className="vn-nb-system-notice" role="status">
            <Info size={16} aria-hidden="true" />
            <span>
              <BilingualText
                vi="Từ này được lưu từ Kho từ vựng hệ thống. Từ gốc và nghĩa được cố định để bảo toàn từ điển chuẩn; bạn có thể cập nhật phát âm, ví dụ và ghi chú cá nhân."
                en="Saved from the System Dictionary. Standard word and meaning stay locked so personal edits never alter the shared catalog; you can update pronunciation, example, and personal note."
              />
            </span>
          </div>
        )}

        <fieldset className="vn-nb-form-group" disabled={pending}>
          <legend className="vn-nb-form-legend">
            <BookOpen size={15} aria-hidden="true" />
            <BilingualText vi="Thông tin từ vựng" en="Vocabulary information" />
          </legend>

          <div className="vn-nb-form-row-2">
            <label>
              <span>
                <BilingualText vi="Từ tiếng Việt" en="Vietnamese word" /> <span className="vn-nb-required">*</span>
              </span>
              <input
                name="word"
                defaultValue={values.word || ''}
                required
                maxLength={200}
                autoFocus={!isSystemWord}
                lang="vi"
                readOnly={isSystemWord}
                className={isSystemWord ? 'is-readonly' : ''}
              />
            </label>

            <label>
              <span><BilingualText vi="Phiên âm" en="Pronunciation" /></span>
              <input
                name="pronunciation"
                defaultValue={values.pronunciation || ''}
                maxLength={200}
                placeholder={label('Ví dụ: /sin tɕaːw/', 'e.g. /sin tɕaːw/')}
              />
            </label>
          </div>

          <label>
            <span>
              <BilingualText vi="Nghĩa" en="Meaning" /> <span className="vn-nb-required">*</span>
            </span>
            <textarea
              name="meaning"
              defaultValue={values.meaning || ''}
              required
              maxLength={1000}
              rows={3}
              readOnly={isSystemWord}
              className={isSystemWord ? 'is-readonly' : ''}
            />
          </label>

          <label>
            <span><BilingualText vi="Câu ví dụ" en="Example sentence" /></span>
            <textarea
              name="exampleSentence"
              defaultValue={values.exampleSentence || ''}
              maxLength={2000}
              rows={3}
              lang="vi"
              placeholder={label('Nhập câu ví dụ ngắn bằng tiếng Việt…', 'Enter a short example sentence in Vietnamese…')}
            />
          </label>
        </fieldset>

        <fieldset className="vn-nb-form-group" disabled={pending}>
          <legend className="vn-nb-form-legend">
            <BilingualText vi="Thông tin cá nhân" en="Personal information" />
          </legend>

          <label>
            <span><BilingualText vi="Ghi chú cá nhân" en="Personal note" /></span>
            <textarea
              name="note"
              defaultValue={values.note || ''}
              maxLength={2000}
              rows={3}
              autoFocus={isSystemWord}
              placeholder={label('Mẹo ghi nhớ, ngữ cảnh giao tiếp…', 'Memory tip, context of use…')}
            />
          </label>

          {lessonId == null && (
            <label>
              <span><BilingualText vi="Bài học liên quan (không bắt buộc)" en="Related lesson (optional)" /></span>
              <HolaNativeSelect name="lessonId" defaultValue={entry?.lessonId || ''} disabled={pending}>
                <option value="">{label('Từ vựng cá nhân (không gắn bài học)', 'Personal word (no linked lesson)')}</option>
                {entry?.lessonId && !lessons.some(l => String(l.id) === String(entry.lessonId)) && (
                  <option value={entry.lessonId}>{entry.lessonTitle}</option>
                )}
                {lessons.map(l => (
                  <option key={l.id} value={l.id}>{l.title}</option>
                ))}
              </HolaNativeSelect>
            </label>
          )}

          {lessonId == null && lessonOptions?.loading && (
            <p className="muted m-0" role="status">
              <BilingualText vi="Đang tải danh sách bài học…" en="Loading lessons…" />
            </p>
          )}
          {lessonId == null && lessonOptions?.error && (
            <div className="vn-nb-inline-error" role="alert">
              <span><BilingualText vi="Không thể tải danh sách bài học." en="Could not load lesson list." /></span>
              <button type="button" className="secondary" disabled={pending} onClick={lessonOptions.reload}>
                <BilingualText vi="Thử lại" en="Try again" />
              </button>
            </div>
          )}
        </fieldset>

        {error && (
          <p className="vn-nb-form-error" role="alert">
            <BilingualText>{error}</BilingualText>
          </p>
        )}

        <div className="actions vn-nb-form-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={pending}>
            <BilingualText vi="Hủy" en="Cancel" />
          </button>
          <button type="submit" disabled={pending}>
            <BilingualText vi={pending ? 'Đang lưu…' : 'Lưu từ vựng'} en={pending ? 'Saving…' : 'Save vocabulary'} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
