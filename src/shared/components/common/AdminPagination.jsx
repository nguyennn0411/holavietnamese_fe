/**
 * Thanh phân trang cho các bảng quản trị: số trang, nút trước/sau, số dòng mỗi trang.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useBilingualLabel } from '@/shared/components/common/BilingualText';

export function AdminPagination({
  currentPage = 1,
  pageSize = 10,
  totalItems = 0,
  onPageChange,
  style = {},
}) {
  const label = useBilingualLabel();
  const safePageSize = Math.max(1, Number(pageSize) || 10);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));

  if (totalItems <= 0) return null;

  const safePage = Math.min(Math.max(1, Number(currentPage) || 1), totalPages);
  const startItem = Math.min((safePage - 1) * safePageSize + 1, totalItems);
  const endItem = Math.min(safePage * safePageSize, totalItems);

  const goToPage = (nextPage) => {
    if (typeof onPageChange !== 'function') return;
    if (nextPage < 1 || nextPage > totalPages || nextPage === safePage) return;
    onPageChange(nextPage);
  };

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [];
    if (safePage <= 3) {
      pages.push(1, 2, 3, 4, '...', totalPages);
    } else if (safePage >= totalPages - 2) {
      pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, '...', safePage - 1, safePage, safePage + 1, '...', totalPages);
    }
    return pages;
  };

  const pageNumbers = getPageNumbers();

  return (
    <nav
      className="admin-pagination"
      aria-label={label('Phân trang', 'Pagination')}
      style={style}
    >
      <div className="admin-pagination__info">
        {label(
          `Hiển thị ${startItem} – ${endItem} trong tổng số ${totalItems} mục`,
          `Showing ${startItem} – ${endItem} of ${totalItems} items`
        )}
      </div>

      <div className="admin-pagination__controls">
        <button
          type="button"
          className="secondary admin-pagination__btn admin-pagination__btn--nav"
          disabled={safePage <= 1}
          onClick={() => goToPage(safePage - 1)}
          title={label('Trang trước', 'Previous page')}
        >
          <ChevronLeft size={14} aria-hidden="true" />
          <span>{label('Trước', 'Previous')}</span>
        </button>

        {pageNumbers.map((p, idx) => {
          if (p === '...') {
            return (
              <span key={`ellipsis-${idx}`} className="admin-pagination__ellipsis" aria-hidden="true">
                …
              </span>
            );
          }

          const isActive = p === safePage;
          return (
            <button
              key={p}
              type="button"
              className={`secondary admin-pagination__btn${isActive ? ' is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => goToPage(p)}
            >
              {p}
            </button>
          );
        })}

        <button
          type="button"
          className="secondary admin-pagination__btn admin-pagination__btn--nav"
          disabled={safePage >= totalPages}
          onClick={() => goToPage(safePage + 1)}
          title={label('Trang sau', 'Next page')}
        >
          <span>{label('Sau', 'Next')}</span>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

export default AdminPagination;
