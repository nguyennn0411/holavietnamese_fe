/**
 * Trang quản trị kho từ vựng: lọc, xem, soạn, duyệt hàng loạt.
 */
import { BilingualText, useBilingualLabel, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { useEffect, useState } from 'react';
import { vocabularyManagementService } from '@/features/vocabulary/api/vocabularyManagementService';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { VocabularyManagementModal } from '@/features/vocabulary/components/management/VocabularyManagementModal';
import { VOCABULARY_STATUSES } from '@/features/vocabulary/models/VocabularyManagement';
import { PART_OF_SPEECH_CODES, PARTS_OF_SPEECH, partOfSpeechLabel } from '@/features/vocabulary/models/Dictionary';
import { Breadcrumb, PageHeader } from '@/shared/components/common/Ui';
import { Link, useLocation } from 'react-router-dom';
import { getBackOfficeRoutes, ROUTES } from '@/constants/routes';
import { Plus, Search, X, RotateCcw, Eye, Pencil, Trash2, Check, CheckCheck, RotateCcw as RestoreIcon, Send, MapPin, Upload, Clock } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { canImportVocabulary, canReviewVocabulary, canWriteVocabulary } from '@/utils/permissions/contentAccess';
import { AdminActionButton, AdminActionGroup } from '@/shared/components/common/AdminTableActions';
import { AdminPagination } from '@/shared/components/common/AdminPagination';
import { AdminFilterSelect } from '@/shared/components/common/AdminFilterSelect';
import { AdminStatusBadge } from '@/shared/components/common/AdminStatusBadge';
import { useConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { EditRequestStatusBadge } from '@/shared/components/management/PublishedEditRequestModal';
import '@/features/vocabulary/components/management/vocabulary-management.css';

const emptyFilters = { keyword: '', status: '', editRequestStatus: '', partOfSpeech: '', level: '', topic: '' };
const PAGE_SIZE = 10;

const VOCABULARY_STATUS_DOTS = {
  DRAFT: '#F59E0B',
  PENDING_REVIEW: '#3B82F6',
  PUBLISHED: '#10B981',
  ARCHIVED: '#64748B',
};

export function VocabularyManagementPage() {
  const label = useBilingualLabel();
  const language = useTextLanguage();
  const location = useLocation();
  const managementRoutes = getBackOfficeRoutes(location.pathname);
  const adminArea = location.pathname === ROUTES.ADMIN || location.pathname.startsWith(`${ROUTES.ADMIN}/`);
  const { user } = useAuth();
  const mayWrite = canWriteVocabulary(user);
  const mayImport = canImportVocabulary(user);
  const mayReview = canReviewVocabulary(user);
  const [query, setQuery] = useState(emptyFilters);
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const [pageInfo, setPageInfo] = useState({ totalPages: 0, totalElements: 0 });
  const [revision, setRevision] = useState(0);
  const [resource, setResource] = useState({ data: [], loading: true, error: null });
  const [modal, setModal] = useState(null);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState(null);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const { confirm, confirmationDialog } = useConfirmDialog();
  const reload = () => setRevision((value) => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    setResource((state) => ({ ...state, loading: true, error: null }));
    vocabularyManagementService
      .search({ ...query, page, size: PAGE_SIZE }, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setPageInfo(data);
          setResource({ data: data.content, loading: false, error: null });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResource({ data: [], loading: false, error });
      });
    return () => controller.abort();
  }, [query, revision, page]);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(''), 3000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  const filter = (field, value) => {
    setPage(0);
    setQuery((current) => ({ ...current, [field]: value }));
  };

  const saved = (response) => {
    setMessage(response?.message || bilingualLabel('Đã lưu từ vựng.', 'Vocabulary saved.'));
    setModal(null);
    reload();
  };

  async function transition(item, action) {
    const result =
      action === 'SUBMIT'
        ? await vocabularyManagementService.submitReview(item.id)
        : action === 'ARCHIVE'
        ? await vocabularyManagementService.archive(item.id)
        : action === 'RESTORE'
        ? await vocabularyManagementService.restore(item.id)
        : action === 'REVISE'
        ? await vocabularyManagementService.revise(item.id)
        : await vocabularyManagementService.review(item.id, action);
    setMessage(
      action === 'SUBMIT'
        ? bilingualLabel('Đã gửi từ vựng đi duyệt.', 'Vocabulary submitted for review.')
        : action === 'APPROVE'
        ? bilingualLabel('Đã duyệt và công khai từ vựng.', 'Vocabulary approved and published.')
        : action === 'REJECT'
        ? bilingualLabel('Đã trả từ vựng về bản nháp.', 'Vocabulary returned to draft.')
        : action === 'ARCHIVE'
        ? bilingualLabel('Đã lưu trữ từ vựng.', 'Vocabulary archived.')
        : action === 'RESTORE'
        ? bilingualLabel('Đã khôi phục từ vựng về bản nháp.', 'Vocabulary restored to draft.')
        : bilingualLabel('Đã chuyển từ vựng về bản nháp để chỉnh sửa.', 'Vocabulary returned to draft for revision.')
    );
    reload();
    return result;
  }

  async function approveAllPending() {
    if (
      bulkApproving ||
      !(await confirm({
        title: label('Duyệt toàn bộ từ đang chờ?', 'Approve all pending vocabulary?'),
        description: label(
          'Tất cả từ vựng đang ở trạng thái Chờ duyệt trong hệ thống sẽ được chuyển sang Đã xuất bản. Thao tác áp dụng cho toàn bộ dữ liệu, không chỉ trang hoặc bộ lọc hiện tại.',
          'Every vocabulary entry awaiting review will be published. This applies to all matching records, not only the current page or filter.',
        ),
        confirmLabel: label('Duyệt toàn bộ', 'Approve all'),
        tone: 'warning',
      }))
    ) return;

    setBulkApproving(true);
    setActionError(null);
    try {
      const approved = await vocabularyManagementService.approveAllPending();
      setMessage(
        approved > 0
          ? label(`Đã duyệt và xuất bản ${approved} từ vựng.`, `Approved and published ${approved} vocabulary entries.`)
          : label('Không có từ vựng nào đang chờ duyệt.', 'No vocabulary entries are awaiting review.'),
      );
      setPage(0);
      reload();
    } catch (error) {
      setActionError(error);
    } finally {
      setBulkApproving(false);
    }
  }

  async function submitAllDrafts() {
    if (
      bulkSubmitting ||
      !(await confirm({
        title: label('Gửi duyệt toàn bộ bản nháp?', 'Submit all drafts for review?'),
        description: label(
          'Tất cả từ vựng DRAFT đã có đầy đủ trình độ và chủ đề sẽ được chuyển sang Chờ duyệt. Bản nháp còn thiếu dữ liệu sẽ được giữ lại để sửa.',
          'Every DRAFT vocabulary entry with both level and topic will be moved to Pending review. Incomplete drafts will remain available for editing.',
        ),
        confirmLabel: label('Gửi duyệt toàn bộ', 'Submit all'),
        tone: 'warning',
      }))
    ) return;

    setBulkSubmitting(true);
    setActionError(null);
    try {
      const submitted = await vocabularyManagementService.submitAllDrafts();
      setMessage(
        submitted > 0
          ? label(`Đã gửi duyệt ${submitted} từ vựng.`, `Submitted ${submitted} vocabulary entries for review.`)
          : label('Không có bản nháp hợp lệ để gửi duyệt.', 'No valid drafts are available for review.'),
      );
      setPage(0);
      reload();
    } catch (error) {
      setActionError(error);
    } finally {
      setBulkSubmitting(false);
    }
  }

  const vocabularyStatusOptions = [
    { value: '', label: label('Tất cả trạng thái', 'All statuses'), dotColor: '#94A3B8' },
    ...VOCABULARY_STATUSES.map((st) => ({
      value: st,
      label: label(
        st === 'DRAFT'
          ? 'Bản nháp (DRAFT)'
          : st === 'PENDING_REVIEW'
          ? 'Chờ duyệt (PENDING)'
          : st === 'PUBLISHED'
          ? 'Đã xuất bản (PUBLISHED)'
          : st === 'ARCHIVED'
          ? 'Lưu trữ (ARCHIVED)'
          : st,
        st
      ),
      dotColor: VOCABULARY_STATUS_DOTS[st] || '#94A3B8',
    })),
  ];

  return (
    <div className="vocabulary-management-page">
      <Breadcrumb
        items={[
          {
            label: adminArea ? label('Quản trị', 'Administration') : label('Nội dung', 'Content'),
            to: adminArea ? ROUTES.ADMIN : ROUTES.CONTENT_COURSES,
          },
          { label: label('Từ vựng', 'Vocabulary') },
        ]}
      />
      <PageHeader
        eyebrow={<BilingualText vi="Từ vựng tiếng Việt" en="Vietnamese Vocabulary" />}
        title={<BilingualText vi="Quản lý từ vựng" en="Vocabulary Management" />}
        description={
          <BilingualText
            vi="Quản lý mục từ, nghĩa Việt–Anh và ví dụ song ngữ."
            en="Manage entries, Vietnamese–English definitions, and bilingual examples."
          />
        }
        actions={
          <>
            {mayWrite && (
              <button
                type="button"
                disabled={bulkSubmitting}
                onClick={submitAllDrafts}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px', cursor: 'pointer' }}
              >
                <Send size={16} aria-hidden="true" />
                <BilingualText
                  vi={bulkSubmitting ? 'Đang gửi…' : 'Gửi duyệt toàn bộ'}
                  en={bulkSubmitting ? 'Submitting…' : 'Submit all'}
                />
              </button>
            )}
            {mayReview && (
              <button
                type="button"
                disabled={bulkApproving}
                onClick={approveAllPending}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px', cursor: 'pointer' }}
              >
                <CheckCheck size={16} aria-hidden="true" />
                <BilingualText
                  vi={bulkApproving ? 'Đang duyệt…' : 'Duyệt toàn bộ'}
                  en={bulkApproving ? 'Approving…' : 'Approve all'}
                />
              </button>
            )}
            <Link
              className="button secondary"
              to={managementRoutes.regionalLanguage}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px' }}
            >
              <MapPin size={16} aria-hidden="true" />
              <BilingualText vi="Từ vựng vùng miền" en="Regional vocabulary" />
            </Link>
            {mayImport && (
              <Link
                className="button secondary"
                to={managementRoutes.importData}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px' }}
              >
                <Upload size={16} aria-hidden="true" />
                <BilingualText vi="Nhập dữ liệu" en="Import data" />
              </Link>
            )}
            {mayWrite && (
              <button
                type="button"
                onClick={() => setModal({ mode: 'create' })}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', minHeight: '40px', height: '40px', padding: '0 16px', cursor: 'pointer' }}
              >
                <Plus size={16} aria-hidden="true" />
                <BilingualText vi="Thêm từ vựng" en="Add vocabulary" />
              </button>
            )}
          </>
        }
      />

      {actionError && (
        <div className="error state" role="alert">
          <BilingualText>
            {actionError?.response?.data?.message || actionError?.message || label('Không thể thực hiện thao tác.', 'Unable to complete the action.')}
          </BilingualText>
        </div>
      )}

      {message && (
        <div className="success state" role="status">
          <BilingualText>{message}</BilingualText>
        </div>
      )}

      {/* Filter Toolbar matching the exact ratio & style of AdminUsersPage */}
      <form
        className="admin-card"
        onSubmit={(event) => {
          event.preventDefault();
          filter('keyword', keyword.trim());
        }}
        style={{
          position: 'relative',
          zIndex: 40,
          padding: '14px 18px',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        {/* Search Input on the Left */}
        <div
          style={{
            position: 'relative',
            flex: '1 1 280px',
            maxWidth: '380px',
            minWidth: '220px',
          }}
        >
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#94A3B8',
              pointerEvents: 'none',
            }}
          />
          <input
            aria-label={label("Tìm từ vựng", "Search vocabulary")}
            placeholder={label("Nhập từ vựng, nghĩa tiếng Anh…", "Search word, meaning…")}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            style={{
              width: '100%',
              height: '40px',
              minHeight: '40px',
              maxHeight: '40px',
              padding: '0 36px 0 36px',
              borderRadius: '10px',
              border: '1px solid #E2E8F0',
              background: '#FFFFFF',
              fontSize: '13px',
              color: '#1E293B',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          {keyword && (
            <button className="hola-close-btn hola-close-btn--sm"
              type="button"
              onClick={() => {
                setKeyword('');
                filter('keyword', '');
              }}
              aria-label={label("Xóa tìm kiếm", "Clear search")}
              style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)' }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Part of Speech, Status Dropdown, Search & Reset on the Right */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginLeft: 'auto',
            flexWrap: 'wrap',
          }}
        >
          <AdminFilterSelect
            ariaLabel={label('Từ loại', 'Part of speech')}
            value={query.partOfSpeech}
            options={[
              { value: '', label: label('Tất cả từ loại', 'All parts of speech') },
              ...PART_OF_SPEECH_CODES.map((code) => ({
                value: code,
                label: label(PARTS_OF_SPEECH[code].vi, PARTS_OF_SPEECH[code].en),
              })),
            ]}
            onChange={(val) => filter('partOfSpeech', val)}
            minWidth="175px"
          />

          <AdminFilterSelect
            ariaLabel={label('Trình độ', 'Level')}
            value={query.level}
            options={[
              { value: '', label: label('Tất cả trình độ', 'All levels') },
              ...['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(value => ({ value, label: value })),
            ]}
            onChange={(val) => filter('level', val)}
            minWidth="120px"
          />

          <AdminFilterSelect
            ariaLabel={label('Chủ đề', 'Topic')}
            value={query.topic}
            options={[
              { value: '', label: label('Tất cả chủ đề', 'All topics') },
              ...['FOOD', 'TRAVEL', 'DAILY_LIFE', 'WORK', 'FAMILY', 'CULTURE', 'HISTORY', 'EDUCATION', 'TRANSPORTATION', 'SHOPPING'].map(value => ({ value, label: value })),
            ]}
            onChange={(val) => filter('topic', val)}
            minWidth="160px"
          />

          <AdminFilterSelect
            ariaLabel={label("Trạng thái", "Status")}
            value={query.status}
            options={vocabularyStatusOptions}
            onChange={(val) => filter('status', val)}
            minWidth="190px"
            align="right"
          />

          <button
            type="submit"
            style={{
              height: '40px',
              minHeight: '40px',
              maxHeight: '40px',
              padding: '0 18px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #FF7A00 0%, #EA580C 100%)',
              border: 'none',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(234, 88, 12, 0.25)',
              whiteSpace: 'nowrap',
            }}
          >
            <Search size={15} strokeWidth={2.3} />
            <span><BilingualText>{"Tìm kiếm"}</BilingualText></span>
          </button>

          {mayReview && (
            <button
              type="button"
              onClick={() => {
                setPage(0);
                setQuery((current) => ({
                  ...current,
                  status: current.editRequestStatus === 'PENDING' ? '' : 'PUBLISHED',
                  editRequestStatus: current.editRequestStatus === 'PENDING' ? '' : 'PENDING',
                }));
              }}
              style={{
                height: '40px',
                minHeight: '40px',
                padding: '0 14px',
                borderRadius: '10px',
                border: query.editRequestStatus === 'PENDING' ? '1px solid #2563EB' : '1px solid #CBD5E1',
                background: query.editRequestStatus === 'PENDING' ? '#EFF6FF' : '#FFFFFF',
                color: query.editRequestStatus === 'PENDING' ? '#1D4ED8' : '#334155',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap',
              }}
            >
              <Clock size={14} />
              <span><BilingualText vi="Chờ duyệt chỉnh sửa" en="Pending edit requests" /></span>
            </button>
          )}

          {(keyword || query.status || query.editRequestStatus || query.partOfSpeech || query.level || query.topic) && (
            <button
              type="button"
              onClick={() => {
                setPage(0);
                setKeyword('');
                setQuery({ ...emptyFilters });
              }}
              style={{
                height: '40px',
                minHeight: '40px',
                maxHeight: '40px',
                padding: '0 14px',
                borderRadius: '10px',
                border: '1px solid #E2E8F0',
                background: '#FFFFFF',
                color: '#64748B',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap',
              }}
            >
              <RotateCcw size={14} />
              <span><BilingualText vi="Đặt lại" en="Reset" /></span>
            </button>
          )}
        </div>
      </form>

      <ResourceState resource={{ ...resource, reload }}>
        {(items) =>
          items.length === 0 ? (
            <div className="state">
              <BilingualText>{"Không có từ vựng phù hợp."}</BilingualText>
            </div>
          ) : (
            <div className="admin-card vocabulary-management-table-card">
              <div className="vocabulary-management-table-scroll">
                <table className="admin-table vocabulary-management-table">
                  <colgroup>
                    <col className="vocabulary-management-col-word" />
                    <col className="vocabulary-management-col-type" />
                    <col className="vocabulary-management-col-level" />
                    <col className="vocabulary-management-col-topic" />
                    <col className="vocabulary-management-col-status" />
                    <col className="vocabulary-management-col-actions" />
                  </colgroup>
                <thead>
                  <tr>
                    <th><BilingualText>{"Từ vựng"}</BilingualText></th>
                    <th><BilingualText>{"Từ loại"}</BilingualText></th>
                    <th><BilingualText vi="Trình độ" en="Level" /></th>
                    <th><BilingualText vi="Chủ đề" en="Topic" /></th>
                    <th><BilingualText>{"Trạng thái"}</BilingualText></th>
                    <th style={{ textAlign: 'right' }}><BilingualText>{"Thao tác"}</BilingualText></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.word}</strong>
                        {item.pronunciation && <div className="muted">{item.pronunciation}</div>}
                      </td>
                      <td>{partOfSpeechLabel(item.partOfSpeech, language)}</td>
                      <td>{item.cefrLevel || '—'}</td>
                      <td>{item.topic || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                          <AdminStatusBadge status={item.status} />
                          <EditRequestStatusBadge item={item} />
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <AdminActionGroup>
                          {mayWrite && item.status === 'DRAFT' && (
                            <AdminActionButton tone="submit" icon={Send} onClick={() => transition(item, 'SUBMIT')}>
                              <BilingualText vi="Gửi duyệt" en="Submit" />
                            </AdminActionButton>
                          )}
                          {mayWrite && !mayReview && (
                            <AdminActionButton
                              tone="neutral"
                              icon={Pencil}
                              title={item.status === 'DRAFT'
                                ? label('Chỉnh sửa từ vựng', 'Edit vocabulary')
                                : label('Xem chi tiết / yêu cầu chỉnh sửa', 'View details / request edit')}
                              onClick={() => setModal({ mode: item.status === 'DRAFT' ? 'edit' : 'view', id: item.id })}
                            >
                              <BilingualText vi="Sửa" en="Edit" />
                            </AdminActionButton>
                          )}
                          {mayReview && item.status === 'PUBLISHED' && item.editRequestStatus === 'PENDING' && (
                            <AdminActionButton
                              tone="approve"
                              icon={Check}
                              onClick={() => setModal({ mode: 'view', id: item.id })}
                            >
                              <BilingualText vi="Duyệt chỉnh sửa" en="Review edit" />
                            </AdminActionButton>
                          )}
                          {mayWrite && ['DRAFT', 'PUBLISHED'].includes(item.status) && (
                            <AdminActionButton
                              tone="delete"
                              icon={Trash2}
                              iconOnly
                              title={label('Lưu trữ từ vựng', 'Archive vocabulary')}
                              aria-label={label('Lưu trữ từ vựng', 'Archive vocabulary')}
                              onClick={() => transition(item, 'ARCHIVE')}
                            />
                          )}
                          {mayWrite && item.status === 'ARCHIVED' && (
                            <AdminActionButton tone="restore" icon={RestoreIcon} onClick={() => transition(item, 'RESTORE')}>
                              <BilingualText vi="Khôi phục" en="Restore" />
                            </AdminActionButton>
                          )}
                          {mayReview && item.status === 'PENDING_REVIEW' && (
                            <>
                              <AdminActionButton tone="approve" icon={Check} onClick={() => transition(item, 'APPROVE')}>
                                <BilingualText vi="Duyệt" en="Approve" />
                              </AdminActionButton>
                              <AdminActionButton tone="warning" icon={RestoreIcon} onClick={() => transition(item, 'REJECT')}>
                                <BilingualText vi="Từ chối" en="Reject" />
                              </AdminActionButton>
                            </>
                          )}
                          {(!mayWrite || mayReview) && (
                            <AdminActionButton
                              tone="detail"
                              icon={Eye}
                              title={label('Xem chi tiết từ vựng', 'View vocabulary details')}
                              onClick={() => setModal({ mode: 'view', id: item.id })}
                            >
                              <BilingualText vi="Xem" en="View" />
                            </AdminActionButton>
                          )}
                        </AdminActionGroup>
                      </td>
                    </tr>
                  ))}
                </tbody>
                </table>
              </div>
              <AdminPagination
                currentPage={page + 1}
                pageSize={PAGE_SIZE}
                totalItems={pageInfo.totalElements}
                onPageChange={(nextPage) => setPage(nextPage - 1)}
              />
            </div>
          )
        }
      </ResourceState>

      {modal && (
        <VocabularyManagementModal
          key={`${modal.mode}-${modal.id ?? 'new'}`}
          {...modal}
          canEdit={mayWrite}
          canReview={mayReview}
          onClose={() => setModal(null)}
          onSaved={saved}
          onUpdated={(nextMessage) => {
            if (nextMessage) setMessage(nextMessage);
            reload();
          }}
          onEdit={() => setModal({ mode: 'edit', id: modal.id })}
        />
      )}
      {confirmationDialog}
    </div>
  );
}

export default VocabularyManagementPage;
