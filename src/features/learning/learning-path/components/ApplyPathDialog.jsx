/**
 * Hộp thoại chọn khóa học để áp dụng vào lộ trình.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Lock, Route, X } from 'lucide-react';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { inCourseOrder } from '../utils/courseOrder';
import { notifyPathCourseLocked, notifyRequiredCourse, notifyRequiredCoursesKept } from '../utils/requiredCourseNotice';
import { CourseTypeBadge, isRequiredCourse } from '@/shared/components/common/CourseTypeBadge';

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
  inProgressIds = [],
  completedIds = [],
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
  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const inProgressSet = useMemo(() => new Set(inProgressIds), [inProgressIds]);
  const requiredIds = useMemo(
    () => new Set(orderedCourses.filter(isRequiredCourse).map(courseIdOf)),
    [orderedCourses, courseIdOf],
  );
  // Completed, in-progress and required courses always stay in the path.
  const lockedIds = useMemo(() => {
    const allIds = new Set(orderedCourses.map(courseIdOf));
    return new Set([...completedIds, ...inProgressIds, ...requiredIds].filter((id) => allIds.has(id)));
  }, [orderedCourses, courseIdOf, completedIds, inProgressIds, requiredIds]);
  const [selected, setSelected] = useState(() => {
    const allIds = orderedCourses.map(courseIdOf);
    if (Array.isArray(initialSelectedIds) && initialSelectedIds.length > 0) {
      const matching = initialSelectedIds.filter((id) => allIds.includes(id));
      if (matching.length > 0) return new Set([...matching, ...lockedIds]);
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

  const hasInProgress = inProgressSet.size > 0;
  const inProgressCourse = orderedCourses.find((course) => inProgressSet.has(courseIdOf(course)));
  const chosen = orderedCourses.filter((course) => selected.has(courseIdOf(course)));
  const allSelected = chosen.length === orderedCourses.length;
  // Same courses as the path already applied: applying again would change nothing.
  const applied = new Set(appliedIds);
  const alreadyApplied = applied.size > 0 && chosen.length === applied.size
    && chosen.every((course) => applied.has(courseIdOf(course)));

  const toggle = (id) => {
    if (hasInProgress || lockedIds.has(id)) return;
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (hasInProgress) return;
    if (allSelected && requiredIds.size > 0) notifyRequiredCoursesKept();
    setSelected(allSelected ? new Set(lockedIds) : new Set(orderedCourses.map(courseIdOf)));
  };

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
            {hasInProgress && (
              <div className="apply-path-dialog__lock-banner" role="status">
                <Lock size={15} />
                <span>
                  <BilingualText
                    vi={`Hãy hoàn thành khóa học đang học dở${inProgressCourse ? ` (${titleOf(inProgressCourse, 'vi')})` : ''} trước khi thay đổi lộ trình.`}
                    en={`Complete your in-progress course${inProgressCourse ? ` (${titleOf(inProgressCourse, 'en')})` : ''} before changing your path.`}
                  />
                </span>
              </div>
            )}
            <div className="apply-path-dialog__toolbar">
              <span>
                <BilingualText
                  vi={`Đã chọn ${chosen.length}/${orderedCourses.length} khóa học`}
                  en={`${chosen.length} of ${orderedCourses.length} courses selected`}
                />
              </span>
              {!hasInProgress && (
                <button type="button" className="secondary apply-path-dialog__toggle-all" onClick={toggleAll}>
                  {allSelected
                    ? <BilingualText vi="Bỏ chọn tất cả" en="Clear all" />
                    : <BilingualText vi="Chọn tất cả" en="Select all" />}
                </button>
              )}
            </div>
            <ol className="learning-path-confirm-list apply-path-dialog__list">
              {orderedCourses.map((course) => {
                const id = courseIdOf(course);
                const isCompleted = completedSet.has(id);
                const isInProgress = !isCompleted && inProgressSet.has(id);
                const isRequired = requiredIds.has(id);
                const isLocked = hasInProgress || isCompleted || isInProgress || isRequired;
                const isOn = isCompleted || isInProgress || isRequired || selected.has(id);
                const order = isOn ? chosen.indexOf(course) + 1 : null;
                const lockHint = isCompleted
                  ? bilingualLabel('Khóa học đã hoàn thành luôn được giữ trong lộ trình.', 'Completed courses stay in your path.')
                  : isInProgress
                    ? bilingualLabel('Hãy hoàn thành khóa học đang học dở trước khi bỏ khỏi lộ trình.', 'Complete this in-progress course before removing it from your path.')
                    : isRequired
                      ? bilingualLabel('Khóa bắt buộc của cấp độ, luôn có trong lộ trình.', 'Required course of this level; it always stays in your path.')
                      : hasInProgress
                        ? bilingualLabel('Hãy hoàn thành khóa học đang học dở trước khi thay đổi lộ trình.', 'Complete your in-progress course before changing your path.')
                        : undefined;
                // Locked courses stay clickable so the learner is told why they cannot change them.
                const handleToggle = () => {
                  if (!isLocked) toggle(id);
                  else if (isRequired && !isCompleted && !isInProgress) notifyRequiredCourse(course);
                  else notifyPathCourseLocked(lockHint);
                };
                return (
                  <li
                    key={id}
                    className={`${isOn ? 'is-selected' : 'is-off'}${isLocked ? ' is-locked' : ''}${isCompleted ? ' is-completed' : ''}${isInProgress ? ' is-in-progress' : ''}`}
                    title={lockHint}
                  >
                    <label>
                      <span className="apply-path-dialog__order" aria-hidden="true">{order ?? '–'}</span>
                      <div>
                        <div className="apply-path-dialog__meta">
                          <small>
                            {course.levelMin === course.levelMax || !course.levelMin ? course.level : `${course.levelMin}–${course.levelMax}`}
                          </small>
                          <CourseTypeBadge course={course} />
                          {isCompleted && (
                            <span className="apply-path-dialog__status is-completed">
                              <BilingualText vi="Đã hoàn thành" en="Completed" />
                            </span>
                          )}
                          {isInProgress && (
                            <span className="apply-path-dialog__status is-in-progress">
                              <BilingualText vi="Đang học" en="In progress" />
                            </span>
                          )}
                        </div>
                        <strong>{titleOf(course, language)}</strong>
                      </div>
                      <input type="checkbox" checked={isOn} aria-disabled={isLocked} onChange={handleToggle} />
                      <span className="apply-path-dialog__check" aria-hidden="true">
                        {isLocked ? <Lock size={13} strokeWidth={2.5} /> : isOn ? <Check size={14} strokeWidth={3} /> : null}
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
            disabled={!chosen.length || saving || alreadyApplied || hasInProgress}
            title={hasInProgress
              ? bilingualLabel('Hãy hoàn thành khóa học đang học dở trước khi thay đổi lộ trình.', 'Complete your in-progress course before changing your path.')
              : alreadyApplied
                ? bilingualLabel('Bạn đang học đúng lộ trình này. Thay đổi lựa chọn để áp dụng lộ trình khác.', 'You are already on this path. Change the selection to apply a different one.')
                : undefined}
            onClick={() => { if (!hasInProgress) reviewSelection(); }}
          >
            {hasInProgress ? (
              <BilingualText vi="Đang học dở — chưa thể đổi" en="Finish current course to change" />
            ) : alreadyApplied ? (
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
