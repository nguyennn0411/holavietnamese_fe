/**
 * Ô trả lời câu hỏi theo từng loại: trắc nghiệm, điền từ, dịch, ghép cặp, sắp xếp (kéo thả).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BilingualText, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { moveItem } from '@/features/learning/shared/utils/answerUtils';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { MediaPlayer } from '@/features/learning/shared/components/MediaPlayer';
import { Check, ChevronLeft, ChevronRight, GripVertical, RotateCcw, X } from 'lucide-react';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
import { normalizeQuestionType } from '@/features/learning/shared/utils/questionTypes';
import './reorder-question.css';

// Chọn ô trả lời phù hợp với loại câu hỏi.
export function QuestionInput({ question, answer = {}, onChange, disabled = false }) {
  useTextLanguage();
  const bLabel = useBilingualLabel();
  const type = normalizeQuestionType(question.questionType, 'FILL_BLANK');
  const options = question.options || [];
  const choice =
    ['MULTIPLE_CHOICE', 'MULTIPLE_SELECT', 'TRUE_FALSE', 'IMAGE_SELECTION'].includes(type) ||
    (type === 'LISTENING' && options.length > 0);

  // 1. TRẮC NGHIỆM / LỰA CHỌN (Multiple Choice, Multiple Select, True/False, Image Selection)
  if (choice) {
    const isMulti = type === 'MULTIPLE_SELECT';
    const currentOptionIds = (answer?.optionIds || []).map(String);

    const handleSelect = (optionId) => {
      if (disabled) return;
      const idStr = String(optionId);
      if (isMulti) {
        const next = currentOptionIds.includes(idStr)
          ? answer.optionIds.filter((id) => String(id) !== idStr)
          : [...(answer?.optionIds || []), optionId];
        onChange({ optionIds: next });
      } else {
        // Single choice: toggle to empty if already selected, otherwise select
        if (currentOptionIds.includes(idStr)) {
          onChange({ optionIds: [] });
        } else {
          onChange({ optionIds: [optionId] });
        }
      }
    };

    const hasLongTextOption = options.some((opt) => {
      const text = String(opt.textVi || opt.text || opt.textEn || '');
      return !opt.imageUrl && text.length > 44;
    });

    return (
      <div className="question-options-wrap w-full min-w-0 space-y-2.5">
        {isMulti && (
          <p className="question-multi-hint">
            <BilingualText
              vi="Chọn một hoặc nhiều đáp án đúng."
              en="Select one or more correct answers."
            />
          </p>
        )}
        <div
          className={`question-options grid grid-cols-1 ${
            hasLongTextOption ? '' : 'sm:grid-cols-2'
          } gap-3.5`}
          role={isMulti ? 'group' : 'radiogroup'}
        >
          {options.map((option, index) => {
            const selected = currentOptionIds.includes(String(option.id));
            const letter = String.fromCharCode(65 + index);

            return (
              <label
                key={option.id}
                onClick={(e) => {
                  e.preventDefault();
                  handleSelect(option.id);
                }}
                className={`question-option answer-card group relative flex items-center gap-3 px-4 py-3 min-h-[56px] rounded-xl border cursor-pointer select-none text-left ${
                  selected
                    ? 'selected border-[#F97316] bg-[#FFF7ED]'
                    : 'border-[#E2E8F0] bg-white hover:border-[#FDBA74] hover:bg-[#FFFDF9]'
                } ${disabled ? 'opacity-55 cursor-not-allowed bg-stone-50' : ''}`}
                aria-selected={selected}
              >
                <input
                  type={isMulti ? 'checkbox' : 'radio'}
                  name={`question-${question.questionId || question.id || 'activity'}`}
                  disabled={disabled}
                  checked={selected}
                  onChange={() => {}}
                  className="sr-only"
                />

                {/* Letter Badge */}
                <span
                  translate="no"
                  className={`option-letter notranslate w-8 h-8 rounded-lg flex items-center justify-center font-semibold text-xs shrink-0 transition-colors duration-150 ${
                    selected
                      ? 'bg-[#FFEDD5] text-[#EA580C] border border-[#FDBA74]'
                      : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] group-hover:border-[#FDBA74] group-hover:text-[#C2410C]'
                  }`}
                >
                  {selected && isMulti ? <Check size={15} strokeWidth={2.6} /> : letter}
                </span>

                {/* Option Text and Media */}
                <div className="question-option-content flex-1 min-w-0 space-y-1.5">
                  {option.imageUrl && (
                    <div className="rounded-lg overflow-hidden border border-[#E2E8F0] aspect-[4/3] max-h-40 bg-white flex items-center justify-center p-1.5">
                      <ContentImage
                        className="option-image w-full h-full object-contain rounded"
                        src={option.imageUrl}
                        alt={option.textVi || option.text || option.textEn || bLabel(`Lựa chọn ${index + 1}`, `Option ${index + 1}`)}
                      />
                    </div>
                  )}

                  <div className="text-[15px] sm:text-base font-medium text-[#1E293B] leading-[1.5] text-left break-words vn-diacritic-safe">
                    <BilingualText vi={option.textVi || option.text || option.textEn} en={option.textEn || option.text || option.textVi} />
                  </div>

                  {option.audioUrl && (
                    <div className="pt-1">
                      <MediaPlayer audioUrl={option.audioUrl} />
                    </div>
                  )}
                </div>

                {/* Indicator (Checkmark / Radio Dot) */}
                {isMulti ? (
                  <span
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors duration-150 ${
                      selected ? 'border-[#EA580C] bg-[#EA580C] text-white' : 'border-[#CBD5E1] bg-white text-transparent'
                    }`}
                  >
                    <Check size={13} strokeWidth={3} />
                  </span>
                ) : (
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors duration-150 ${
                      selected ? 'border-[#EA580C] bg-[#EA580C]' : 'border-[#CBD5E1] bg-white'
                    }`}
                  >
                    {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  // 2. SẮP XẾP TỪ / CÂU (Reorder Sentence / Word Bank)
  if (['REORDER', 'REORDER_SENTENCE'].includes(type)) {
    return (
      <ReorderQuestionInput
        options={options}
        sequence={answer?.sequence || []}
        onChange={onChange}
        disabled={disabled}
      />
    );
  }

  // 3. NỐI CẶP TƯƠNG ỨNG (Matching Pairs)
  if (type === 'MATCHING') {
    const left = options.filter((option) => String(option.side).toUpperCase() === 'LEFT');
    const right = options.filter((option) => String(option.side).toUpperCase() === 'RIGHT');
    const targets = right.length ? right : options;
    const sourceItems = left.length ? left : options;

    return (
      <div className="matching-question w-full min-w-0 space-y-3">
        {targets.some((option) => option.imageUrl || option.audioUrl) && (
          <div className="matching-media-options grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            {targets.map((option, index) => (
              <div key={option.id} className="p-3.5 rounded-2xl bg-white border border-[#E5E7EB] space-y-2 shadow-2xs">
                <strong className="block text-xs font-bold text-[#1F2937]">
                  {option.textVi || option.text || option.textEn || bLabel(`Lựa chọn ${index + 1}`, `Option ${index + 1}`)}
                </strong>
                <OptionMedia option={option} index={index} />
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3">
          {sourceItems.map((option, index) => (
            <div
              key={option.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[#E5E7EB] shadow-2xs hover:border-[#FDBA74] transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <span className="font-bold text-sm text-[#1F2937] block">
                  {option.textVi || option.text || option.textEn || bLabel(`Mục ${index + 1}`, `Item ${index + 1}`)}
                </span>
                <OptionMedia option={option} index={index} />
              </div>

              <div className="shrink-0 w-full sm:w-60 min-w-0">
                <HolaNativeSelect
                  disabled={disabled}
                  value={answer?.pairs?.[option.id] || ''}
                  onChange={(event) =>
                    onChange({
                      pairs: { ...(answer?.pairs || {}), [option.id]: event.target.value },
                    })
                  }
                  minWidth="0"
                >
                  <option value="">{bLabel("— Chọn cặp tương ứng —", "— Select matching pair —")}</option>
                  {targets
                    .filter((item) => String(item.id) !== String(option.id))
                    .map((item, i) => (
                      <option key={item.id} value={item.id}>
                        {item.textVi || item.text || item.textEn || bLabel(`Lựa chọn ${i + 1}`, `Option ${i + 1}`)}
                      </option>
                    ))}
                </HolaNativeSelect>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 4. ĐIỀN TỪ / TỰ LUẬN (Fill in the blank / Free text answer)
  return (
    <div className="text-answer w-full min-w-0 space-y-2.5">
      <label className="text-xs font-bold uppercase tracking-wider text-[#6B7280] block">
        <BilingualText vi="Nhập câu trả lời của bạn:" en="Enter your answer:" />
      </label>
      <div className="relative">
        <textarea
          rows={3}
          disabled={disabled}
          value={typeof answer === 'string' ? answer : answer?.text || ''}
          onChange={(event) => onChange({ text: event.target.value })}
          placeholder={bLabel("Gõ câu trả lời bằng tiếng Việt tại đây…", "Type your answer in Vietnamese here…")}
          className="learner-answer-textarea w-full p-4 rounded-xl bg-white border border-[#E5E7EB] focus:border-[#F28C45] focus:ring-2 focus:ring-[#F28C45]/15 text-base font-semibold text-[#1F2937] placeholder-stone-400 outline-none transition-all vn-diacritic-safe"
        />
      </div>
      <p className="text-[11px] text-[#6B7280] italic">
        <BilingualText
          vi="Gợi ý: Chú ý dấu câu và thanh điệu tiếng Việt (Sắc, Huyền, Hỏi, Ngã, Nặng)."
          en="Tip: Pay attention to Vietnamese punctuation and tone marks (Sắc, Huyền, Hỏi, Ngã, Nặng)."
        />
      </p>
    </div>
  );
}

// Di chuyển một phần tử trong dãy.
function reorderSequence(items, fromIndex, toIndex) {
  if (fromIndex < 0 || fromIndex >= items.length) return items;
  const clamped = Math.max(0, Math.min(items.length, toIndex));
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  const insertAt = clamped > fromIndex ? clamped - 1 : clamped;
  if (insertAt === fromIndex) return items;
  next.splice(insertAt, 0, moved);
  return next;
}

// Tính vị trí thả khi kéo.
function computeDropIndex(clientX, clientY, sequence, itemRefs) {
  const rects = sequence
    .map((id, index) => {
      const el = itemRefs.current.get(String(id));
      if (!el) return null;
      return { index, rect: el.getBoundingClientRect() };
    })
    .filter(Boolean);

  if (!rects.length) return 0;

  // Group tokens into visual rows (supporting wrapped horizontal flex rows)
  const rows = [];
  for (const entry of rects) {
    const midY = entry.rect.top + entry.rect.height / 2;
    let row = rows.find((r) => Math.abs(r.centerY - midY) < Math.max(entry.rect.height * 0.65, 18));
    if (!row) {
      row = { centerY: midY, top: entry.rect.top, bottom: entry.rect.bottom, items: [] };
      rows.push(row);
    }
    row.top = Math.min(row.top, entry.rect.top);
    row.bottom = Math.max(row.bottom, entry.rect.bottom);
    row.items.push(entry);
  }

  // Pick the row containing clientY, or the nearest row vertically
  let targetRow = rows.find((r) => clientY >= r.top - 8 && clientY <= r.bottom + 8);
  if (!targetRow) {
    targetRow = rows.reduce((best, r) =>
      Math.abs(r.centerY - clientY) < Math.abs(best.centerY - clientY) ? r : best
    );
  }

  // Within the target row, find horizontal insertion slot
  for (const item of targetRow.items) {
    const midX = item.rect.left + item.rect.width / 2;
    if (clientX < midX) {
      return item.index;
    }
  }

  const lastInRow = targetRow.items[targetRow.items.length - 1];
  return lastInRow.index + 1;
}

// Câu hỏi sắp xếp (kéo thả).
function ReorderQuestionInput({ options = [], sequence = [], onChange, disabled = false }) {
  const bLabel = useBilingualLabel();
  const itemRefs = useRef(new Map());
  const prevRectsRef = useRef(null);
  const pendingFocusIdRef = useRef(null);
  const dragSessionRef = useRef(null);

  const [lastAddedId, setLastAddedId] = useState(null);
  const [dragState, setDragState] = useState(null);

  const sequenceStrSet = new Set(sequence.map(String));
  const unusedOptions = options.filter((opt) => !sequenceStrSet.has(String(opt.id)));

  const captureRects = useCallback(() => {
    const snapshot = new Map();
    for (const [key, el] of itemRefs.current.entries()) {
      if (el) {
        snapshot.set(key, el.getBoundingClientRect());
      }
    }
    prevRectsRef.current = snapshot;
  }, []);

  // FLIP animation for smooth horizontal & multi-row reordering
  useLayoutEffect(() => {
    const prevRects = prevRectsRef.current;
    prevRectsRef.current = null;

    if (pendingFocusIdRef.current !== null) {
      const el = itemRefs.current.get(String(pendingFocusIdRef.current));
      pendingFocusIdRef.current = null;
      if (el) el.focus({ preventScroll: true });
    }

    if (!prevRects || prevRects.size === 0) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    for (const [key, el] of itemRefs.current.entries()) {
      const oldRect = prevRects.get(key);
      if (!oldRect || !el) continue;
      const newRect = el.getBoundingClientRect();
      const dx = oldRect.left - newRect.left;
      const dy = oldRect.top - newRect.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      // Force layout flush before animating to natural position
      el.getBoundingClientRect();
      el.style.transition = 'transform 210ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = '';
      const cleanup = () => {
        el.style.transition = '';
        el.removeEventListener('transitionend', cleanup);
      };
      el.addEventListener('transitionend', cleanup);
    }
  }, [sequence]);

  // Clear entrance highlight after animation finishes
  useEffect(() => {
    if (lastAddedId === null) return undefined;
    const timer = window.setTimeout(() => setLastAddedId(null), 240);
    return () => window.clearTimeout(timer);
  }, [lastAddedId]);

  const handleAddWord = (id) => {
    if (disabled) return;
    if (sequenceStrSet.has(String(id))) return;
    captureRects();
    setLastAddedId(String(id));
    onChange({ sequence: [...sequence, id] });
  };

  const handleRemoveWord = (id) => {
    if (disabled) return;
    captureRects();
    onChange({ sequence: sequence.filter((value) => String(value) !== String(id)) });
  };

  const handleReset = () => {
    if (disabled || sequence.length === 0) return;
    onChange({ sequence: [] });
  };

  const handleMoveByOffset = (index, direction, keepFocusId = null) => {
    if (disabled) return;
    const target = index + direction;
    if (target < 0 || target >= sequence.length) return;
    captureRects();
    if (keepFocusId !== null) {
      pendingFocusIdRef.current = String(keepFocusId);
    }
    onChange({ sequence: moveItem(sequence, index, direction) });
  };

  // Pointer-based horizontal & multi-row drag-and-drop (desktop + touch)
  useEffect(() => {
    const handlePointerMove = (e) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      if (!session.active) {
        if (Math.hypot(dx, dy) < 6) return;
        session.active = true;
      }

      if (e.cancelable) e.preventDefault();
      const dropIndex = computeDropIndex(e.clientX, e.clientY, session.sequence, itemRefs);
      session.dropIndex = dropIndex;

      setDragState({
        id: session.id,
        fromIndex: session.fromIndex,
        dropIndex,
        text: session.text,
        width: session.width,
        height: session.height,
        x: e.clientX - session.offsetX,
        y: e.clientY - session.offsetY,
      });
    };

    const finishDrag = (e) => {
      const session = dragSessionRef.current;
      if (!session || (e && e.pointerId !== undefined && e.pointerId !== session.pointerId)) return;
      dragSessionRef.current = null;

      if (session.active) {
        const nextSequence = reorderSequence(session.sequence, session.fromIndex, session.dropIndex);
        if (nextSequence !== session.sequence) {
          captureRects();
          onChange({ sequence: nextSequence });
        }
      }
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [captureRects, onChange]);

  const handleTokenPointerDown = (e, id, index, text) => {
    if (disabled || sequence.length <= 1) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button')) return;

    const tokenEl = itemRefs.current.get(String(id));
    if (!tokenEl) return;
    const rect = tokenEl.getBoundingClientRect();

    dragSessionRef.current = {
      pointerId: e.pointerId,
      id,
      fromIndex: index,
      dropIndex: index,
      text,
      sequence,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
      active: false,
    };
  };

  const handleTokenKeyDown = (e, id, index) => {
    if (disabled) return;
    if (e.target !== e.currentTarget) return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleMoveByOffset(index, -1, id);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleMoveByOffset(index, 1, id);
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      handleRemoveWord(id);
    }
  };

  const setTokenRef = (id) => (node) => {
    const key = String(id);
    if (node) {
      itemRefs.current.set(key, node);
    } else {
      itemRefs.current.delete(key);
    }
  };

  const isDragging = Boolean(dragState);
  const showTrailingIndicator =
    isDragging &&
    dragState.dropIndex === sequence.length &&
    dragState.fromIndex !== sequence.length - 1;

  return (
    <div className={`lesson-reorder-question${isDragging ? ' is-dragging' : ''}`}>
      {/* Answer Area Header */}
      <div className="lesson-reorder-section">
        <div className="lesson-reorder-header">
          <div className="lesson-reorder-title-group">
            <span className="lesson-reorder-label">
              <BilingualText vi="Câu của bạn" en="Your sentence" />
            </span>
            <span className="lesson-reorder-count" aria-live="polite">
              {sequence.length}/{options.length}
            </span>
            {sequence.length > 1 && !disabled && (
              <span className="lesson-reorder-hint">
                <BilingualText vi="Kéo thả để đổi vị trí" en="Drag and drop to reorder" />
              </span>
            )}
          </div>

          {sequence.length > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleReset}
              className="lesson-reorder-reset"
            >
              <RotateCcw size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>
                <BilingualText vi="Đặt lại" en="Reset" />
              </span>
            </button>
          )}
        </div>

        {/* Horizontal Sentence Tray */}
        <div
          className={`lesson-reorder-tray${isDragging ? ' is-drag-target' : ''}`}
          role="list"
          aria-label={bLabel('Câu của bạn', 'Your sentence')}
        >
          {sequence.length > 0 ? (
            <>
              {sequence.map((id, index) => {
                const opt = options.find((o) => String(o.id) === String(id));
                const text = opt?.textVi || opt?.text || opt?.textEn || String(id);
                const isDraggedSource = isDragging && String(dragState.id) === String(id);
                const showIndicatorBefore =
                  isDragging &&
                  dragState.dropIndex === index &&
                  dragState.fromIndex !== index &&
                  dragState.fromIndex !== index - 1;
                const isJustAdded = lastAddedId === String(id);

                return (
                  <div
                    key={String(id)}
                    ref={setTokenRef(id)}
                    role="listitem"
                    tabIndex={disabled ? -1 : 0}
                    aria-label={bLabel(
                      `${text} (vị trí ${index + 1}/${sequence.length}). Dùng mũi tên trái/phải để đổi vị trí, phím Delete để bỏ chọn.`,
                      `${text} (position ${index + 1} of ${sequence.length}). Use Left/Right arrows to reorder, Delete to remove.`
                    )}
                    onPointerDown={(e) => handleTokenPointerDown(e, id, index, text)}
                    onKeyDown={(e) => handleTokenKeyDown(e, id, index)}
                    className={`lesson-reorder-token${isDraggedSource ? ' is-dragging-source' : ''}${
                      isJustAdded ? ' is-entering' : ''
                    }${disabled ? ' is-disabled' : ''}`}
                  >
                    {showIndicatorBefore && (
                      <span
                        className="lesson-reorder-drop-indicator lesson-reorder-drop-indicator--before"
                        aria-hidden="true"
                      />
                    )}

                    <span className="lesson-reorder-drag-handle" aria-hidden="true">
                      <GripVertical size={15} strokeWidth={2} />
                    </span>

                    <span className="lesson-reorder-token-text vn-diacritic-safe">{text}</span>

                    {!disabled && sequence.length > 1 && (
                      <span className="lesson-reorder-move-group">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveByOffset(index, -1);
                          }}
                          className="lesson-reorder-move-btn"
                          onMouseDown={(e) => e.preventDefault()}
                          aria-label={bLabel(`Chuyển "${text}" sang trái`, `Move "${text}" left`)}
                          title={bLabel('Sang trái', 'Move left')}
                        >
                          <ChevronLeft size={13} strokeWidth={2.4} />
                        </button>
                        <button
                          type="button"
                          disabled={index === sequence.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveByOffset(index, 1);
                          }}
                          className="lesson-reorder-move-btn"
                          onMouseDown={(e) => e.preventDefault()}
                          aria-label={bLabel(`Chuyển "${text}" sang phải`, `Move "${text}" right`)}
                          title={bLabel('Sang phải', 'Move right')}
                        >
                          <ChevronRight size={13} strokeWidth={2.4} />
                        </button>
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveWord(id);
                      }}
                      className="lesson-reorder-remove"
                          onMouseDown={(e) => e.preventDefault()}
                      aria-label={bLabel(`Bỏ "${text}" khỏi câu`, `Remove "${text}" from sentence`)}
                      title={bLabel('Bỏ chọn', 'Remove')}
                    >
                      <X size={13} strokeWidth={2.4} />
                    </button>
                  </div>
                );
              })}

              {showTrailingIndicator && (
                <span
                  className="lesson-reorder-drop-indicator lesson-reorder-drop-indicator--end"
                  aria-hidden="true"
                />
              )}
            </>
          ) : (
            <p className="lesson-reorder-empty">
              <BilingualText
                vi="Chọn các từ bên dưới theo thứ tự đúng để ghép thành câu hoàn chỉnh."
                en="Select the words below in the correct order to form a complete sentence."
              />
            </p>
          )}
        </div>
      </div>

      {/* Available Word Bank */}
      <div className="lesson-reorder-section">
        <div className="lesson-reorder-header">
          <span className="lesson-reorder-label">
            <BilingualText vi="Kho từ có sẵn" en="Available word bank" />
          </span>
        </div>

        {unusedOptions.length > 0 ? (
          <div
            className="lesson-reorder-bank"
            role="group"
            aria-label={bLabel('Kho từ có sẵn', 'Available word bank')}
          >
            {unusedOptions.map((opt) => {
              const text = opt.textVi || opt.text || opt.textEn || String(opt.id);
              return (
                <button
                  key={String(opt.id)}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleAddWord(opt.id)}
                  className="lesson-reorder-bank-token vn-diacritic-safe"
                >
                  {text}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="lesson-reorder-bank-complete">
            <BilingualText
              vi="Tất cả các từ đã được đặt vào câu."
              en="All words have been placed in the sentence."
            />
          </p>
        )}
      </div>

      {/* Floating Drag Ghost: portalled to <body> so a transformed ancestor (page transition)
          cannot offset its position: fixed coordinates from the pointer. */}
      {isDragging && typeof document !== 'undefined' && createPortal(
        <div
          className="lesson-reorder-drag-ghost"
          style={{
            width: `${dragState.width}px`,
            minHeight: `${dragState.height}px`,
            transform: `translate3d(${dragState.x}px, ${dragState.y}px, 0) scale(1.02)`,
          }}
          aria-hidden="true"
        >
          <span className="lesson-reorder-drag-handle">
            <GripVertical size={15} strokeWidth={2} />
          </span>
          <span className="lesson-reorder-token-text vn-diacritic-safe">{dragState.text}</span>
          <span className="lesson-reorder-remove-ghost">
            <X size={13} strokeWidth={2.4} />
          </span>
        </div>,
        document.body,
      )}
    </div>
  );
}

// Ảnh/audio của một lựa chọn.
function OptionMedia({ option, index }) {
  const bLabel = useBilingualLabel();
  if (!option.imageUrl && !option.audioUrl) return null;
  return (
    <div className="pt-1 space-y-1.5">
      {option.imageUrl && (
        <div className="rounded-xl overflow-hidden border border-[#E5E7EB] max-h-36 bg-white p-1 flex items-center justify-center shadow-2xs">
          <ContentImage
            className="option-image max-h-32 w-auto object-contain rounded-lg"
            src={option.imageUrl}
            alt={option.textVi || option.text || option.textEn || bLabel(`Lựa chọn ${index + 1}`, `Option ${index + 1}`)}
          />
        </div>
      )}
      {option.audioUrl && <MediaPlayer audioUrl={option.audioUrl} />}
    </div>
  );
}

export default QuestionInput;
