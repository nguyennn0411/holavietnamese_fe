/**
 * Ô tìm kiếm trong sổ tay.
 */
import { Search, X } from 'lucide-react';
import { useBilingualLabel } from '@/shared/components/common/BilingualText';

export function VocabularySearch({ value, onChange }) {
  const label = useBilingualLabel();
  return (
    <div className="dictionary-search-box">
      <Search size={22} className="vn-nb-search-icon" aria-hidden="true" />
      <input
        id="vn-nb-search-input"
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={label('Tìm theo từ tiếng Việt hoặc nghĩa…', 'Search Vietnamese word or meaning…')}
        maxLength={200}
      />
      {value && (
        <button
          type="button"
          className="hola-close-btn hola-close-btn--sm"
          aria-label={label('Xóa từ khóa', 'Clear search')}
          onClick={() => onChange('')}
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
