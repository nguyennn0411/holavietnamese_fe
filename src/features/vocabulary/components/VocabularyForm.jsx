/**
 * Form thêm/sửa từ trong sổ tay.
 */
import { useEffect, useRef, useState } from 'react';
import { BookOpen, Info, Lock } from 'lucide-react';
import { BilingualText, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { vocabularyService } from '@/features/vocabulary/api/vocabularyService';
import { Modal } from '@/shared/components/common/Modal';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';

export function VocabularyForm({ entry, initialValues, lessonId = null, lessons = [], lessonOptions, onSaved, onClose }) {
  useTextLanguage();
  const label = useBilingualLabel();
  const submitting = useRef(false);
  const isEditing = Boolean(entry?.id);
  const isSystemWord = entry?.masterVocabularyId != null;

  const [word, setWord] = useState('');
  const [pronunciation, setPronunciation] = useState('');
  const [meaning, setMeaning] = useState('');
  const [exampleSentence, setExampleSentence] = useState('');
  const [note, setNote] = useState('');
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  // Reset form values strictly from entry or initialValues so Add never inherits old Edit values.
  useEffect(() => {
    const source = entry || initialValues || {};
    setWord(source.word || '');
    setPronunciation(source.pronunciation || '');
    setMeaning(source.meaning || '');
    setExampleSentence(source.exampleSentence || '');
    setNote(source.note || '');
    setSelectedLessonId(source.lessonId != null ? String(source.lessonId) : '');
    setFieldErrors({});
    setError('');
  }, [entry, initialValues]);

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;

    const nextFieldErrors = {};
    if (!word.trim()) {
      nextFieldErrors.word = label('Vui lòng nhập từ tiếng Việt.', 'Please enter a Vietnamese word.');
    }
    if (!meaning.trim()) {
      nextFieldErrors.meaning = label('Vui lòng nhập nghĩa của từ.', 'Please enter the meaning of the word.');
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError('');
      return;
    }

    const data = {
      lessonId: lessonId ?? (selectedLessonId ? Number(selectedLessonId) : null),
      ...(isSystemWord ? { masterVocabularyId: entry.masterVocabularyId } : {}),
      word: word.trim(),
      meaning: meaning.trim(),
      pronunciation: pronunciation.trim(),
      exampleSentence: exampleSentence.trim(),
      note: note.trim(),
    };

    submitting.current = true;
    setPending(true);
    setError('');
    setFieldErrors({});
    try {
      const saved = isEditing
        ? await vocabularyService.update(entry.id, data)
        : await vocabularyService.add(data);
      onSaved?.(saved);
    } catch (e) {
      setError(e?.message || label('Không thể lưu từ vựng.', 'Could not save vocabulary word.'));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <Modal
      title={isEditing ? label('Chỉnh sửa từ vựng', 'Edit vocabulary word') : label('Thêm từ vựng mới', 'Add vocabulary word')}
      className="notebook-form-modal"
      onClose={onClose}
      busy={pending}
    >
      <form className="notebook-form-root" onSubmit={submit} noValidate>
        <div className="notebook-modal-body notebook-form-body">
          {isSystemWord && (
            <div className="notebook-system-notice" role="status">
              <Info size={16} aria-hidden="true" />
              <span>
                <BilingualText
                  vi="Từ này được lưu từ Kho từ vựng hệ thống. Từ tiếng Việt và nghĩa gốc được giữ nguyên để bảo toàn từ điển chuẩn; bạn có thể chỉnh sửa phát âm, câu ví dụ và ghi chú cá nhân."
                  en="Saved from the System Dictionary. Standard word and meaning remain locked to preserve the shared dictionary; you can edit pronunciation, example sentence, and personal note."
                />
              </span>
            </div>
          )}

          <fieldset className="notebook-form-group" disabled={pending}>
            <legend className="notebook-form-legend">
              <BookOpen size={15} aria-hidden="true" />
              <BilingualText vi="Thông tin từ vựng" en="Vocabulary information" />
            </legend>

            <div className="notebook-form-row-2">
              <label>
                <span className="notebook-form-label-row">
                  <span>
                    <BilingualText vi="Từ tiếng Việt" en="Vietnamese word" /> <span className="notebook-required">*</span>
                  </span>
                  {isSystemWord && (
                    <span className="notebook-readonly-hint">
                      <Lock size={11} aria-hidden="true" />
                      <BilingualText vi="Cố định" en="Locked" />
                    </span>
                  )}
                </span>
                <input
                  name="word"
                  value={word}
                  onChange={e => {
                    setWord(e.target.value);
                    if (fieldErrors.word) setFieldErrors(prev => ({ ...prev, word: '' }));
                  }}
                  required
                  maxLength={200}
                  autoFocus={!isSystemWord}
                  lang="vi"
                  readOnly={isSystemWord}
                  aria-invalid={Boolean(fieldErrors.word)}
                  placeholder={label('Ví dụ: phở bò', 'e.g. phở bò')}
                  className={isSystemWord ? 'is-readonly' : ''}
                />
                {fieldErrors.word && (
                  <small className="notebook-field-error" role="alert">{fieldErrors.word}</small>
                )}
              </label>

              <label>
                <span><BilingualText vi="Phiên âm" en="Pronunciation" /></span>
                <input
                  name="pronunciation"
                  value={pronunciation}
                  onChange={e => setPronunciation(e.target.value)}
                  maxLength={200}
                  placeholder={label('Ví dụ: /fəː˧˩˧ ɓɔː˨˩/', 'e.g. /fəː˧˩˧ ɓɔː˨˩/')}
                />
              </label>
            </div>

            <label>
              <span className="notebook-form-label-row">
                <span>
                  <BilingualText vi="Nghĩa của từ" en="Meaning" /> <span className="notebook-required">*</span>
                </span>
                {isSystemWord && (
                  <span className="notebook-readonly-hint">
                    <Lock size={11} aria-hidden="true" />
                    <BilingualText vi="Cố định theo kho hệ thống" en="Locked from system catalog" />
                  </span>
                )}
              </span>
              <textarea
                name="meaning"
                value={meaning}
                onChange={e => {
                  setMeaning(e.target.value);
                  if (fieldErrors.meaning) setFieldErrors(prev => ({ ...prev, meaning: '' }));
                }}
                required
                maxLength={1000}
                rows={3}
                readOnly={isSystemWord}
                aria-invalid={Boolean(fieldErrors.meaning)}
                placeholder={label('Nhập nghĩa tiếng Anh hoặc tiếng Việt…', 'Enter meaning in English or Vietnamese…')}
                className={isSystemWord ? 'is-readonly' : ''}
              />
              {fieldErrors.meaning && (
                <small className="notebook-field-error" role="alert">{fieldErrors.meaning}</small>
              )}
            </label>

            <label>
              <span><BilingualText vi="Câu ví dụ" en="Example sentence" /></span>
              <textarea
                name="exampleSentence"
                value={exampleSentence}
                onChange={e => setExampleSentence(e.target.value)}
                maxLength={2000}
                rows={3}
                lang="vi"
                placeholder={label('Nhập câu ví dụ ngắn bằng tiếng Việt…', 'Enter a short example sentence in Vietnamese…')}
              />
            </label>
          </fieldset>

          <fieldset className="notebook-form-group" disabled={pending}>
            <legend className="notebook-form-legend">
              <BilingualText vi="Thông tin cá nhân" en="Personal information" />
            </legend>

            <label>
              <span><BilingualText vi="Ghi chú cá nhân" en="Personal note" /></span>
              <textarea
                name="note"
                value={note}
                onChange={e => setNote(e.target.value)}
                maxLength={2000}
                rows={3}
                autoFocus={isSystemWord}
                placeholder={label('Mẹo ghi nhớ, ngữ cảnh giao tiếp…', 'Memory tip, context of use…')}
              />
            </label>

            {lessonId == null && (
              <label>
                <span><BilingualText vi="Bài học liên quan (không bắt buộc)" en="Related lesson (optional)" /></span>
                <HolaNativeSelect
                  name="lessonId"
                  minWidth="0"
                  value={selectedLessonId}
                  onChange={e => setSelectedLessonId(e.target.value)}
                  disabled={pending}
                >
                  <option value="">{label('Từ vựng cá nhân (không gắn bài học)', 'Personal word (no linked lesson)')}</option>
                  {selectedLessonId && !lessons.some(l => String(l.id) === String(selectedLessonId)) && (
                    <option value={selectedLessonId}>{entry?.lessonTitle || `#${selectedLessonId}`}</option>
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
              <div className="notebook-modal-inline-error" role="alert">
                <span><BilingualText vi="Không thể tải danh sách bài học." en="Could not load lesson list." /></span>
                <button type="button" className="secondary vocab-action-btn" disabled={pending} onClick={lessonOptions.reload}>
                  <BilingualText vi="Thử lại" en="Try again" />
                </button>
              </div>
            )}
          </fieldset>

          {error && (
            <p className="notebook-modal-error" role="alert">
              <BilingualText>{error}</BilingualText>
            </p>
          )}
        </div>

        <div className="actions notebook-modal-footer notebook-form-actions">
          <button type="button" className="secondary vocab-action-btn" onClick={onClose} disabled={pending}>
            <BilingualText vi="Hủy" en="Cancel" />
          </button>
          <button type="submit" className="vocab-action-btn" disabled={pending}>
            <BilingualText vi={pending ? 'Đang lưu…' : 'Lưu từ vựng'} en={pending ? 'Saving…' : 'Save vocabulary'} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
