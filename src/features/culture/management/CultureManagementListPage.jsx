/**
 * Trang danh sách bài văn hóa cho quản trị/người soạn: lọc, duyệt, lưu trữ, khôi phục.
 */
import { BilingualText, bilingualLabel, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { backOfficeCultureAiService } from '@/features/ai/api/backOfficeCultureAiService';
import { useConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { useAuth } from '@/features/auth/context/AuthContext';
import { AlertCircle, Archive, Check, Clock, ExternalLink, Eye, Layers, Loader2, Pencil, RotateCcw, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AdminPagination } from '@/shared/components/common/AdminPagination';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
import { EditRequestStatusBadge } from '@/shared/components/management/PublishedEditRequestModal';

// Same governance UI as AiScenariosManagementPage: workflow banner, pending-review shortcut,
// "needs revision" notes, published edit requests and Excel import.
const STATUS_BANNER_CONFIG = {
  all: {
    labelVi: 'Tất cả bài viết văn hóa',
    labelEn: 'All culture articles',
    icon: Layers,
    hintVi: 'Hiển thị bài viết văn hóa ở mọi trạng thái kiểm duyệt.',
    hintEn: 'Displaying culture articles across all workflow statuses.',
  },
  IN_REVIEW: {
    labelVi: 'Chờ Admin duyệt',
    labelEn: 'Pending Review',
    icon: Clock,
    hintVi: 'Các bài viết do Content Creator biên soạn và gửi lên đang chờ Admin phê duyệt.',
    hintEn: 'Articles authored and submitted by Content Creators awaiting Admin approval.',
  },
  DRAFT: {
    labelVi: 'Bản nháp',
    labelEn: 'Draft articles',
    icon: Pencil,
    hintVi: 'Các bài viết đang soạn thảo, chưa gửi yêu cầu kiểm duyệt.',
    hintEn: 'Articles still being written, not yet submitted for review.',
  },
  REJECTED: {
    labelVi: 'Cần chỉnh sửa',
    labelEn: 'Needs Revision',
    icon: AlertCircle,
    hintVi: 'Các bài viết cần Content Creator chỉnh sửa theo nhận xét của Admin rồi gửi duyệt lại.',
    hintEn: 'Articles requiring revisions from Content Creators based on Admin feedback.',
  },
  PUBLISHED: {
    labelVi: 'Đã xuất bản',
    labelEn: 'Published articles',
    icon: Check,
    hintVi: 'Các bài viết đã được Admin phê duyệt và đang hiển thị cho học viên.',
    hintEn: 'Approved articles currently live for learners.',
  },
  ARCHIVED: {
    labelVi: 'Lưu trữ',
    labelEn: 'Archived articles',
    icon: Archive,
    hintVi: 'Các bài viết đã tạm ẩn khỏi học viên và đưa vào kho lưu trữ.',
    hintEn: 'Articles hidden from learners and moved to the archive.',
  },
};

export function CultureManagementListPage() {
  const { confirm, confirmationDialog } = useConfirmDialog();
  const { isAdmin, isContentCreator, user } = useAuth();
  const canCreate = isContentCreator && !isAdmin;
  const cultureBasePath = isAdmin ? '/admin/culture' : '/content/culture';
  const categoriesBasePath = isAdmin ? '/admin/culture-categories' : '/content/culture-categories';
  const label = useBilingualLabel();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [busyId, setBusyId] = useState('');
  const pageSize = 10;

  const [categories, setCategories] = useState([]);
  const [articles, setArticles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    backOfficeCultureAiService.getCategories().then((res) => {
      if (mounted && Array.isArray(res)) setCategories(res);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Load every article once and filter on the client, so the pending-review count is always complete.
  const loadArticles = useCallback(() => backOfficeCultureAiService
    .getArticles({})
    .then((res) => setArticles(Array.isArray(res) ? res : []))
    .catch((err) => console.warn('Error fetching articles:', err))
    .finally(() => setIsLoading(false)), []);

  useEffect(() => {
    loadArticles();
    const refresh = () => {
      if (document.visibilityState === 'visible') loadArticles();
    };
    const timer = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [loadArticles]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter, statusFilter]);

  const pendingReviewCount = articles.filter(a => a.status === 'IN_REVIEW').length;
  const pendingEditRequestCount = articles.filter(a => a.status === 'PUBLISHED' && a.editRequestStatus === 'PENDING').length;

  const filteredArticles = articles.filter(a => {
    const q = search.trim().toLowerCase();
    const categoryKeys = [a.category, a.categoryId, a.categoryName, a.categoryNameVi].filter(Boolean).map(String);
    return (
      (!q || `${a.title || ''} ${a.titleVi || ''} ${a.author || ''}`.toLowerCase().includes(q)) &&
      (categoryFilter === 'all' || categoryKeys.includes(categoryFilter)
        || categories.some(c => (c.slug || c.id) === categoryFilter && categoryKeys.some(k => k === c.id || k === c.slug || k === c.name))) &&
      (statusFilter === 'all' || a.status === statusFilter)
    );
  });

  const replaceArticle = (updated, id) => {
    if (updated && updated.id) setArticles(prev => prev.map(item => (item.id === id ? { ...item, ...updated } : item)));
    else loadArticles();
  };

  const runAction = async (id, action, successMsg) => {
    setBusyId(id);
    try {
      const updated = await action();
      replaceArticle(updated, id);
      toast.success(successMsg);
    } catch (err) {
      toast.error(err?.message || bilingualLabel('Không thể cập nhật trạng thái bài viết.', 'Failed to update the article status.'));
    } finally {
      setBusyId('');
    }
  };

  const handleSubmitForReview = (a) => runAction(
    a.id,
    () => backOfficeCultureAiService.submitArticleReview(a.id),
    bilingualLabel(`Đã gửi bài viết “${a.titleVi || a.title}” cho Admin kiểm duyệt.`, `Submitted “${a.title}” for Admin review.`),
  );

  const handleWithdraw = (a) => runAction(
    a.id,
    () => backOfficeCultureAiService.withdrawArticleReview(a.id),
    bilingualLabel('Đã rút yêu cầu duyệt và chuyển bài viết về bản nháp.', 'Review request withdrawn; the article is a draft again.'),
  );

  const handleQuickApprove = async (a) => {
    const accepted = await confirm({
      title: bilingualLabel('Phê duyệt & xuất bản bài viết?', 'Approve & publish article?'),
      description: bilingualLabel(
        `Bài viết “${a.titleVi || a.title}” sẽ được xuất bản công khai cho học viên.`,
        `Article “${a.title}” will be published live for learners.`,
      ),
      confirmLabel: bilingualLabel('Phê duyệt & xuất bản', 'Approve & publish'),
    });
    if (!accepted) return;
    runAction(
      a.id,
      () => backOfficeCultureAiService.reviewArticle(a.id, 'APPROVE'),
      bilingualLabel(`Đã phê duyệt và xuất bản bài viết “${a.titleVi || a.title}”.`, `Approved and published “${a.title}”.`),
    );
  };

  const handleArchive = async (a) => {
    const accepted = await confirm({
      title: bilingualLabel('Lưu trữ bài viết văn hóa?', 'Archive cultural article?'),
      description: bilingualLabel(
        `Bài viết “${a.titleVi || a.title}” sẽ được ẩn khỏi người học và có thể khôi phục sau.`,
        `Article “${a.title}” will be hidden from learners and can be restored later.`,
      ),
      confirmLabel: bilingualLabel('Lưu trữ', 'Archive'),
    });
    if (!accepted) return;
    runAction(a.id, () => backOfficeCultureAiService.archiveArticle(a.id), bilingualLabel('Đã lưu trữ bài viết.', 'Article archived.'));
  };

  const handleRestore = (a) => runAction(
    a.id,
    () => backOfficeCultureAiService.restoreArticle(a.id),
    bilingualLabel('Đã khôi phục bài viết.', 'Article restored.'),
  );

  const getStatusBadge = (status) => {
    const baseStyle = {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '6px',
      height: '28px',
      padding: '0 11px',
      borderRadius: '999px',
      fontSize: '12px',
      fontWeight: 700,
      whiteSpace: 'nowrap',
      lineHeight: 1,
    };
    const styles = {
      PUBLISHED: { bg: '#dcfce7', fg: '#15803d', border: '#bbf7d0', dot: '#16a34a', vi: 'Đã xuất bản', en: 'Published' },
      IN_REVIEW: { bg: '#dbeafe', fg: '#1d4ed8', border: '#bfdbfe', dot: '#2563eb', vi: 'Chờ Admin duyệt', en: 'Pending Review' },
      REJECTED: { bg: '#fee2e2', fg: '#b91c1c', border: '#fecaca', dot: '#dc2626', vi: 'Cần chỉnh sửa', en: 'Needs Revision' },
      DRAFT: { bg: '#fef3c7', fg: '#b45309', border: '#fde68a', dot: '#d97706', vi: 'Bản nháp', en: 'Draft' },
      ARCHIVED: { bg: '#f1f5f9', fg: '#475569', border: '#cbd5e1', dot: '#64748b', vi: 'Lưu trữ', en: 'Archived' },
    };
    const s = styles[status];
    if (!s) {
      return <span style={{ ...baseStyle, background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }}><span>{status}</span></span>;
    }
    return (
      <span style={{ ...baseStyle, background: s.bg, color: s.fg, border: `1px solid ${s.border}` }}>
        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: s.dot, display: 'inline-block' }} />
        <span>{label(s.vi, s.en)}</span>
      </span>
    );
  };

  const thStyle = {
    padding: '14px 14px',
    whiteSpace: 'nowrap',
    fontSize: '11.5px',
    fontWeight: 800,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: 'var(--color-ink)',
    borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
  };

  const tdStyle = {
    padding: '16px 14px',
    verticalAlign: 'middle',
    borderBottom: '1px solid rgba(15, 23, 42, 0.06)',
  };

  const actionBtnBase = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    height: '32px',
    minHeight: '32px',
    maxHeight: '32px',
    minWidth: 'auto',
    padding: '0 10px',
    fontSize: '12px',
    fontWeight: 600,
    borderRadius: '8px',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    lineHeight: 1,
    textDecoration: 'none',
    cursor: 'pointer',
    boxSizing: 'border-box',
  };
  const tone = {
    blue: { color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe' },
    neutral: { color: '#334155', background: '#ffffff', border: '1px solid #cbd5e1' },
    orange: { color: '#c2410c', background: '#fff7ed', border: '1px solid #fed7aa' },
    green: { color: '#15803d', background: '#f0fdf4', border: '1px solid #bbf7d0' },
    teal: { color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4' },
    muted: { color: '#64748b', background: '#f8fafc', border: '1px solid #cbd5e1' },
    red: { color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca' },
  };

  const bannerConfig = STATUS_BANNER_CONFIG[statusFilter] || STATUS_BANNER_CONFIG.all;
  const BannerIcon = bannerConfig.icon;
  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedArticles = filteredArticles.slice((safePage - 1) * pageSize, safePage * pageSize);
  const reviewFocus = statusFilter === 'IN_REVIEW';

  return (
    <div className="admin-content">
      {confirmationDialog}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '22px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--color-red-hover)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            <BilingualText
              vi={isAdmin ? 'VĂN HÓA & NỘI DUNG • KIỂM DUYỆT' : 'VĂN HÓA & NỘI DUNG • BIÊN TẬP'}
              en={isAdmin ? 'CULTURE & CONTENT • ADMIN APPROVAL' : 'CULTURE & CONTENT • AUTHORING'}
            />
          </span>
          <h1 style={{ margin: '4px 0 6px 0', fontSize: '32px' }}>
            <BilingualText
              vi={isAdmin ? 'Kiểm duyệt bài viết văn hóa' : 'Biên soạn bài viết văn hóa'}
              en={isAdmin ? 'Review culture articles' : 'Author culture articles'}
            />
          </h1>
          <p style={{ margin: 0, color: 'var(--color-forest)', fontSize: '14px' }}>
            <BilingualText
              vi={isAdmin
                ? 'Xem và kiểm duyệt bài viết văn hóa do Content Creator biên soạn và gửi lên.'
                : 'Tạo, chỉnh sửa bài viết văn hóa và gửi cho Admin kiểm duyệt trước khi xuất bản cho học viên.'}
              en={isAdmin
                ? 'Inspect and approve or request revisions on culture articles submitted by Content Creators.'
                : 'Create and edit culture articles and submit them to Admin for approval before they go live.'}
            />
          </p>
        </div>

        {canCreate && (
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Link
              to={categoriesBasePath}
              className="button secondary"
              style={{ fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px' }}
            >
              <span>{label('Quản lý danh mục', 'Manage categories')}</span>
            </Link>
            <Link
              to={`${cultureBasePath}/new?mode=import`}
              className="button secondary"
              style={{ fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px' }}
            >
              <span>{label('Import từ Excel', 'Import from Excel')}</span>
            </Link>
            <Link
              to={`${cultureBasePath}/new`}
              className="button"
              style={{ fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px' }}
            >
              <span>{label('+ Thêm bài viết mới', '+ Add new article')}</span>
            </Link>
          </div>
        )}
      </div>

      {/* Workflow Status Banner */}
      <div
        className="admin-card"
        style={{
          marginBottom: '16px',
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          background: reviewFocus ? '#eff6ff' : '#fffaf5',
          border: reviewFocus ? '1px solid #bfdbfe' : '1px solid #fed7aa',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: reviewFocus ? '#dbeafe' : '#ffedd5',
              color: reviewFocus ? '#1d4ed8' : '#c2410c',
              flexShrink: 0,
            }}
          >
            <BannerIcon size={18} />
          </span>
          <div>
            <strong style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block' }}>
              {label(bannerConfig.labelVi, bannerConfig.labelEn)}
            </strong>
            <span style={{ fontSize: '12.5px', color: 'var(--color-muted)' }}>
              {label(bannerConfig.hintVi, bannerConfig.hintEn)}
            </span>
          </div>
        </div>

        {isAdmin && (pendingReviewCount > 0 || pendingEditRequestCount > 0) && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {pendingReviewCount > 0 && statusFilter !== 'IN_REVIEW' && (
              <button
                type="button"
                className="button secondary"
                style={{ ...actionBtnBase, height: '34px', minHeight: '34px', padding: '0 12px', background: '#eff6ff', borderColor: '#93c5fd', color: '#1d4ed8' }}
                onClick={() => setStatusFilter('IN_REVIEW')}
              >
                <Clock size={14} />
                <span>{label(`${pendingReviewCount} bài viết chờ duyệt`, `${pendingReviewCount} pending review`)}</span>
              </button>
            )}
            {pendingEditRequestCount > 0 && statusFilter !== 'PUBLISHED' && (
              <button
                type="button"
                className="button secondary"
                style={{ ...actionBtnBase, height: '34px', minHeight: '34px', padding: '0 12px', ...tone.orange }}
                onClick={() => setStatusFilter('PUBLISHED')}
              >
                <Pencil size={14} />
                <span>{label(`${pendingEditRequestCount} yêu cầu sửa bài`, `${pendingEditRequestCount} edit request(s)`)}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="admin-card" style={{ marginBottom: '24px', padding: '18px 22px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder={label('Tìm theo tiêu đề bài viết hoặc tác giả...', 'Search by title or author...')}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <HolaNativeSelect fullWidth={false} value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
            <option value="all">{label('Tất cả danh mục', 'All categories')}</option>
            {categories.map(c => (
              <option key={c.id} value={c.slug || c.id}>
                {c.name}
              </option>
            ))}
          </HolaNativeSelect>

          <HolaNativeSelect fullWidth={false} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="all">{label('Tất cả trạng thái', 'All statuses')}</option>
            <option value="IN_REVIEW">{label('Chờ Admin duyệt (IN_REVIEW)', 'Pending Review (IN_REVIEW)')}</option>
            <option value="DRAFT">{label('Bản nháp (DRAFT)', 'Draft (DRAFT)')}</option>
            <option value="REJECTED">{label('Cần chỉnh sửa (REJECTED)', 'Needs Revision (REJECTED)')}</option>
            <option value="PUBLISHED">{label('Đã xuất bản (PUBLISHED)', 'Published (PUBLISHED)')}</option>
            <option value="ARCHIVED">{label('Lưu trữ (ARCHIVED)', 'Archived (ARCHIVED)')}</option>
          </HolaNativeSelect>

          {(search || categoryFilter !== 'all' || statusFilter !== 'all') && (
            <button
              className="button secondary"
              style={{ fontSize: '12px', minHeight: '40px', height: '40px', padding: '0 14px', whiteSpace: 'nowrap' }}
              onClick={() => { setSearch(''); setCategoryFilter('all'); setStatusFilter('all'); setCurrentPage(1); }}
            >
              <span>{label('Đặt lại', 'Reset')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Articles Table */}
      <div className="admin-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="admin-table" style={{ width: '100%', minWidth: '1060px', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: '32%', paddingLeft: '20px' }}>
                {label('Bài viết & Tác giả', 'Article & Author')}
              </th>
              <th style={{ ...thStyle, width: '14%' }}>
                {label('Danh mục', 'Category')}
              </th>
              <th style={{ ...thStyle, width: '12%' }}>
                {label('Vùng miền / Điểm đến', 'Region / Location')}
              </th>
              <th style={{ ...thStyle, width: '9%', textAlign: 'center' }}>
                {label('Lượt xem', 'Views')}
              </th>
              <th style={{ ...thStyle, width: '11%', textAlign: 'center' }}>
                {label('Trạng thái', 'Status')}
              </th>
              <th style={{ ...thStyle, width: '22%', minWidth: '255px', textAlign: 'right', paddingRight: '20px' }}>
                {label('Thao tác', 'Actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: 'var(--color-muted)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: 'var(--color-red-hover)' }}>
                    <Loader2 className="animate-spin" size={20} />
                    <span>{label('Đang tải danh sách bài viết...', 'Loading culture articles...')}</span>
                  </div>
                </td>
              </tr>
            ) : filteredArticles.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: 'var(--color-muted)' }}>
                  {label('Không tìm thấy bài viết văn hóa nào phù hợp với bộ lọc.', 'No matching culture articles found.')}
                </td>
              </tr>
            ) : (
              pagedArticles.map(article => {
                const viewsCount = article.views || 0;
                const isBusy = busyId === article.id;
                const ownsArticle = !article.createdBy || String(article.createdBy) === String(user?.userId ?? user?.id);
                const creatorEditable = canCreate && ownsArticle && ['DRAFT', 'REJECTED'].includes(article.status);
                const editPending = article.editRequestStatus === 'PENDING';

                return (
                  <tr key={article.id}>
                    <td style={{ ...tdStyle, paddingLeft: '20px' }}>
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <ContentImage
                          src={article.coverImage}
                          alt={article.title}
                          style={{ width: '56px', height: '42px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: 'block', color: 'var(--color-ink)', fontSize: '14px', lineHeight: 1.35, marginBottom: '2px' }}>
                            <BilingualText vi={article.titleVi || article.title} en={article.titleEn || article.title} />
                          </strong>
                          <span style={{ fontSize: '12px', color: 'var(--color-forest)', display: 'block' }}>
                            {label('Bởi:', 'By:')} <strong>{article.author}</strong>
                            {(article.publishedDate || article.publishedAt) && <> • {label('Ngày:', 'Date:')} {article.publishedDate || article.publishedAt}</>}
                          </span>
                          {article.status === 'REJECTED' && article.reviewNote && (
                            <span style={{ fontSize: '11.5px', color: '#b91c1c', marginTop: '4px', display: 'block', lineHeight: 1.35 }}>
                              {label('Phản hồi Admin: ', 'Admin note: ')}{article.reviewNote}
                            </span>
                          )}
                          {article.status === 'PUBLISHED' && editPending && (
                            <span style={{ fontSize: '11.5px', color: '#c2410c', marginTop: '4px', display: 'block', lineHeight: 1.35 }}>
                              {label('Yêu cầu sửa: ', 'Edit request: ')}{article.editRequestReason}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          color: 'var(--color-ink)',
                          background: '#fff7ed',
                          padding: '4px 9px',
                          borderRadius: '6px',
                          border: '1px solid #ffedd5',
                        }}
                      >
                        {article.categoryNameVi || article.categoryName}
                      </span>
                    </td>

                    <td style={tdStyle}>
                      <span style={{ fontSize: '13px', color: 'var(--color-ink)', fontWeight: 500 }}>
                        📍 {article.destinationName || article.destination || article.region}
                      </span>
                    </td>

                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '4px',
                          height: '28px',
                          padding: '0 11px',
                          borderRadius: '999px',
                          background: viewsCount > 0 ? '#eff6ff' : '#f1f5f9',
                          color: viewsCount > 0 ? '#1d4ed8' : '#475569',
                          border: viewsCount > 0 ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                          fontSize: '12px',
                          fontWeight: 700,
                          lineHeight: 1,
                        }}
                      >
                        <span>{viewsCount.toLocaleString()}</span>
                        <span>{label('lượt', viewsCount === 1 ? 'view' : 'views')}</span>
                      </span>
                    </td>

                    <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                        {getStatusBadge(article.status)}
                        <EditRequestStatusBadge item={article} />
                      </div>
                    </td>

                    <td style={{ ...tdStyle, textAlign: 'right', paddingRight: '20px', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px', flexWrap: 'nowrap' }}>
                        {/* Content Creator actions */}
                        {creatorEditable && (
                          <>
                            <button
                              type="button"
                              className="button secondary"
                              disabled={isBusy}
                              style={{ ...actionBtnBase, ...tone.blue }}
                              title={label('Gửi bài viết cho Admin kiểm duyệt', 'Submit article to Admin for review')}
                              onClick={() => handleSubmitForReview(article)}
                            >
                              <Send size={13} strokeWidth={2.2} />
                              <span>{label('Gửi duyệt', 'Submit')}</span>
                            </button>
                            <Link
                              to={`${cultureBasePath}/${article.id}`}
                              className="button secondary"
                              style={{ ...actionBtnBase, ...tone.neutral }}
                              title={label('Chỉnh sửa bài viết', 'Edit article')}
                            >
                              <Pencil size={13} strokeWidth={2.1} />
                              <span>{label('Sửa', 'Edit')}</span>
                            </Link>
                          </>
                        )}

                        {canCreate && ownsArticle && article.status === 'IN_REVIEW' && (
                          <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy}
                            style={{ ...actionBtnBase, ...tone.muted }}
                            title={label('Rút lại yêu cầu duyệt', 'Withdraw review request')}
                            onClick={() => handleWithdraw(article)}
                          >
                            <RotateCcw size={13} strokeWidth={2.2} />
                            <span>{label('Rút lại', 'Withdraw')}</span>
                          </button>
                        )}

                        {canCreate && !creatorEditable && article.status === 'PUBLISHED' && ownsArticle && (
                          <Link
                            to={`${cultureBasePath}/${article.id}`}
                            className="button secondary"
                            style={{ ...actionBtnBase, ...tone.orange }}
                            title={label('Gửi yêu cầu mở chỉnh sửa cho Admin', 'Request edit access from Admin')}
                          >
                            <Pencil size={13} strokeWidth={2.1} />
                            <span>{editPending ? label('Chờ duyệt sửa', 'Edit pending') : label('Sửa', 'Edit')}</span>
                          </Link>
                        )}

                        {canCreate && !creatorEditable && !(article.status === 'PUBLISHED' && ownsArticle) && (
                          <Link
                            to={`${cultureBasePath}/${article.id}`}
                            className="button secondary"
                            style={{ ...actionBtnBase, ...tone.neutral }}
                            title={label('Xem chi tiết bài viết', 'View article details')}
                          >
                            <Eye size={13} strokeWidth={2.1} />
                            <span>{label('Xem', 'View')}</span>
                          </Link>
                        )}

                        {/* Admin review & governance actions */}
                        {isAdmin && article.status === 'IN_REVIEW' && (
                          <>
                            <button
                              type="button"
                              className="button secondary"
                              disabled={isBusy}
                              style={{ ...actionBtnBase, ...tone.green }}
                              title={label('Phê duyệt và xuất bản bài viết', 'Approve and publish article')}
                              onClick={() => handleQuickApprove(article)}
                            >
                              <Check size={13} strokeWidth={2.4} />
                              <span>{label('Duyệt', 'Approve')}</span>
                            </button>
                            <Link
                              to={`${cultureBasePath}/${article.id}`}
                              className="button secondary"
                              style={{ ...actionBtnBase, ...tone.blue }}
                              title={label('Mở trang kiểm duyệt chi tiết & phản hồi', 'Open detailed review & feedback')}
                            >
                              <ShieldCheck size={13} strokeWidth={2.2} />
                              <span>{label('Kiểm duyệt', 'Review')}</span>
                            </Link>
                          </>
                        )}

                        {isAdmin && article.status !== 'IN_REVIEW' && (
                          <Link
                            to={`${cultureBasePath}/${article.id}`}
                            className="button secondary"
                            style={{ ...actionBtnBase, ...(editPending ? tone.blue : tone.neutral) }}
                            title={label('Xem nội dung bài viết', 'Inspect article content')}
                          >
                            <Eye size={13} strokeWidth={2.1} />
                            <span>{editPending ? label('Duyệt yêu cầu sửa', 'Review edit request') : label('Xem', 'View')}</span>
                          </Link>
                        )}

                        {isAdmin && article.status === 'PUBLISHED' && (
                          <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy}
                            style={{ ...actionBtnBase, ...tone.orange }}
                            title={label('Đưa bài viết vào lưu trữ', 'Archive article')}
                            onClick={() => handleArchive(article)}
                          >
                            <Archive size={13} strokeWidth={2.1} />
                            <span>{label('Lưu trữ', 'Archive')}</span>
                          </button>
                        )}

                        {isAdmin && article.status === 'ARCHIVED' && (
                          <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy}
                            style={{ ...actionBtnBase, ...tone.green }}
                            title={label('Khôi phục bài viết', 'Restore article')}
                            onClick={() => handleRestore(article)}
                          >
                            <RotateCcw size={13} strokeWidth={2.2} />
                            <span>{label('Khôi phục', 'Restore')}</span>
                          </button>
                        )}

                        {article.status === 'PUBLISHED' && (
                          <Link
                            to={`/culture/${article.id}`}
                            target="_blank"
                            className="button secondary"
                            style={{ ...actionBtnBase, ...tone.teal }}
                            title={label('Xem trực tiếp trên giao diện học viên', 'View live as learner')}
                          >
                            <ExternalLink size={13} strokeWidth={2.2} />
                            <span>{label('Trang học viên', 'Live')}</span>
                          </Link>
                        )}

                        {creatorEditable && (
                          <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy}
                            style={{ ...actionBtnBase, width: '32px', minWidth: '32px', padding: 0, ...tone.red }}
                            title={label('Lưu trữ bài viết', 'Archive article')}
                            onClick={() => handleArchive(article)}
                          >
                            <Trash2 size={14} strokeWidth={2.1} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {!isLoading && filteredArticles.length > 0 && (
          <AdminPagination
            currentPage={safePage}
            pageSize={pageSize}
            totalItems={filteredArticles.length}
            onPageChange={setCurrentPage}
          />
        )}
      </div>
    </div>
  );
}
