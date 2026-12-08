import { Search, X } from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';

export function VocabularySearch({ value, onChange }) {
  const label = useBilingualLabel();
  return (
    <label className="vn-nb-search-field search-label" htmlFor="vn-nb-search-input">
      <span className="sr-only">
        <BilingualText vi="Tìm từ vựng trong sổ tay" en="Search notebook vocabulary" />
      </span>
      <div className="vn-nb-search-box">
        <Search size={16} className="vn-nb-search-icon" aria-hidden="true" />
        <input
          id="vn-nb-search-input"
          type="search"
          className="vn-nb-search-input"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={label('Tìm theo từ tiếng Việt hoặc nghĩa…', 'Search Vietnamese word or meaning…')}
          maxLength={200}
        />
        {value && (
          <button
            type="button"
            className="vn-nb-search-clear hola-close-btn hola-close-btn--sm"
            aria-label={label('Xóa từ khóa', 'Clear search')}
            onClick={() => onChange('')}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </label>
  );
}
