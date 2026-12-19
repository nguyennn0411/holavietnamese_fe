/**
 * Trang danh sách kịch bản AI cho quản trị/người soạn: lọc, duyệt, bật/tắt.
 */
import { BilingualText, bilingualLabel, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { backOfficeCultureAiService } from '@/features/ai/api/backOfficeCultureAiService';
import { toast } from 'sonner';
import { AlertCircle, Archive, Check, Clock, Eye, Layers, Pencil, Play, RotateCcw, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { useConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { AdminPagination } from '@/shared/components/common/AdminPagination';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
import { EditRequestStatusBadge } from '@/shared/components/management/PublishedEditRequestModal';

// Nhãn chủ đề, độ khó và banner trạng thái.
const TOPIC_MAP = {
  dining: { vi: 'Ẩm thực & Quán xá', en: 'Dining & Street Food' },
  shopping: { vi: 'Mua sắm & Mặc cả', en: 'Shopping & Bargaining' },
  travel: { vi: 'Di chuyển & Du lịch', en: 'Travel & Transport' },
  hospitality: { vi: 'Khách sạn & Nghỉ dưỡng', en: 'Hotels & Hospitality' },
  social: { vi: 'Gia đình & Bạn bè', en: 'Family & Social' },
  work: { vi: 'Giao tiếp công sở', en: 'Workplace Communication' },
};

const DIFFICULTY_MAP = {
  'Dễ': { vi: 'Dễ', en: 'Easy' },
  'Dễ - Trung bình': { vi: 'Dễ - Trung bình', en: 'Easy - Medium' },
  'Trung bình': { vi: 'Trung bình', en: 'Medium' },
  'Nâng cao': { vi: 'Nâng cao', en: 'Advanced' },
  'Thử thách': { vi: 'Thử thách', en: 'Challenging' },
};

const STATUS_BANNER_CONFIG = {
  all: {
    labelVi: 'Tất cả kịch bản AI',
    labelEn: 'All AI Scenarios',
    icon: Layers,
    hintVi: 'Hiển thị danh sách kịch bản nhập vai AI ở mọi trạng thái kiểm duyệt.',
    hintEn: 'Displaying roleplay scenarios across all workflow statuses.',
  },
  REVIEW: {
    labelVi: 'Chờ Admin duyệt',
    labelEn: 'Pending Review',
    icon: Clock,
    hintVi: 'Các kịch bản do Content Creator thiết kế và gửi lên đang chờ Admin phê duyệt.',
    hintEn: 'Scenarios authored and submitted by Content Creators awaiting Admin approval.',
  },
  DRAFT: {
    labelVi: 'Bản nháp',
    labelEn: 'Draft Scenarios',
    icon: Pencil,
    hintVi: 'Các kịch bản đang trong quá trình thiết kế, chưa gửi yêu cầu kiểm duyệt.',
    hintEn: 'Scenarios currently being designed, not yet submitted for review.',
  },
  REJECTED: {
    labelVi: 'Cần chỉnh sửa',
    labelEn: 'Needs Revision',
    icon: AlertCircle,
    hintVi: 'Các kịch bản cần Content Creator chỉnh sửa theo nhận xét của Admin rồi gửi duyệt lại.',
    hintEn: 'Scenarios requiring revisions from Content Creators based on Admin feedback.',
  },
  ACTIVE: {
    labelVi: 'Đã xuất bản',
    labelEn: 'Published Scenarios',
    icon: Check,
    hintVi: 'Các kịch bản đã được Admin phê duyệt và đang mở công khai cho học viên luyện tập.',
    hintEn: 'Approved scenarios currently live for learners.',
  },
  ARCHIVED: {
    labelVi: 'Lưu trữ',
    labelEn: 'Archived Scenarios',
    icon: Archive,
    hintVi: 'Các kịch bản đã tạm ngưng hiển thị với học viên và đưa vào kho lưu trữ.',
    hintEn: 'Scenarios paused and moved to the archive.',
  },
};

// Trang danh sách.
export function AiScenariosManagementPage() {
  const { isAdmin, isContentCreator, user } = useAuth();
  const canCreate = isContentCreator && !isAdmin;
  const basePath = isAdmin ? '/admin/ai-scenarios' : '/content/ai-scenarios';

  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const { confirm, confirmationDialog } = useConfirmDialog();
  const label = useBilingualLabel();

  useEffect(() => {
    backOfficeCultureAiService
      .listScenarioRecords()
      .then(setScenarios)
      .catch(error => toast.error(error.message))
      .finally(() => setLoading(false));

    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      backOfficeCultureAiService.listScenarioRecords().then(setScenarios).catch(() => {});
    };
    const timer = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, topicFilter, levelFilter, statusFilter]);

  const pendingReviewCount = scenarios.filter(sc => sc.status === 'REVIEW').length;

  const filteredScenarios = scenarios.filter(sc => {
    const q = search.trim().toLowerCase();
    return (
      (!q || `${sc.title} ${sc.destination || ''}`.toLowerCase().includes(q)) &&
      (topicFilter === 'all' || sc.topic === topicFilter) &&
      (levelFilter === 'all' || sc.level === levelFilter) &&
      (statusFilter === 'all' || sc.status === statusFilter)
    );
  });

  const handleSubmitForReview = async (sc) => {
    setBusyId(sc.id);
    try {
      const updated = await backOfficeCultureAiService.submitScenarioRecord(sc.id);
      setScenarios(prev => prev.map(item => (item.id === sc.id ? updated : item)));
      toast.success(
        bilingualLabel(
          `Đã gửi kịch bản “${sc.title}” cho Admin kiểm duyệt.`,
          `Submitted scenario “${sc.title}” for Admin review.`,
        ),
      );
    } catch (error) {
      toast.error(
        error?.message ||
          bilingualLabel('Không thể gửi kiểm duyệt kịch bản.', 'Failed to submit scenario for review.'),
      );
    } finally {
      setBusyId('');
    }
  };

  const handleQuickApprove = async (sc) => {
    const accepted = await confirm({
      title: bilingualLabel('Phê duyệt & xuất bản kịch bản AI?', 'Approve & publish AI scenario?'),
      description: bilingualLabel(
        `Kịch bản “${sc.title}” sẽ được xuất bản công khai cho học viên luyện tập.`,
        `Scenario “${sc.title}” will be published live for learners.`,
      ),
      confirmLabel: bilingualLabel('Phê duyệt & xuất bản', 'Approve & publish'),
    });
    if (!accepted) return;
    setBusyId(sc.id);
    try {
      const updated = await backOfficeCultureAiService.reviewScenarioRecord(sc.id, 'APPROVE', '');
      setScenarios(prev => prev.map(item => (item.id === sc.id ? updated : item)));
      toast.success(
        bilingualLabel(
          `Đã phê duyệt và xuất bản kịch bản “${sc.title}”.`,
          `Approved and published scenario “${sc.title}”.`,
        ),
      );
    } catch (error) {
      toast.error(
        error?.message ||
          bilingualLabel('Không thể phê duyệt kịch bản.', 'Failed to approve scenario.'),
      );
    } finally {
      setBusyId('');
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    setBusyId(id);
    try {
      const updated = await backOfficeCultureAiService.updateScenarioRecordStatus(id, newStatus);
      backOfficeCultureAiService.updateScenarioStatus(id, newStatus);
      setScenarios(prev => prev.map(sc => (sc.id === id ? (updated || { ...sc, status: newStatus }) : sc)));
      toast.success(
        bilingualLabel(
          newStatus === 'ARCHIVED' ? 'Đã đưa kịch bản vào lưu trữ.' : 'Đã khôi phục xuất bản kịch bản.',
          newStatus === 'ARCHIVED' ? 'Scenario moved to archive.' : 'Scenario restored to published.',
        ),
      );
    } catch (error) {
      toast.error(
        error?.message ||
          bilingualLabel('Không thể cập nhật trạng thái kịch bản.', 'Failed to update scenario status.'),
      );
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (id, title) => {
    const accepted = await confirm({
      title: bilingualLabel('Xóa kịch bản AI?', 'Delete AI scenario?'),
      description: bilingualLabel(
        `Kịch bản “${title}” sẽ bị xóa và không thể khôi phục.`,
        `Scenario “${title}” will be deleted and cannot be recovered.`,
      ),
      confirmLabel: bilingualLabel('Xóa kịch bản', 'Delete scenario'),
    });
    if (!accepted) return;
    setBusyId(id);
    try {
      await backOfficeCultureAiService.deleteScenarioRecord(id);
      backOfficeCultureAiService.deleteScenario(id);
      setScenarios(prev => prev.filter(sc => sc.id !== id));
      toast.success(bilingualLabel('Đã xóa kịch bản.', 'Scenario deleted.'));
    } catch (error) {
      toast.error(
        error?.message ||
          bilingualLabel('Không thể xóa kịch bản. Vui lòng thử lại.', 'Failed to delete scenario. Please try again.'),
      );
    } finally {
      setBusyId('');
    }
  };

  const getStatusBadge = status => {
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

    switch (status) {
      case 'ACTIVE':
        return (
          <span style={{ ...baseStyle, background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
            <span>{label('Đã xuất bản', 'Published')}</span>
          </span>
        );
      case 'REVIEW':
        return (
          <span style={{ ...baseStyle, background: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#2563eb', display: 'inline-block' }} />
            <span>{label('Chờ Admin duyệt', 'Pending Review')}</span>
          </span>
        );
      case 'REJECTED':
        return (
          <span style={{ ...baseStyle, background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#dc2626', display: 'inline-block' }} />
            <span>{label('Cần chỉnh sửa', 'Needs Revision')}</span>
          </span>
        );
      case 'DRAFT':
        return (
          <span style={{ ...baseStyle, background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#d97706', display: 'inline-block' }} />
            <span>{label('Bản nháp', 'Draft')}</span>
          </span>
        );
      case 'ARCHIVED':
        return (
          <span style={{ ...baseStyle, background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#64748b', display: 'inline-block' }} />
            <span>{label('Lưu trữ', 'Archived')}</span>
          </span>
        );
      default:
        return (
          <span style={{ ...baseStyle, background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }}>
            <span>{status}</span>
          </span>
        );
    }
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

  const bannerConfig = STATUS_BANNER_CONFIG[statusFilter] || STATUS_BANNER_CONFIG.all;
  const BannerIcon = bannerConfig.icon;
  const totalPages = Math.max(1, Math.ceil(filteredScenarios.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedScenarios = filteredScenarios.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="admin-content">
      {confirmationDialog}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '22px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--color-red-hover)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            <BilingualText
              vi={isAdmin ? 'KIỂM DUYỆT NỘI DUNG AI' : 'THIẾT KẾ KỊCH BẢN & AI PROMPT'}
              en={isAdmin ? 'AI SCENARIO GOVERNANCE' : 'ROLEPLAY AND AI PROMPT DESIGN'}
            />
          </span>
          <h1 style={{ margin: '4px 0 6px 0', fontSize: '32px' }}>
            <BilingualText
              vi={isAdmin ? 'Kiểm duyệt kịch bản AI' : 'Thiết kế kịch bản AI'}
              en={isAdmin ? 'Review AI Scenarios' : 'Author AI Scenarios'}
            />
          </h1>
          <p style={{ margin: 0, color: 'var(--color-forest)', fontSize: '14px' }}>
            <BilingualText
              vi={
                isAdmin
                  ? 'Xem và kiểm duyệt kịch bản AI do Content Creator thiết kế và gửi lên.'
                  : 'Tạo, chỉnh sửa kịch bản nhập vai giao tiếp thực tế và gửi cho Admin kiểm duyệt.'
              }
              en={
                isAdmin
                  ? 'Inspect and approve or request revisions on AI scenarios submitted by Content Creators.'
                  : 'Create and edit real-life roleplay scenarios and submit them to Admin for approval.'
              }
            />
          </p>
        </div>

        {canCreate && (
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Link
              to="/content/ai-scenarios/new?mode=import"
              className="button secondary"
              style={{ fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px' }}
            >
              <span>{label('Import từ Excel', 'Import from Excel')}</span>
            </Link>
            <Link
              to="/content/ai-scenarios/new"
              className="button"
              style={{ fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px' }}
            >
              <span>{label('+ Tạo kịch bản mới', '+ Create new scenario')}</span>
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
          background: statusFilter === 'REVIEW' ? '#eff6ff' : '#fffaf5',
          border: statusFilter === 'REVIEW' ? '1px solid #bfdbfe' : '1px solid #fed7aa',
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
              background: statusFilter === 'REVIEW' ? '#dbeafe' : '#ffedd5',
              color: statusFilter === 'REVIEW' ? '#1d4ed8' : '#c2410c',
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

        {isAdmin && pendingReviewCount > 0 && statusFilter !== 'REVIEW' && (
          <button
            type="button"
            className="button secondary"
            style={{
              ...actionBtnBase,
              height: '34px',
              minHeight: '34px',
              padding: '0 12px',
              background: '#eff6ff',
              borderColor: '#93c5fd',
              color: '#1d4ed8',
            }}
            onClick={() => setStatusFilter('REVIEW')}
          >
            <Clock size={14} />
            <span>{label(`${pendingReviewCount} kịch bản chờ duyệt`, `${pendingReviewCount} pending review`)}</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="admin-card" style={{ marginBottom: '24px', padding: '18px 22px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '12px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder={label('Tìm theo tên kịch bản, địa điểm...', 'Search by scenario title, location...')}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <HolaNativeSelect fullWidth={false} value={topicFilter} onChange={e => setTopicFilter(e.target.value)}>
            <option value="all">{label('Tất cả chủ đề', 'All topics')}</option>
            <option value="dining">{label('Ẩm thực & Quán xá', 'Dining & Street Food')}</option>
            <option value="shopping">{label('Mua sắm & Mặc cả', 'Shopping & Bargaining')}</option>
            <option value="travel">{label('Di chuyển & Du lịch', 'Travel & Transport')}</option>
            <option value="hospitality">{label('Khách sạn & Nghỉ dưỡng', 'Hotels & Hospitality')}</option>
            <option value="social">{label('Gia đình & Bạn bè', 'Family & Social')}</option>
            <option value="work">{label('Giao tiếp công sở', 'Workplace Communication')}</option>
          </HolaNativeSelect>

          <HolaNativeSelect fullWidth={false} value={levelFilter} onChange={e => setLevelFilter(e.target.value)}>
            <option value="all">{label('Tất cả trình độ', 'All levels')}</option>
            <option value="A1">{label('A1 - Sơ cấp 1', 'A1 - Beginner 1')}</option>
            <option value="A2">{label('A2 - Sơ cấp 2', 'A2 - Elementary 2')}</option>
            <option value="B1">{label('B1 - Trung cấp 1', 'B1 - Intermediate 1')}</option>
            <option value="B2">{label('B2 - Trung cấp 2', 'B2 - Upper Intermediate 2')}</option>
            <option value="C1">{label('C1 - Nâng cao', 'C1 - Advanced')}</option>
          </HolaNativeSelect>

          <HolaNativeSelect fullWidth={false} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="all">{label('Tất cả trạng thái', 'All statuses')}</option>
            <option value="REVIEW">{label('Chờ Admin duyệt (REVIEW)', 'Pending Review (REVIEW)')}</option>
            <option value="DRAFT">{label('Bản nháp (DRAFT)', 'Draft (DRAFT)')}</option>
            <option value="REJECTED">{label('Cần chỉnh sửa (REJECTED)', 'Needs Revision (REJECTED)')}</option>
            <option value="ACTIVE">{label('Đã xuất bản (ACTIVE)', 'Published (ACTIVE)')}</option>
            <option value="ARCHIVED">{label('Lưu trữ (ARCHIVED)', 'Archived (ARCHIVED)')}</option>
          </HolaNativeSelect>

          {(search || topicFilter !== 'all' || levelFilter !== 'all' || statusFilter !== 'all') && (
            <button
              className="button secondary"
              style={{ fontSize: '12px', minHeight: '40px', height: '40px', padding: '0 14px', whiteSpace: 'nowrap' }}
              onClick={() => {
                setSearch('');
                setTopicFilter('all');
                setLevelFilter('all');
                setStatusFilter('all');
                setCurrentPage(1);
              }}
            >
              <span>{label('Đặt lại', 'Reset')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Scenarios Table */}
      <div className="admin-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="admin-table" style={{ width: '100%', minWidth: '1060px', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: '24%', paddingLeft: '20px' }}>
                {label('Kịch bản & Bối cảnh', 'Scenario and Context')}
              </th>
              <th style={{ ...thStyle, width: '20%' }}>
                {label('Nhân vật AI', 'AI Character')}
              </th>
              <th style={{ ...thStyle, width: '7%', textAlign: 'center' }}>
                {label('Trình độ', 'Level')}
              </th>
              <th style={{ ...thStyle, width: '11%' }}>
                {label('Địa điểm', 'Location')}
              </th>
              <th style={{ ...thStyle, width: '9%', textAlign: 'center' }}>
                {label('Hoàn thành', 'Completions')}
              </th>
              <th style={{ ...thStyle, width: '11%', textAlign: 'center' }}>
                {label('Trạng thái', 'Status')}
              </th>
              <th style={{ ...thStyle, width: '18%', minWidth: '255px', textAlign: 'right', paddingRight: '20px' }}>
                {label('Thao tác', 'Actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--color-muted)' }}>
                  {label('Đang tải danh sách kịch bản AI...', 'Loading AI scenarios...')}
                </td>
              </tr>
            ) : filteredScenarios.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--color-muted)' }}>
                  {label('Không tìm thấy kịch bản AI nào phù hợp.', 'No matching AI scenarios found.')}
                </td>
              </tr>
            ) : (
              pagedScenarios.map(sc => {
                const count = sc.completionsCount || 0;
                const topicObj = TOPIC_MAP[sc.topic];
                const topicDisplay = topicObj ? label(topicObj.vi, topicObj.en) : (sc.topicName || sc.topic);
                const diffObj = DIFFICULTY_MAP[sc.difficulty];
                const diffDisplay = diffObj ? label(diffObj.vi, diffObj.en) : sc.difficulty;
                const isBusy = busyId === sc.id;
                const ownsScenario = !sc.createdBy || String(sc.createdBy) === String(user?.userId ?? user?.id);
                const creatorEditable = canCreate && ownsScenario && ['DRAFT', 'REJECTED'].includes(sc.status);

                return (
                  <tr key={sc.id}>
                    <td style={{ ...tdStyle, paddingLeft: '20px' }}>
                      <div>
                        <strong style={{ fontSize: '14px', color: 'var(--color-ink)', display: 'block', marginBottom: '4px', lineHeight: 1.35 }}>
                          {sc.title}
                        </strong>
                        <span style={{ fontSize: '12px', color: 'var(--color-forest)', fontWeight: 500, display: 'block' }}>
                          {topicDisplay} • {diffDisplay}
                        </span>
                        {sc.status === 'REJECTED' && sc.reviewNote && (
                          <span style={{ fontSize: '11.5px', color: '#b91c1c', marginTop: '4px', display: 'block', lineHeight: 1.35 }}>
                            {label('Phản hồi Admin: ', 'Admin note: ')}{sc.reviewNote}
                          </span>
                        )}
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <span
                          style={{
                            fontSize: '19px',
                            width: '34px',
                            height: '34px',
                            borderRadius: '9px',
                            background: '#fff7ed',
                            border: '1px solid #ffedd5',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {sc.aiRole?.avatar || '🤖'}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ fontSize: '13px', color: 'var(--color-ink)', display: 'block', marginBottom: '2px', lineHeight: 1.3 }}>
                            {sc.aiRole?.name}
                          </strong>
                          <span style={{ fontSize: '11.5px', color: 'var(--color-forest)', display: 'block', lineHeight: 1.35 }}>
                            {sc.aiRole?.role}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          height: '24px',
                          padding: '0 9px',
                          borderRadius: '6px',
                          background: 'var(--color-red-hover)',
                          color: 'var(--color-surface)',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          letterSpacing: '0.02em',
                        }}
                      >
                        {sc.level}
                      </span>
                    </td>

                    <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                      <span style={{ fontSize: '13px', color: 'var(--color-ink)', fontWeight: 500 }}>
                        📍 {sc.destination}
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
                          background: count > 0 ? '#eff6ff' : '#f1f5f9',
                          color: count > 0 ? '#1d4ed8' : '#475569',
                          border: count > 0 ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                          fontSize: '12px',
                          fontWeight: 700,
                          lineHeight: 1,
                        }}
                      >
                        <span>{count}</span>
                        <span>{label('lượt', count === 1 ? 'time' : 'times')}</span>
                      </span>
                    </td>

                    <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                        {getStatusBadge(sc.status)}
                        <EditRequestStatusBadge item={sc} />
                      </div>
                    </td>

                    <td style={{ ...tdStyle, textAlign: 'right', paddingRight: '20px', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px', flexWrap: 'nowrap' }}>
                        {/* Content Creator Actions */}
                        {creatorEditable && (
                          <>
                            <button
                              type="button"
                              className="button secondary"
                              disabled={isBusy}
                              style={{
                                ...actionBtnBase,
                                color: '#1d4ed8',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                              }}
                              title={label('Gửi kịch bản cho Admin kiểm duyệt', 'Submit scenario to Admin for review')}
                              onClick={() => handleSubmitForReview(sc)}
                            >
                              <Send size={13} strokeWidth={2.2} />
                              <span>{label('Gửi duyệt', 'Submit')}</span>
                            </button>

                            <Link
                              to={`${basePath}/${sc.id}`}
                              className="button secondary"
                              style={{
                                ...actionBtnBase,
                                color: '#334155',
                                background: '#ffffff',
                                border: '1px solid #cbd5e1',
                              }}
                              title={label('Chỉnh sửa kịch bản', 'Edit scenario')}
                            >
                              <Pencil size={13} strokeWidth={2.1} />
                              <span>{label('Sửa', 'Edit')}</span>
                            </Link>
                          </>
                        )}

                        {canCreate && !creatorEditable && sc.status === 'ACTIVE' && ownsScenario && (
                          <Link
                            to={`${basePath}/${sc.id}`}
                            className="button secondary"
                            style={{
                              ...actionBtnBase,
                              color: '#c2410c',
                              background: '#fff7ed',
                              border: '1px solid #fed7aa',
                            }}
                            title={label('Gửi yêu cầu mở chỉnh sửa cho Admin', 'Request edit access from Admin')}
                          >
                            <Pencil size={13} strokeWidth={2.1} />
                            <span>
                              {sc.editRequestStatus === 'PENDING'
                                ? label('Chờ duyệt sửa', 'Edit pending')
                                : label('Sửa', 'Edit')}
                            </span>
                          </Link>
                        )}

                        {canCreate && !creatorEditable && !(sc.status === 'ACTIVE' && ownsScenario) && (
                          <Link
                            to={`${basePath}/${sc.id}`}
                            className="button secondary"
                            style={{
                              ...actionBtnBase,
                              color: '#334155',
                              background: '#ffffff',
                              border: '1px solid #cbd5e1',
                            }}
                            title={label('Xem chi tiết kịch bản', 'View scenario details')}
                          >
                            <Eye size={13} strokeWidth={2.1} />
                            <span>{label('Xem', 'View')}</span>
                          </Link>
                        )}

                        {/* Admin Review & Governance Actions */}
                        {isAdmin && sc.status === 'REVIEW' && (
                          <>
                            <button
                              type="button"
                              className="button secondary"
                              disabled={isBusy}
                              style={{
                                ...actionBtnBase,
                                color: '#15803d',
                                background: '#f0fdf4',
                                border: '1px solid #bbf7d0',
                              }}
                              title={label('Phê duyệt và xuất bản kịch bản', 'Approve and publish scenario')}
                              onClick={() => handleQuickApprove(sc)}
                            >
                              <Check size={13} strokeWidth={2.4} />
                              <span>{label('Duyệt', 'Approve')}</span>
                            </button>

                            <Link
                              to={`${basePath}/${sc.id}`}
                              className="button secondary"
                              style={{
                                ...actionBtnBase,
                                color: '#1d4ed8',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                              }}
                              title={label('Mở trang kiểm duyệt chi tiết & phản hồi', 'Open detailed review & feedback')}
                            >
                              <ShieldCheck size={13} strokeWidth={2.2} />
                              <span>{label('Kiểm duyệt', 'Review')}</span>
                            </Link>
                          </>
                        )}

                        {isAdmin && sc.status !== 'REVIEW' && (
                          <Link
                            to={`${basePath}/${sc.id}`}
                            className="button secondary"
                            style={{
                              ...actionBtnBase,
                              color: sc.editRequestStatus === 'PENDING' ? '#1d4ed8' : '#334155',
                              background: sc.editRequestStatus === 'PENDING' ? '#eff6ff' : '#ffffff',
                              border: sc.editRequestStatus === 'PENDING' ? '1px solid #bfdbfe' : '1px solid #cbd5e1',
                            }}
                            title={label('Xem nội dung kịch bản', 'Inspect scenario content')}
                          >
                            <Eye size={13} strokeWidth={2.1} />
                            <span>
                              {sc.editRequestStatus === 'PENDING'
                                ? label('Duyệt yêu cầu sửa', 'Review edit request')
                                : label('Xem', 'View')}
                            </span>
                          </Link>
                        )}

                        {isAdmin && sc.status === 'ACTIVE' && (
                          <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy}
                            style={{
                              ...actionBtnBase,
                              color: '#c2410c',
                              background: '#fff7ed',
                              border: '1px solid #fed7aa',
                            }}
                            title={label('Đưa kịch bản vào lưu trữ', 'Archive scenario')}
                            onClick={() => handleStatusChange(sc.id, 'ARCHIVED')}
                          >
                            <Archive size={13} strokeWidth={2.1} />
                            <span>{label('Lưu trữ', 'Archive')}</span>
                          </button>
                        )}

                        {isAdmin && sc.status === 'ARCHIVED' && (
                          <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy}
                            style={{
                              ...actionBtnBase,
                              color: '#15803d',
                              background: '#f0fdf4',
                              border: '1px solid #bbf7d0',
                            }}
                            title={label('Khôi phục xuất bản kịch bản', 'Restore scenario')}
                            onClick={() => handleStatusChange(sc.id, 'ACTIVE')}
                          >
                            <RotateCcw size={13} strokeWidth={2.2} />
                            <span>{label('Khôi phục', 'Restore')}</span>
                          </button>
                        )}

                        <Link
                          to={`/ai-roleplay/${sc.id}`}
                          target="_blank"
                          className="button secondary"
                          style={{
                            ...actionBtnBase,
                            color: '#0f766e',
                            background: '#f0fdfa',
                            border: '1px solid #99f6e4',
                          }}
                          title={label('Thử nghiệm trực tiếp phiên nhập vai', 'Test roleplay session live')}
                        >
                          <Play size={13} strokeWidth={2.2} />
                          <span>{label('Thử', 'Try')}</span>
                        </Link>

                        {(creatorEditable || (isAdmin && sc.status === 'ARCHIVED')) && (
                          <button
                            type="button"
                            className="button secondary"
                            disabled={isBusy}
                            style={{
                              ...actionBtnBase,
                              width: '32px',
                              minWidth: '32px',
                              padding: 0,
                              color: '#dc2626',
                              background: '#fef2f2',
                              border: '1px solid #fecaca',
                            }}
                            title={label('Xóa kịch bản', 'Delete scenario')}
                            onClick={() => handleDelete(sc.id, sc.title)}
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

        {!loading && filteredScenarios.length > 0 && (
          <AdminPagination
            currentPage={safePage}
            pageSize={pageSize}
            totalItems={filteredScenarios.length}
            onPageChange={setCurrentPage}
          />
        )}
      </div>
    </div>
  );
}
