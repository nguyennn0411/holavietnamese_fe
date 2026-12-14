/**
 * Dropdown tùy biến (có tìm kiếm, icon, nhóm) dùng ở nhiều trang.
 */
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import {
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useFloating,
} from '@floating-ui/react';

/**
 * HolaSelect: Modern, sleek custom dropdown component
 * Replaces native browser OS <select> with a themed, accessible, elegant dropdown.
 *
 * The option list is rendered in a portal on top of the page, so it is never clipped or covered by
 * the card, toolbar or modal that holds the trigger. It flips above the trigger when there is no
 * room below.
 *
 * Props:
 * - value: current selected value (string | number)
 * - onChange: (value) => void
 * - options: Array of { value, label, sublabel?, badge?, icon?, iconColor? }
 * - placeholder: string
 * - ariaLabel: string
 * - minWidth: string (default: '240px')
 * - fullWidth: boolean (default: false)
 * - align: 'left' | 'right' (default: 'right')
 * - disabled: boolean (default: false)
 * - className: string
 * - triggerClassName: string
 * - dropdownClassName: string (extra class on the portal list)
 */
export function HolaSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Chọn một tùy chọn...',
  ariaLabel,
  minWidth = '240px',
  fullWidth = false,
  align = 'right',
  disabled = false,
  className = '',
  triggerClassName = '',
  dropdownClassName = '',
}) {
  const [open, setOpen] = useState(false);
  const [portalRoot, setPortalRoot] = useState(undefined);
  const containerRef = useRef(null);
  const listRef = useRef(null);

  const { refs, floatingStyles, isPositioned } = useFloating({
    open,
    placement: align === 'right' ? 'bottom-end' : 'bottom-start',
    strategy: 'fixed',
    // Position with top/left: the open animation (holaDropdownIn) animates `transform`.
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(6),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ rects, availableHeight, elements }) {
          Object.assign(elements.floating.style, {
            minWidth: fullWidth ? `${rects.reference.width}px` : `max(${minWidth}, ${rects.reference.width}px)`,
            maxHeight: `${Math.max(160, Math.min(290, availableHeight))}px`,
          });
        },
      }),
    ],
  });

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      const inTrigger = containerRef.current?.contains(e.target);
      const inList = listRef.current?.contains(e.target);
      if (!inTrigger && !inList) setOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const selectedOption = options.find((opt) => String(opt.value) === String(value)) || null;

  const choose = (optionValue) => {
    onChange(optionValue);
    setOpen(false);
  };

  return (
    <div
      ref={(node) => {
        containerRef.current = node;
        refs.setReference(node);
      }}
      className={`hola-select-container ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
      style={{
        position: 'relative',
        display: fullWidth ? 'block' : 'inline-block',
        width: fullWidth ? '100%' : 'auto',
      }}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setPortalRoot(containerRef.current?.closest('dialog') || undefined);
          setOpen((prev) => !prev);
        }}
        className={`hola-select-trigger ${open ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''} ${triggerClassName}`.trim()}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <div className="hola-select-trigger-content">
          {selectedOption?.icon && (
            <selectedOption.icon
              size={15}
              style={{ color: selectedOption.iconColor || '#EA580C', flexShrink: 0 }}
            />
          )}
          <span className="hola-select-trigger-label">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <ChevronDown
          size={15}
          className={`hola-select-chevron ${open ? 'rotate-180 text-[#EA580C]' : 'text-[#94A3B8]'}`}
          style={{
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </button>

      {open && (
        <FloatingPortal root={portalRoot}>
          <div
            ref={(node) => {
              listRef.current = node;
              refs.setFloating(node);
            }}
            role="listbox"
            aria-label={ariaLabel}
            className={`hola-select-dropdown ${dropdownClassName}`.trim()}
            onClick={(e) => {
              // The list lives in a portal but React still bubbles its clicks to the parents of
              // the trigger (clickable cards, labels); keep them to the dropdown.
              e.preventDefault();
              e.stopPropagation();
            }}
            style={{
              ...floatingStyles,
              // Hidden until floating-ui has measured the trigger; otherwise the first frame
              // paints the list at the top-left corner of the page before it jumps into place.
              visibility: isPositioned ? 'visible' : 'hidden',
              zIndex: 10000,
              width: fullWidth ? undefined : 'max-content',
              maxWidth: 'calc(100vw - 16px)',
            }}
          >
            {options.map((opt) => {
              const isSelected = String(opt.value) === String(value);
              return (
                <div
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                  className={`hola-select-option ${isSelected ? 'is-selected' : ''}`}
                  onClick={(e) => {
                    // Inside a <label>, stop the click from re-activating the trigger button.
                    e.preventDefault();
                    choose(opt.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      choose(opt.value);
                    }
                  }}
                >
                  <div className="hola-select-option-main">
                    <div className="flex items-center gap-2">
                      {opt.icon && (
                        <opt.icon
                          size={15}
                          style={{ color: opt.iconColor || (isSelected ? '#EA580C' : '#64748B'), flexShrink: 0 }}
                        />
                      )}
                      <span className="hola-select-option-label">{opt.label}</span>
                    </div>
                    {opt.sublabel && (
                      <div className="hola-select-option-sublabel">{opt.sublabel}</div>
                    )}
                  </div>

                  <div className="hola-select-option-right">
                    {opt.badge && (
                      <span className="hola-select-option-badge">
                        {opt.badge}
                      </span>
                    )}
                    {isSelected && (
                      <Check size={15} className="text-[#EA580C] shrink-0" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </FloatingPortal>
      )}
    </div>
  );
}

export default HolaSelect;
