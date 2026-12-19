/**
 * Trang chi tiết điểm đến trong quản trị: xem nội dung, kiểm tra danh sách, duyệt.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  MessageSquare,
  Pencil,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { Breadcrumb, EmptyState, Notice } from '@/shared/components/common/Ui';
import { AdminStatusBadge } from '@/shared/components/common/AdminStatusBadge';
import { useConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { DestinationStudioEditor } from '@/features/explore/management/DestinationStudioEditor';
import { ContentGovernancePanel } from '@/shared/components/management/PublishedEditRequestModal';
import { DestinationRegion, DestinationStatusBadge } from '@/features/explore/components/DestinationMetadata';
import { destinationDate } from '@/features/explore/models/Destination';
import { destinationManagementService } from '@/features/explore/api/destinationService';
import { destinationExploreService } from '@/features/explore/api/destinationExploreService';
import { cultureService } from '@/features/culture/api/cultureService';
import { getBackOfficeRoutes } from '@/constants/routes';
import { useAuth } from '@/features/auth/context/AuthContext';
import { canManageExploreLinks, canReviewExplore, canWriteExplore } from '@/utils/permissions/contentAccess';
import '@/features/explore/components/destinations.css';

// Các mục cần kiểm tra trước khi duyệt.
const CHECKLIST_ITEMS = [
  { id: 'basic', vi: 'Thông tin cơ bản (tên, slug, vùng miền)', en: 'Basic information (names, slug, region)' },
  { id: 'image', vi: 'Hình ảnh đại diện điểm đến', en: 'Destination cover image' },
  { id: 'vi', vi: 'Nội dung giới thiệu tiếng Việt', en: 'Vietnamese introduction content' },
  { id: 'en', vi: 'Nội dung giới thiệu tiếng Anh', en: 'English introduction content' },
  { id: 'links', vi: 'Nội dung liên kết (Từ vựng, Văn hóa, AI, Khóa học)', en: 'Linked content (Vocabulary, Culture, AI, Courses)' },
];

// Trang chi tiết.
export function DestinationManagementDetailPage() {
  const label = useBilingualLabel();
  const location = useLocation();
  const managementRoutes = getBackOfficeRoutes(location.pathname);
  const { user } = useAuth();
  const mayWrite = canWriteExplore(user);
  const mayReview = canReviewExplore(user);
  const mayManageLinks = canManageExploreLinks(user);
  const mayEditCompleteDestination = mayWrite && mayManageLinks;

  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const editing = params.get('edit') === '1';

  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const { confirm, confirmationDialog } = useConfirmDialog();

  const resource = useAsyncResource(
    useCallback((signal) => destinationManagementService.get(id, { signal }), [id]),
  );

  // Tai du lieu lien ket chi tiet de Admin kiem tra tung muc thay vi chi xem so luong.
  const linksResource = useAsyncResource(
    useCallback(async (signal) => {
      const content = await destinationExploreService.management(id, { signal });
      const cultureIds = content?.cultureIds || [];
      const cultureItems = cultureIds.length
        ? await cultureService.getArticlesByIds(cultureIds, { signal }).catch(() => [])
        : [];
      const byId = new Map(cultureItems.map((item) => [item.id, item]));
      return {
        words: content?.vocabulary || [],
        cultures: cultureIds.map((cid) => byId.get(cid) || { id: cid, title: cid, missing: true }),
        scenarios: content?.scenarios || [],
        courses: content?.courses || [],
      };
    }, [id]),
  );

  async function runTransition(action) {
    if (actionBusy) return;
    setActionError('');
    setMessage('');

    if (action === 'REVISE') {
      const ok = await confirm({
        tone: 'warning',
        title: label('Chuyển điểm đến về bản nháp để sửa?', 'Return published destination to draft?'),
        description: label(
          'Điểm đến sẽ chuyển từ PUBLISHED về DRAFT và tạm thời không hiển thị cho học viên cho đến khi được gửi duyệt và phê duyệt lại.',
          'Status will change from PUBLISHED back to DRAFT and it will be temporarily hidden from learners until re-approved.',
        ),
        confirmLabel: label('Chuyển về bản nháp', 'Move to draft'),
        cancelLabel: label('Hủy', 'Cancel'),
      });
      if (!ok) return;
    } else if (action === 'APPROVE') {
      const ok = await confirm({
        tone: 'warning',
        title: label('Phê duyệt và công khai điểm đến?', 'Approve and publish destination?'),
        description: label(
          'Điểm đến sẽ chuyển sang trạng thái Đã xuất bản (PUBLISHED) và hiển thị cho toàn bộ học viên ở trang Khám phá Việt Nam.',
          'Destination will become PUBLISHED and visible to all learners on Explore Vietnam.',
        ),
        confirmLabel: label('Phê duyệt & công khai', 'Approve & publish'),
        cancelLabel: label('Hủy', 'Cancel'),
      });
      if (!ok) return;
    } else if (action === 'REJECT') {
      const ok = await confirm({
        tone: 'danger',
        title: label('Trả điểm đến về bản nháp?', 'Return destination to draft?'),
        description: label(
          'Điểm đến sẽ quay về trạng thái Bản nháp (DRAFT) để Content Creator chỉnh sửa lại trước khi gửi duyệt.',
          'Destination will return to DRAFT so the Content Creator can revise before resubmitting.',
        ),
        confirmLabel: label('Trả về bản nháp', 'Return to draft'),
        cancelLabel: label('Hủy', 'Cancel'),
      });
      if (!ok) return;
    } else if (action === 'SUBMIT') {
      const ok = await confirm({
        tone: 'warning',
        title: label('Gửi điểm đến đi kiểm duyệt?', 'Submit destination for review?'),
        description: label(
          'Điểm đến sẽ chuyển sang Chờ duyệt (PENDING_REVIEW) và khóa chỉnh sửa cho đến khi Admin phản hồi.',
          'Destination will move to PENDING_REVIEW and editing will be locked until reviewed by Admin.',
        ),
        confirmLabel: label('Gửi duyệt', 'Submit'),
        cancelLabel: label('Hủy', 'Cancel'),
      });
      if (!ok) return;
    }

    setActionBusy(true);
    try {
      if (action === 'SUBMIT') await destinationManagementService.submitReview(id);
      else if (action === 'REVISE') await destinationManagementService.revise(id);
      else await destinationManagementService.review(id, action);

      const nextMsg = action === 'SUBMIT'
        ? label('Đã gửi điểm đến đi duyệt.', 'Destination submitted for review.')
        : action === 'APPROVE'
        ? label('Đã duyệt và công khai điểm đến.', 'Destination approved and published.')
        : action === 'REJECT'
        ? label('Đã trả điểm đến về bản nháp.', 'Destination returned to draft.')
        : label('Đã chuyển điểm đến về bản nháp để chỉnh sửa.', 'Destination returned to draft for revision.');

      setMessage(nextMsg);
      toast.success(nextMsg);
      resource.reload();
      linksResource.reload();
      if (action === 'REVISE') {
        setParams({ edit: '1' });
      }
    } catch (err) {
      const errMsg = err?.message || label('Thao tác thất bại. Vui lòng thử lại.', 'Action failed. Please try again.');
      setActionError(errMsg);
      toast.error(errMsg);
    } finally {
      setActionBusy(false);
    }
  }

  if (resource.error?.status === 404) {
    return (
      <EmptyState title={label('Không tìm thấy điểm đến', 'Destination not found')}>
        <Link className="button secondary" to={managementRoutes.destinations}>
          <BilingualText vi="Về danh sách điểm đến" en="Back to destinations" />
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="admin-destinations-page admin-destination-detail-page">
      <ResourceState resource={resource}>
        {(entry) => {
          if (editing && mayEditCompleteDestination && entry.status === 'DRAFT') {
            return (
              <DestinationStudioEditor
                key={`${entry.id}-${entry.updatedAt}`}
                entry={entry}
                listPath={managementRoutes.destinations}
                onExitEdit={(submitted) => {
                  setParams({});
                  if (submitted) {
                    setMessage(label('Đã lưu và gửi điểm đến đi duyệt.', 'Saved and submitted for review.'));
                  }
                  resource.reload();
                  linksResource.reload();
                }}
                onEntryUpdated={() => {
                  resource.reload();
                  linksResource.reload();
                }}
              />
            );
          }

          const isPendingReview = entry.status === 'PENDING_REVIEW';
          return (
            <div className="dest-studio">
              <Breadcrumb
                items={[
                  { label: label('Quản lý điểm đến', 'Destination Management'), to: managementRoutes.destinations },
                  { label: isPendingReview ? label('Kiểm duyệt', 'Review') : label('Chi tiết', 'Details') },
                ]}
              />

              <header className="dest-studio__header">
                <div>
                  <p className="dest-studio__eyebrow">
                    <BilingualText vi="QUẢN LÝ ĐIỂM ĐẾN" en="DESTINATION MANAGEMENT" />
                  </p>
                  <div className="dest-studio__title-row">
                    <h1>
                      <BilingualText
                        vi={isPendingReview ? 'Kiểm duyệt điểm đến' : 'Chi tiết điểm đến'}
                        en={isPendingReview ? 'Review Destination' : 'Destination Details'}
                      />
                    </h1>
                    <DestinationStatusBadge status={entry.status} />
                  </div>
                  <p className="dest-studio__subtitle">
                    <strong><BilingualText vi={entry.nameVi} en={entry.nameEn} /></strong>
                    {entry.slug ? ` · /${entry.slug}` : ''}
                  </p>
                </div>

                <div className="actions" style={{ margin: 0, alignSelf: 'center' }}>
                  <Link className="button secondary inline-flex items-center gap-1.5" to={managementRoutes.destinations}>
                    <ArrowLeft size={15} />
                    <BilingualText vi="Quay lại danh sách" en="Back to list" />
                  </Link>
                  {mayEditCompleteDestination && entry.status === 'DRAFT' && (
                    <>
                      <button
                        type="button"
                        className="secondary inline-flex items-center gap-1.5"
                        disabled={actionBusy}
                        onClick={() => {
                          setMessage('');
                          setActionError('');
                          setParams({ edit: '1' });
                        }}
                      >
                        <Pencil size={15} />
                        <BilingualText vi="Chỉnh sửa điểm đến" en="Edit destination" />
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        className="inline-flex items-center gap-1.5"
                        onClick={() => runTransition('SUBMIT')}
                      >
                        <Send size={15} />
                        <BilingualText vi="Gửi duyệt" en="Submit review" />
                      </button>
                    </>
                  )}
                </div>
              </header>

              {message && <Notice kind="success"><BilingualText>{message}</BilingualText></Notice>}
              {actionError && <Notice kind="error"><BilingualText>{actionError}</BilingualText></Notice>}

              <ContentGovernancePanel
                item={entry}
                headingVi="Kiểm duyệt điểm đến"
                headingEn="Destination review"
                placeholderVi="Ví dụ: cập nhật mô tả địa danh và bổ sung từ vựng địa phương..."
                placeholderEn="e.g. update landmark descriptions and add regional vocabulary..."
                canWrite={mayEditCompleteDestination}
                canReview={mayReview}
                onRequestEdit={async (reason) => {
                  await destinationManagementService.requestEdit(id, reason);
                  const okMsg = label('Đã gửi yêu cầu chỉnh sửa cho Admin.', 'Edit request submitted to Admin.');
                  setMessage(okMsg);
                  toast.success(okMsg);
                  resource.reload();
                }}
                onReviewEditRequest={async (decision, note) => {
                  await destinationManagementService.reviewEditRequest(id, decision, note);
                  const okMsg = decision === 'APPROVE'
                    ? label('Đã phê duyệt mở chỉnh sửa. Điểm đến đã chuyển về Bản nháp.', 'Edit request approved. Destination moved to Draft.')
                    : label('Đã từ chối yêu cầu chỉnh sửa.', 'Edit request rejected.');
                  setMessage(okMsg);
                  toast.success(okMsg);
                  resource.reload();
                }}
              />

              <DestinationReviewConsole
                entry={entry}
                mayReview={mayReview}
                actionBusy={actionBusy}
                linksResource={linksResource}
                onDecision={runTransition}
              />
            </div>
          );
        }}
      </ResourceState>
      {confirmationDialog}
    </div>
  );
}

// Khu duyệt (đồng ý / từ chối).
function DestinationReviewConsole({ entry, mayReview, actionBusy, linksResource, onDecision }) {
  const label = useBilingualLabel();
  const [contentLangTab, setContentLangTab] = useState('bilingual');
  const [linkTab, setLinkTab] = useState('vocabulary');
  const [checklist, setChecklist] = useState(() => ({
    basic: false,
    image: false,
    vi: false,
    en: false,
    links: false,
  }));

  useEffect(() => {
    setChecklist({
      basic: false,
      image: false,
      vi: false,
      en: false,
      links: false,
    });
  }, [entry.id, entry.updatedAt]);

  const toggleCheck = (key) => setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="dest-review-layout">
      {/* Main Column (70%) */}
      <div className="dest-review-main">
        {/* Basic Info & Hero Image */}
        <section className="dest-studio__card">
          <h2><BilingualText vi="Thông tin tổng quan" en="Destination Overview" /></h2>
          {entry.imageUrl ? (
            <div className="dest-studio__image-box" style={{ maxHeight: 320 }}>
              <ContentImage src={entry.imageUrl} alt={entry.nameVi || entry.nameEn} loading="eager" />
            </div>
          ) : (
            <Notice>
              <BilingualText vi="Điểm đến này chưa có ảnh đại diện." en="No cover image uploaded for this destination." />
            </Notice>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <span className="text-xs font-bold uppercase text-slate-500 block">
                <BilingualText vi="Tên tiếng Việt" en="Vietnamese name" />
              </span>
              <p className="m-0 mt-1 text-base font-bold text-slate-900" lang="vi">{entry.nameVi || '—'}</p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-slate-500 block">
                <BilingualText vi="Tên tiếng Anh" en="English name" />
              </span>
              <p className="m-0 mt-1 text-base font-bold text-slate-900" lang="en">{entry.nameEn || '—'}</p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-slate-500 block">Slug</span>
              <p className="m-0 mt-1 font-mono text-sm text-slate-700">{entry.slug || '—'}</p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase text-slate-500 block">
                <BilingualText vi="Vùng miền" en="Region" />
              </span>
              <p className="m-0 mt-1 text-sm font-semibold text-slate-900"><DestinationRegion value={entry.region} /></p>
            </div>
            <div className="sm:col-span-2">
              <span className="text-xs font-bold uppercase text-slate-500 block">
                <BilingualText vi="Đường dẫn ảnh" en="Image URL" />
              </span>
              <p className="m-0 mt-1 text-xs text-slate-600" style={{ overflowWrap: 'anywhere' }}>
                {entry.imageUrl || '—'}
              </p>
            </div>
          </div>
        </section>

        {/* Bilingual Content Card */}
        <section className="dest-studio__card">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <h2><BilingualText vi="Nội dung giới thiệu song ngữ" en="Bilingual Introduction Content" /></h2>
            <div className="dest-links-subtabs" style={{ paddingBottom: 0, borderBottom: 0 }} role="tablist">
              {[
                { id: 'bilingual', vi: 'Song ngữ', en: 'Bilingual' },
                { id: 'vi', vi: 'Tiếng Việt', en: 'Vietnamese' },
                { id: 'en', vi: 'Tiếng Anh', en: 'English' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={contentLangTab === t.id}
                  className={`dest-links-subtab${contentLangTab === t.id ? ' is-active' : ''}`}
                  style={{ minHeight: 34, height: 34 }}
                  onClick={() => setContentLangTab(t.id)}
                >
                  <BilingualText vi={t.vi} en={t.en} />
                </button>
              ))}
            </div>
          </div>

          <div className={contentLangTab === 'bilingual' ? 'dest-studio__grid-bilingual' : 'space-y-4'}>
            {(contentLangTab === 'bilingual' || contentLangTab === 'vi') && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <strong className="text-xs uppercase tracking-wider text-[#EA580C] block">
                  <BilingualText vi="Bản Tiếng Việt" en="Vietnamese" />
                </strong>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">
                    <BilingualText vi="Mô tả ngắn" en="Short description" />
                  </span>
                  <p className="m-0 text-sm text-slate-900" lang="vi" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {entry.shortDescriptionVi || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">
                    <BilingualText vi="Giới thiệu chi tiết" en="Detailed introduction" />
                  </span>
                  <p className="m-0 text-sm text-slate-800 leading-relaxed" lang="vi" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {entry.descriptionVi || '—'}
                  </p>
                </div>
              </div>
            )}

            {(contentLangTab === 'bilingual' || contentLangTab === 'en') && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <strong className="text-xs uppercase tracking-wider text-[#EA580C] block">
                  <BilingualText vi="Bản Tiếng Anh" en="English" />
                </strong>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">
                    <BilingualText vi="Mô tả ngắn" en="Short description" />
                  </span>
                  <p className="m-0 text-sm text-slate-900" lang="en" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {entry.shortDescriptionEn || '—'}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">
                    <BilingualText vi="Giới thiệu chi tiết" en="Detailed introduction" />
                  </span>
                  <p className="m-0 text-sm text-slate-800 leading-relaxed" lang="en" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {entry.descriptionEn || '—'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Landmarks Read-only Review Card */}
        <section className="dest-studio__card">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
            <h2 className="m-0"><BilingualText vi="Địa danh nổi bật" en="Notable Landmarks" /></h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF0DC] text-[#EA580C]">
              {(entry.landmarks || []).length}
            </span>
          </div>
          {(entry.landmarks || []).length > 0 ? (
            <ul className="m-0 p-0 list-none space-y-3">
              {[...(entry.landmarks || [])]
                .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
                .map((lm, idx) => (
                  <li key={lm.id ?? idx} className="flex flex-col sm:flex-row gap-3.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                    <div className="w-[120px] h-[90px] rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
                      <ContentImage
                        src={lm.imageUrl}
                        alt={lm.nameVi || lm.nameEn}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 text-xs font-bold">
                          #{lm.displayOrder ?? idx + 1}
                        </span>
                        <strong className="text-sm text-slate-900" lang="vi">{lm.nameVi || '—'}</strong>
                        {lm.nameEn && <span className="text-xs text-slate-500" lang="en">· {lm.nameEn}</span>}
                      </div>
                      {lm.descriptionVi && (
                        <p className="m-0 text-xs text-slate-700" lang="vi">{lm.descriptionVi}</p>
                      )}
                      {lm.descriptionEn && (
                        <p className="m-0 text-xs text-slate-500" lang="en">{lm.descriptionEn}</p>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="muted text-sm m-0">
              <BilingualText vi="Chưa có địa danh nổi bật nào." en="No landmarks added yet." />
            </p>
          )}
        </section>

        {/* Linked Content Review Card */}
        <section className="dest-studio__card">
          <h2><BilingualText vi="Kiểm tra nội dung liên kết" en="Linked Content Inspection" /></h2>
          <ResourceState resource={linksResource}>
            {(links) => {
              const linkTabs = [
                { id: 'vocabulary', vi: 'Từ vựng', en: 'Vocabulary', icon: BookOpen, items: links.words },
                { id: 'culture', vi: 'Văn hóa', en: 'Culture', icon: FileText, items: links.cultures },
                { id: 'scenario', vi: 'Hội thoại AI', en: 'AI Roleplay', icon: MessageSquare, items: links.scenarios },
                { id: 'courses', vi: 'Khóa học đã liên kết', en: 'Linked courses', icon: GraduationCap, items: links.courses },
              ];
              const activeGroup = linkTabs.find((t) => t.id === linkTab) || linkTabs[0];

              return (
                <div className="space-y-4">
                  <div className="dest-links-subtabs" role="tablist">
                    {linkTabs.map((t) => {
                      const Icon = t.icon;
                      const active = linkTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className={`dest-links-subtab${active ? ' is-active' : ''}`}
                          onClick={() => setLinkTab(t.id)}
                        >
                          <Icon size={14} />
                          <BilingualText vi={t.vi} en={t.en} />
                          <span className="dest-links-subtab__badge">{t.items.length}</span>
                        </button>
                      );
                    })}
                  </div>

                  {activeGroup.items.length > 0 ? (
                    <ul className="dest-links-list" style={{ maxHeight: 'none' }}>
                      {activeGroup.items.map((item) => {
                        const key = item.courseId ?? item.id;
                        const status = item.missing ? 'UNAVAILABLE' : (item.status || 'PUBLISHED');
                        const displayTitle = linkTab === 'vocabulary'
                          ? item.word
                          : linkTab === 'courses'
                          ? label({ vi: item.titleVi || item.title, en: item.title || item.titleVi })
                          : label({ vi: item.titleVi || item.title, en: item.titleEn || item.title });
                        const regionVariants = linkTab === 'vocabulary'
                          ? (item.regionalVariants || []).filter((v) => v?.region === entry.region)
                          : [];
                        return (
                          <li key={key} className="dest-links-item">
                            <div className="dest-links-item__info">
                              <strong>{displayTitle || `#${key}`}</strong>
                              {regionVariants.length > 0 && (
                                <p className="dest-links-item__variant">
                                  <span className="dest-links-item__variant-label"><DestinationRegion value={entry.region} />:</span>{' '}
                                  <span>{regionVariants.map((v) => v.word).join(', ')}</span>
                                </p>
                              )}
                              <div className="dest-links-item__meta">
                                <span>ID #{key}</span>
                                {item.code && <span className="font-mono">{item.code}</span>}
                                {item.level && <span className="font-bold text-[#EA580C]">{item.level}</span>}
                                {item.missing ? (
                                  <span className="text-red-600 font-semibold">
                                    <BilingualText vi="Không còn khả dụng trong thư viện" en="No longer available" />
                                  </span>
                                ) : (
                                  <>
                                    <AdminStatusBadge status={status} size="sm" />
                                    {status !== 'PUBLISHED' && status !== 'ACTIVE' && (
                                      <span className="text-amber-700 font-medium">
                                        <BilingualText
                                          vi="(Chưa hiển thị cho học viên tới khi được xuất bản)"
                                          en="(Hidden from learners until published)"
                                        />
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="muted text-sm m-0">
                      <BilingualText
                        vi={linkTab === 'courses' ? 'Chưa có khóa học nào được liên kết.' : 'Chưa có mục nào được liên kết trực tiếp trong nhóm này.'}
                        en={linkTab === 'courses' ? 'No linked courses yet.' : 'No direct links in this category.'}
                      />
                    </p>
                  )}
                </div>
              );
            }}
          </ResourceState>
        </section>
      </div>

      {/* Sidebar Column (30%) */}
      <aside className="dest-review-side">
        {/* Status & System Metadata */}
        <section className="dest-studio__card">
          <h3><BilingualText vi="Thông tin kiểm duyệt" en="Status & Metadata" /></h3>
          <dl className="dest-studio__meta-list">
            <dt><BilingualText vi="Trạng thái" en="Status" /></dt>
            <dd><DestinationStatusBadge status={entry.status} /></dd>
            <dt>ID</dt>
            <dd>#{entry.id}</dd>
            <dt><BilingualText vi="Ngày tạo" en="Created at" /></dt>
            <dd>{destinationDate(entry.createdAt)}</dd>
            <dt><BilingualText vi="Cập nhật" en="Updated at" /></dt>
            <dd>{destinationDate(entry.updatedAt)}</dd>
            {entry.publishedAt && (
              <>
                <dt><BilingualText vi="Ngày xuất bản" en="Published at" /></dt>
                <dd>{destinationDate(entry.publishedAt)}</dd>
              </>
            )}
            {entry.archivedAt && (
              <>
                <dt><BilingualText vi="Ngày lưu trữ" en="Archived at" /></dt>
                <dd>{destinationDate(entry.archivedAt)}</dd>
              </>
            )}
          </dl>
        </section>

        {/* Non-blocking Review Checklist */}
        <section className="dest-studio__card">
          <div className="flex items-center gap-2">
            <ClipboardCheck size={17} className="text-[#EA580C]" />
            <h3><BilingualText vi="Checklist kiểm duyệt" en="Review Checklist" /></h3>
          </div>
          <p className="m-0 text-xs text-slate-500 leading-relaxed">
            <BilingualText
              vi="Hỗ trợ rà soát từng hạng mục trước khi quyết định phê duyệt (không khóa thao tác duyệt)."
              en="UI aid for reviewing content sections before making a decision."
            />
          </p>
          <ul className="dest-review-checklist">
            {CHECKLIST_ITEMS.map((item) => (
              <li key={item.id}>
                <label className="dest-review-check-item">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist[item.id])}
                    onChange={() => toggleCheck(item.id)}
                  />
                  <span><BilingualText vi={item.vi} en={item.en} /></span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        {/* Admin Review Actions */}
        {mayReview && entry.status === 'PENDING_REVIEW' && (
          <section className="dest-studio__card" style={{ borderColor: '#FDBA74', background: '#FFFDF9' }}>
            <h3><BilingualText vi="Quyết định kiểm duyệt" en="Moderation Decision" /></h3>
            <p className="m-0 text-xs text-slate-600 leading-relaxed">
              <BilingualText
                vi="Nội dung đạt chuẩn có thể phê duyệt để công khai ngay cho học viên, hoặc trả về bản nháp để tác giả chỉnh sửa."
                en="Approve to publish immediately for learners, or return to draft so the author can revise."
              />
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => onDecision('APPROVE')}
                className="w-full inline-flex items-center justify-center gap-2"
              >
                <Check size={16} />
                <BilingualText vi={actionBusy ? 'Đang xử lý…' : 'Phê duyệt & công khai'} en={actionBusy ? 'Processing…' : 'Approve & publish'} />
              </button>
              <button
                type="button"
                className="secondary w-full inline-flex items-center justify-center gap-2"
                disabled={actionBusy}
                onClick={() => onDecision('REJECT')}
              >
                <CheckCircle2 size={15} />
                <BilingualText vi="Trả về bản nháp" en="Return to draft" />
              </button>
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
