/**
 * Thanh tìm kiếm + bộ lọc dùng chung cho các trang danh sách (khóa học, kịch bản AI…).
 */
import { useId } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import HolaNativeSelect from './HolaNativeSelect';
import './SearchFilterToolbar.css';

export default function SearchFilterToolbar({
  id,
  heading,
  placeholder,
  searchValue = '',
  onSearchChange,
  searchAriaLabel,
  clearAriaLabel = 'Clear search',
  onSubmit,
  submitLabel,
  fields = [],
  meta,
  showReset = false,
  resetLabel,
  onReset,
  className = '',
}) {
  const generatedId = useId();
  const inputId = id || `search-filter-input-${generatedId}`;
  const isForm = typeof onSubmit === 'function';
  const Wrapper = isForm ? 'form' : 'section';
  const wrapperProps = isForm
    ? {
        onSubmit,
        role: 'search',
      }
    : {
        role: 'search',
      };

  const hasValue = String(searchValue ?? '').trim().length > 0;
  const hasFooter = Boolean(meta) || (showReset && typeof onReset === 'function');

  return (
    <Wrapper
      {...wrapperProps}
      className={`search-filter-toolbar ${className}`.trim()}
    >
      {heading && (
        <label htmlFor={inputId} className="search-filter-toolbar__heading">
          {heading}
        </label>
      )}

      <div className="search-filter-toolbar__tools">
        <div
          className={`search-filter-toolbar__search-box ${
            submitLabel ? 'has-submit' : ''
          }`.trim()}
        >
          <Search
            size={18}
            className="search-filter-toolbar__search-icon"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="search"
            className="search-filter-toolbar__input"
            value={searchValue}
            onChange={(event) => onSearchChange?.(event.target.value)}
            placeholder={placeholder}
            aria-label={searchAriaLabel || placeholder}
          />
          {hasValue && (
            <button
              type="button"
              className="secondary search-filter-toolbar__clear hola-close-btn hola-close-btn--sm"
              onClick={() => onSearchChange?.('')}
              aria-label={clearAriaLabel}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          {submitLabel && (
            <button
              type={isForm ? 'submit' : 'button'}
              className="search-filter-toolbar__submit"
              onClick={!isForm ? onSubmit : undefined}
            >
              <Search size={15} aria-hidden="true" />
              <span>{submitLabel}</span>
            </button>
          )}
        </div>

        {fields.length > 0 && (
          <div
            className={`search-filter-toolbar__filters ${
              fields.length === 1 ? 'is-single' : ''
            }`.trim()}
          >
            {fields.map((field) => (
              <label
                key={field.id}
                className="search-filter-toolbar__field"
              >
                <span className="search-filter-toolbar__field-label">
                  {field.label}
                </span>
                <HolaNativeSelect
                  value={field.value}
                  onChange={(event) => field.onChange?.(event.target.value)}
                  aria-label={field.ariaLabel}
                  fullWidth
                  minWidth="0"
                >
                  {(field.options || []).map((opt) => (
                    <option key={String(opt.value)} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </HolaNativeSelect>
              </label>
            ))}
          </div>
        )}

        {hasFooter && (
          <div className="search-filter-toolbar__footer">
            <div className="search-filter-toolbar__meta">
              {meta || null}
            </div>
            {showReset && typeof onReset === 'function' && (
              <button
                type="button"
                className="secondary search-filter-toolbar__reset"
                onClick={onReset}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{resetLabel}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </Wrapper>
  );
}
