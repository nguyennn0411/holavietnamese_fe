import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Route, X } from 'lucide-react';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { inCourseOrder } from '../utils/courseOrder';

/**
 * Lets the learner pick which recommended courses go into the path (all ticked by default).
 * Courses keep the recommended order; `onConfirm` receives the ticked courses in that order.
 * Uses the shared confirm-dialog look (ConfirmDialog.jsx).
 */
export function ApplyPathDialog({
  courses,
  courseIdOf,
  titleOf,
  initialSelectedIds,
  appliedIds = [],
  saving = false,
  onConfirm,
  onClose,
}) {
  const language = useTextLanguage();
  const panelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [confirming, setConfirming] = useState(false);
  const orderedCourses = useMemo(() => inCourseOrder(courses || []), [courses]);
  const [selected, setSelected] = useState(() => {
    const allIds = orderedCourses.map(courseIdOf);
    if (Array.isArray(initialSelectedIds) && initialSelectedIds.length > 0) {
      const matching = initialSelectedIds.filter((id) => allIds.includes(id));
      if (matching.length > 0) return new Set(matching);
    }
    return new Set(allIds);
  });

  useEffect(() => {
    if (confirming) return undefined;
    const previous = document.activeElement;
    const panel = panelRef.current;
    panel?.querySelector('[data-confirm]')?.focus();
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab' || !panel) return;
      const controls = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled)')];
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previous?.focus?.(); };
  }, [confirming, onClose]);

  const chosen = orderedCourses.filter((course) => selected.has(courseIdOf(course)));
  const allSelected = chosen.length === orderedCourses.length;
  // Same courses as the path already applied: applying again would change nothing.
  const applied = new Set(appliedIds);
  const alreadyApplied = applied.size > 0 && chosen.length === applied.size
    && chosen.every((course) => applied.has(courseIdOf(course)));

  const toggle = (id) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(orderedCourses.map(courseIdOf)));

  const reviewSelection = async () => {
    if (!chosen.length || alreadyApplied || saving || confirming) return;
    setConfirming(true);
    try {
      await onConfirm(chosen);
    } finally {
      setConfirming(false);
    }
  };

  if (confirming || typeof document === 'undefined') return null;
  return createPortal(
    <div className="confirm-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={panelRef} className="confirm-dialog apply-path-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId}>
        <button className="confirm-dialog__close hola-close-btn" type="button" aria-label={bilingualLabel('Đóng', 'Close')} onClick={onClose}>
          <X size={16} strokeWidth={2.2} />
        </button>
        <span className="confirm-dialog__icon confirm-dialog__icon--warning" aria-hidden="true"><Route size={22} /></span>
        <div className="confirm-dialog__copy">
          <h2 id={titleId}><BilingualText vi="Chọn khóa học cho lộ trình" en="Choose courses for your path" /></h2>
          <p id={descriptionId}>
            <BilingualText
              vi="Bỏ chọn các khóa bạn chưa muốn học. Bạn sẽ học lần lượt theo thứ tự bên dưới: khóa sau mở khi hoàn thành khóa trước. Tiến độ hiện tại vẫn được giữ nguyên."
              en="Untick the courses you don't want yet. You learn them one by one in the order below: each course opens once the previous one is completed. Your existing progress is kept."
            />
          </p>
          <div className="confirm-dialog__details">
            <div className="apply-path-dialog__toolbar">
              <span>
                <BilingualText
                  vi={`Đã chọn ${chosen.length}/${orderedCourses.length} khóa học`}
                  en={`${chosen.length} of ${orderedCourses.length} courses selected`}
                />
              </span>
              <button type="button" className="secondary apply-path-dialog__toggle-all" onClick={toggleAll}>
                {allSelected
                  ? <BilingualText vi="Bỏ chọn tất cả" en="Clear all" />
                  : <BilingualText vi="Chọn tất cả" en="Select all" />}
              </button>
            </div>
            <ol className="learning-path-confirm-list apply-path-dialog__list">
              {orderedCourses.map((course) => {
                const id = courseIdOf(course);
                const isOn = selected.has(id);
                const order = isOn ? chosen.indexOf(course) + 1 : null;
                return (
                  <li key={id} className={isOn ? 'is-selected' : 'is-off'}>
                    <label>
                      <span className="apply-path-dialog__order" aria-hidden="true">{order ?? '–'}</span>
                      <div>
                        <small>
                          {course.levelMin === course.levelMax || !course.levelMin ? course.level : `${course.levelMin}–${course.levelMax}`}
                        </small>
                        <strong>{titleOf(course, language)}</strong>
                      </div>
                      <input type="checkbox" checked={isOn} onChange={() => toggle(id)} />
                      <span className="apply-path-dialog__check" aria-hidden="true">
                        {isOn ? <Check size={14} strokeWidth={3} /> : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
        <div className="confirm-dialog__actions">
          <button className="confirm-dialog__cancel secondary" type="button" onClick={onClose}>
            <BilingualText vi="Hủy" en="Cancel" />
          </button>
          <button
            data-confirm
            className="confirm-dialog__confirm is-warning"
            type="button"
            disabled={!chosen.length || saving || alreadyApplied}
            title={alreadyApplied ? bilingualLabel('Bạn đang học đúng lộ trình này. Thay đổi lựa chọn để áp dụng lộ trình khác.', 'You are already on this path. Change the selection to apply a different one.') : undefined}
            onClick={reviewSelection}
          >
            {alreadyApplied ? (
              <BilingualText vi="Đã áp dụng lộ trình này" en="Path already applied" />
            ) : (
              <BilingualText
                vi={allSelected ? 'Áp dụng toàn bộ lộ trình' : `Áp dụng ${chosen.length} khóa học`}
                en={allSelected ? 'Apply full path' : `Apply ${chosen.length} ${chosen.length === 1 ? 'course' : 'courses'}`}
              />
            )}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
