import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Link2,
  MapPin,
  MessageSquare,
  RotateCcw,
  Save,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { Breadcrumb, Notice } from '@/shared/components/common/Ui';
import { AdminStatusBadge } from '@/shared/components/common/AdminStatusBadge';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
import { useConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { DestinationContentEditor } from '@/features/explore/components/DestinationContentEditor';
import { DestinationRegion, DestinationStatusBadge } from '@/features/explore/components/DestinationMetadata';
import { CourseThumbnail } from '@/features/learning/course/components/CourseInfo';
import {
  DESTINATION_REGIONS,
  destinationDate,
  destinationDraft,
  destinationPayload,
} from '@/features/explore/models/Destination';
import { destinationManagementService } from '@/features/explore/api/destinationService';
import { destinationExploreService } from '@/features/explore/api/destinationExploreService';
import { cultureService } from '@/features/culture/api/cultureService';

const STUDIO_TABS = [
  { id: 'general', vi: 'Thông tin chung', en: 'General info', icon: MapPin },
  { id: 'content', vi: 'Nội dung giới thiệu', en: 'Introduction', icon: FileText },
  { id: 'links', vi: 'Nội dung liên kết', en: 'Linked content', icon: Link2 },
  { id: 'preview', vi: 'Xem trước', en: 'Preview', icon: Eye },
];

const ERROR_TAB_MAP = {
  nameVi: 'general',
  nameEn: 'general',
  slug: 'general',
  region: 'general',
  imageUrl: 'general',
  shortDescriptionVi: 'content',
  shortDescriptionEn: 'content',
};

function validateDestinationDraft(draft) {
  const errors = {};
  const trim = (v) => String(v ?? '').trim();
  if (!trim(draft.nameVi)) errors.nameVi = { vi: 'Tên tiếng Việt không được để trống.', en: 'Vietnamese name is required.' };
  else if (trim(draft.nameVi).length > 150) errors.nameVi = { vi: 'Tên tiếng Việt tối đa 150 ký tự.', en: 'Vietnamese name max 150 chars.' };

  if (!trim(draft.nameEn)) errors.nameEn = { vi: 'Tên tiếng Anh không được để trống.', en: 'English name is required.' };
  else if (trim(draft.nameEn).length > 150) errors.nameEn = { vi: 'Tên tiếng Anh tối đa 150 ký tự.', en: 'English name max 150 chars.' };

  if (!trim(draft.slug)) errors.slug = { vi: 'Slug không được để trống.', en: 'Slug is required.' };
  else if (trim(draft.slug).length > 180) errors.slug = { vi: 'Slug tối đa 180 ký tự.', en: 'Slug max 180 chars.' };

  if (!DESTINATION_REGIONS.some((r) => r.value === draft.region)) {
    errors.region = { vi: 'Vui lòng chọn vùng miền.', en: 'Please select a region.' };
  }

  if (trim(draft.imageUrl).length > 2048) {
    errors.imageUrl = { vi: 'URL ảnh tối đa 2048 ký tự.', en: 'Image URL max 2048 chars.' };
  }
  if (trim(draft.shortDescriptionVi).length > 500) {
    errors.shortDescriptionVi = { vi: 'Mô tả ngắn tiếng Việt tối đa 500 ký tự.', en: 'Vietnamese short description max 500 chars.' };
  }
  if (trim(draft.shortDescriptionEn).length > 500) {
    errors.shortDescriptionEn = { vi: 'Mô tả ngắn tiếng Anh tối đa 500 ký tự.', en: 'English short description max 500 chars.' };
  }
  return errors;
}

const serializeEditorState = (draft, linksState) =>
  JSON.stringify({
    draft,
    vocabularyIds: (linksState.words || []).map((w) => w.id),
    cultureIds: (linksState.cultures || []).map((c) => c.id),
    scenarioIds: (linksState.scenarios || []).map((s) => s.id),
    courseIds: (linksState.courses || []).map((c) => Number(c.courseId ?? c.id)),
  });

/**
 * Giao dien Content Studio 4 tab cho Content Creator bien tap diem den o trang thai DRAFT.
 */
export function DestinationStudioEditor({ entry, listPath, onExitEdit, onEntryUpdated }) {
  const label = useBilingualLabel();
  const navigate = useNavigate();
  const { confirm, confirmationDialog } = useConfirmDialog();
  const submittingRef = useRef(false);

  const [activeTab, setActiveTab] = useState('general');
  const [draft, setDraft] = useState(() => destinationDraft(entry));
  const [linksState, setLinksState] = useState({
    words: [],
    cultures: [],
    scenarios: [],
    courses: [],
  });
  const [linksStatus, setLinksStatus] = useState('loading');
  const [linksError, setLinksError] = useState('');
  const [linksReloadToken, setLinksReloadToken] = useState(0);

  const [baseline, setBaseline] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [previewLang, setPreviewLang] = useState('vi');
  const [previewVariantsByWordId, setPreviewVariantsByWordId] = useState(() => new Map());

  useEffect(() => {
    setDraft(destinationDraft(entry));
  }, [entry?.id, entry?.updatedAt]);

  // Tai du lieu lien ket mot lan len state cha de chuyen tab khong bi mat du lieu.
  useEffect(() => {
    const controller = new AbortController();
    setLinksStatus('loading');
    setLinksError('');

    destinationExploreService
      .management(entry.id, { signal: controller.signal })
      .then(async (content) => {
        const cultureIds = content?.cultureIds || [];
        const cultureItems = cultureIds.length
          ? await cultureService.getArticlesByIds(cultureIds, { signal: controller.signal }).catch(() => [])
          : [];
        if (controller.signal.aborted) return;
        const byId = new Map(cultureItems.map((item) => [item.id, item]));
        const nextLinks = {
          words: content?.vocabulary || [],
          cultures: cultureIds.map((cid) => byId.get(cid) || { id: cid, title: cid, missing: true }),
          scenarios: content?.scenarios || [],
          courses: content?.courses || [],
        };
        setLinksState(nextLinks);
        setBaseline(serializeEditorState(destinationDraft(entry), nextLinks));
        setLinksStatus('ready');
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        setLinksError(err?.message || label('Không tải được nội dung liên kết.', 'Failed to load linked content.'));
        setLinksStatus('error');
      });

    return () => controller.abort();
  }, [entry, linksReloadToken, label]);

  const currentSerialized = useMemo(() => serializeEditorState(draft, linksState), [draft, linksState]);
  const isDirty = Boolean(baseline && currentSerialized !== baseline);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const updateField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setSaveError('');
  };

  const tabHasError = useMemo(() => {
    const errorTabs = new Set(Object.keys(fieldErrors).map((key) => ERROR_TAB_MAP[key]).filter(Boolean));
    return {
      general: errorTabs.has('general'),
      content: errorTabs.has('content'),
      links: linksStatus === 'error',
      preview: false,
    };
  }, [fieldErrors, linksStatus]);

  const performSave = useCallback(
    async () => {
      if (linksStatus !== 'ready') {
        setSaveError(label('Nội dung liên kết chưa tải xong, chưa thể lưu để tránh ghi đè dữ liệu.', 'Linked content is not loaded yet. Wait before saving to avoid overwriting links.'));
        setActiveTab('links');
        return null;
      }

      const errors = validateDestinationDraft(draft);
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        const firstKey = Object.keys(errors)[0];
        const targetTab = ERROR_TAB_MAP[firstKey] || 'general';
        setActiveTab(targetTab);
        setSaveError(label('Vui lòng kiểm tra các trường được đánh dấu trước khi lưu.', 'Please fix the highlighted fields before saving.'));
        return null;
      }

      const payload = destinationPayload(draft);
      const exploreContent = {
        vocabularyIds: (linksState.words || []).map((w) => w.id),
        cultureIds: (linksState.cultures || []).map((c) => c.id),
        scenarioIds: (linksState.scenarios || []).map((s) => s.id),
        courseIds: (linksState.courses || [])
          .map((c) => Number(c.courseId ?? c.id))
          .filter((cid) => Number.isInteger(cid) && cid > 0),
      };

      const saved = await destinationManagementService.updateManagement(entry.id, payload, exploreContent);
      const savedEntry = saved?.destination || entry;
      const refreshedLinks = {
        words: saved?.exploreContent?.vocabulary || linksState.words,
        cultures: linksState.cultures,
        scenarios: saved?.exploreContent?.scenarios || linksState.scenarios,
        courses: saved?.exploreContent?.courses || linksState.courses,
      };
      setDraft(destinationDraft(savedEntry));
      setLinksState(refreshedLinks);
      setBaseline(serializeEditorState(destinationDraft(savedEntry), refreshedLinks));
      onEntryUpdated?.(savedEntry);
      return savedEntry;
    },
    [draft, linksState, linksStatus, entry, label, onEntryUpdated],
  );

  const handleSaveDraft = async () => {
    if (submittingRef.current || busyAction) return;
    submittingRef.current = true;
    setBusyAction('save');
    setSaveError('');
    try {
      const ok = await performSave();
      if (ok) {
        toast.success(label('Đã lưu bản nháp và toàn bộ nội dung liên kết.', 'Draft and linked content saved.'));
      }
    } catch (err) {
      setSaveError(
        err?.status === 409
          ? label('Slug đã tồn tại. Vui lòng nhập slug khác.', 'This slug already exists. Please use another slug.')
          : err?.message || label('Không thể lưu điểm đến.', 'Failed to save destination.'),
      );
    } finally {
      submittingRef.current = false;
      setBusyAction('');
    }
  };

  const handleSubmitReview = async () => {
    if (submittingRef.current || busyAction) return;
    if (linksStatus !== 'ready') {
      setSaveError(label('Chờ nội dung liên kết tải xong trước khi gửi duyệt.', 'Wait until linked content loads before submitting.'));
      setActiveTab('links');
      return;
    }

    const errors = validateDestinationDraft(draft);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstKey = Object.keys(errors)[0];
      setActiveTab(ERROR_TAB_MAP[firstKey] || 'general');
      setSaveError(label('Cần hoàn thiện đầy đủ thông tin bắt buộc trước khi gửi duyệt.', 'Please complete all required fields before submitting for review.'));
      return;
    }

    const accepted = await confirm({
      tone: 'warning',
      title: label('Gửi điểm đến đi kiểm duyệt?', 'Submit destination for review?'),
      description: label(
        'Hệ thống sẽ lưu thay đổi hiện tại và chuyển trạng thái sang Chờ duyệt (PENDING_REVIEW). Trong thời gian chờ duyệt bạn sẽ không thể chỉnh sửa trực tiếp.',
        'Current edits will be saved and status will change to PENDING_REVIEW. Direct editing is locked while awaiting review.',
      ),
      confirmLabel: label('Lưu & Gửi duyệt', 'Save & Submit'),
      cancelLabel: label('Hủy', 'Cancel'),
    });
    if (!accepted) return;

    submittingRef.current = true;
    setBusyAction('submit');
    setSaveError('');
    try {
      const savedEntry = await performSave();
      if (!savedEntry) return;
      await destinationManagementService.submitReview(entry.id);
      toast.success(label('Đã lưu thay đổi và gửi điểm đến đi kiểm duyệt.', 'Saved changes and submitted destination for review.'));
      onExitEdit?.(true);
    } catch (err) {
      setSaveError(err?.message || label('Gửi duyệt thất bại.', 'Failed to submit for review.'));
    } finally {
      submittingRef.current = false;
      setBusyAction('');
    }
  };

  const confirmLeave = async (targetAction) => {
    if (busyAction) return;
    if (isDirty) {
      const leave = await confirm({
        tone: 'warning',
        title: label('Rời khỏi khi chưa lưu thay đổi?', 'Discard unsaved changes?'),
        description: label(
          'Các chỉnh sửa chưa lưu ở điểm đến hoặc nội dung liên kết sẽ bị mất nếu bạn rời trang lúc này.',
          'Unsaved edits to destination fields or linked content will be lost if you leave now.',
        ),
        confirmLabel: label('Bỏ thay đổi', 'Discard changes'),
        cancelLabel: label('Ở lại chỉnh sửa', 'Keep editing'),
      });
      if (!leave) return;
    }
    targetAction();
  };

  // Chi xem truoc danh sach khoa hoc da lien ket truc tiep (dong bo voi du lieu hoc vien).
  const previewCourses = useMemo(() => {
    const map = new Map();
    for (const c of (linksState.courses || [])) {
      const cid = c?.courseId ?? c?.id;
      if (cid != null && !map.has(String(cid))) map.set(String(cid), c);
    }
    return [...map.values()];
  }, [linksState.courses]);

  const previewWordIdsKey = useMemo(
    () => (linksState.words || []).map((w) => w.id).filter(Boolean).join(','),
    [linksState.words],
  );

  // Tinh lai bien the vung mien theo draft.region cho tab Xem truoc.
  useEffect(() => {
    if (activeTab !== 'preview' || !draft.region || !previewWordIdsKey) {
      setPreviewVariantsByWordId(new Map());
      return undefined;
    }
    const controller = new AbortController();
    const ids = previewWordIdsKey.split(',').map(Number).filter((wid) => Number.isInteger(wid) && wid > 0);
    destinationExploreService
      .vocabularyVariants(ids, draft.region, { signal: controller.signal })
      .then((rows) => {
        if (controller.signal.aborted) return;
        const grouped = new Map();
        for (const variant of rows || []) {
          if (variant?.region !== draft.region) continue;
          const key = String(variant.vocabularyId);
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key).push(variant);
        }
        setPreviewVariantsByWordId(grouped);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPreviewVariantsByWordId(new Map());
      });
    return () => controller.abort();
  }, [activeTab, draft.region, previewWordIdsKey]);

  const busy = Boolean(busyAction);

  return (
    <div className="dest-studio">
      <Breadcrumb
        items={[
          { label: label('Quản lý điểm đến', 'Destination Management'), to: listPath },
          { label: label('Chỉnh sửa', 'Edit') },
        ]}
      />

      {/* Studio Header */}
      <header className="dest-studio__header">
        <div>
          <p className="dest-studio__eyebrow">
            <BilingualText vi="DESTINATION STUDIO" en="DESTINATION STUDIO" />
          </p>
          <div className="dest-studio__title-row">
            <h1><BilingualText vi="Chỉnh sửa điểm đến" en="Edit Destination" /></h1>
            <DestinationStatusBadge status={entry.status} />
          </div>
          <p className="dest-studio__subtitle">
            <strong><BilingualText vi={draft.nameVi || entry.nameVi} en={draft.nameEn || entry.nameEn} /></strong>
            {' · '}
            <BilingualText
              vi="Biên soạn thông tin cơ bản, nội dung song ngữ, liên kết học tập và xem trước hiển thị trước khi gửi duyệt."
              en="Author core info, bilingual copy, learning links, and preview learner rendering before submitting for review."
            />
          </p>
        </div>
        <div className="actions" style={{ margin: 0, alignSelf: 'center' }}>
          <button
            type="button"
            className="secondary inline-flex items-center gap-1.5"
            disabled={busy}
            onClick={() => confirmLeave(() => navigate(listPath))}
          >
            <ArrowLeft size={15} />
            <BilingualText vi="Quay lại danh sách" en="Back to list" />
          </button>
          <button
            type="button"
            disabled={busy || linksStatus !== 'ready'}
            onClick={handleSubmitReview}
            className="inline-flex items-center gap-1.5"
          >
            <Send size={15} />
            <BilingualText vi={busyAction === 'submit' ? 'Đang gửi duyệt…' : 'Gửi duyệt'} en={busyAction === 'submit' ? 'Submitting…' : 'Submit review'} />
          </button>
        </div>
      </header>

      {/* 4 Studio Navigation Tabs */}
      <nav className="dest-studio__tabs" role="tablist" aria-label={label('Các khu vực chỉnh sửa điểm đến', 'Destination editor sections')}>
        {STUDIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`dest-studio__tab${active ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} aria-hidden="true" />
              <BilingualText vi={tab.vi} en={tab.en} />
              {tabHasError[tab.id] && <span className="dest-studio__tab-dot" aria-label={label('Có lỗi cần sửa', 'Has errors')} />}
            </button>
          );
        })}
      </nav>

      {saveError && (
        <Notice kind="error">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{saveError}</span>
          </div>
        </Notice>
      )}

      {/* Tab 1: General Info (65% / 35%) */}
      {activeTab === 'general' && (
        <div className="dest-studio__grid-general">
          <section className="dest-studio__card">
            <h2><BilingualText vi="Thông tin cơ bản" en="Basic Information" /></h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="dest-studio__field">
                <label htmlFor="dest-nameVi">
                  <span><BilingualText vi="Tên tiếng Việt" en="Vietnamese name" /> <span className="dest-studio__required">*</span></span>
                </label>
                <input
                  id="dest-nameVi"
                  lang="vi"
                  maxLength={150}
                  disabled={busy}
                  className={`dest-studio__input${fieldErrors.nameVi ? ' is-invalid' : ''}`}
                  value={draft.nameVi}
                  onChange={(e) => updateField('nameVi', e.target.value)}
                  placeholder="Ví dụ: Hà Nội"
                />
                {fieldErrors.nameVi && <p className="dest-studio__error"><BilingualText vi={fieldErrors.nameVi.vi} en={fieldErrors.nameVi.en} /></p>}
              </div>

              <div className="dest-studio__field">
                <label htmlFor="dest-nameEn">
                  <span><BilingualText vi="Tên tiếng Anh" en="English name" /> <span className="dest-studio__required">*</span></span>
                </label>
                <input
                  id="dest-nameEn"
                  lang="en"
                  maxLength={150}
                  disabled={busy}
                  className={`dest-studio__input${fieldErrors.nameEn ? ' is-invalid' : ''}`}
                  value={draft.nameEn}
                  onChange={(e) => updateField('nameEn', e.target.value)}
                  placeholder="e.g. Hanoi"
                />
                {fieldErrors.nameEn && <p className="dest-studio__error"><BilingualText vi={fieldErrors.nameEn.vi} en={fieldErrors.nameEn.en} /></p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="dest-studio__field">
                <label htmlFor="dest-slug">
                  <span>Slug <span className="dest-studio__required">*</span></span>
                </label>
                <input
                  id="dest-slug"
                  maxLength={180}
                  disabled={busy}
                  className={`dest-studio__input${fieldErrors.slug ? ' is-invalid' : ''}`}
                  value={draft.slug}
                  onChange={(e) => updateField('slug', e.target.value)}
                  placeholder="ha-noi"
                />
                {fieldErrors.slug && <p className="dest-studio__error"><BilingualText vi={fieldErrors.slug.vi} en={fieldErrors.slug.en} /></p>}
              </div>

              <div className="dest-studio__field">
                <label htmlFor="dest-region">
                  <span><BilingualText vi="Vùng miền" en="Region" /> <span className="dest-studio__required">*</span></span>
                </label>
                <HolaNativeSelect
                  id="dest-region"
                  disabled={busy}
                  value={draft.region}
                  onChange={(e) => updateField('region', e.target.value)}
                >
                  <option value="">{label('Chọn vùng miền', 'Select region')}</option>
                  {DESTINATION_REGIONS.map((region) => (
                    <option key={region.value} value={region.value}>{label(region)}</option>
                  ))}
                </HolaNativeSelect>
                {fieldErrors.region && <p className="dest-studio__error"><BilingualText vi={fieldErrors.region.vi} en={fieldErrors.region.en} /></p>}
              </div>
            </div>

            <p className="muted m-0" style={{ fontSize: 12 }}>
              <BilingualText
                vi="Điểm đến không phân loại theo trình độ CEFR hay chủ đề học; nội dung học thuật gắn thông qua từ vựng, bài văn hóa, hội thoại AI và khóa học liên kết."
                en="Destinations are not classified by CEFR level or fixed topic; learning themes come from linked vocabulary, culture articles, AI scenarios, and courses."
              />
            </p>
          </section>

          <aside className="flex flex-col gap-5 min-w-0">
            <section className="dest-studio__card">
              <h3><BilingualText vi="Hình ảnh đại diện" en="Cover Image" /></h3>
              <div className="dest-studio__image-box">
                {draft.imageUrl?.trim() ? (
                  <ContentImage src={draft.imageUrl.trim()} alt={draft.nameVi || draft.nameEn || 'Destination preview'} loading="eager" />
                ) : (
                  <span className="muted text-xs"><BilingualText vi="Chưa có đường dẫn ảnh" en="No image URL provided" /></span>
                )}
              </div>
              <div className="dest-studio__field">
                <label htmlFor="dest-imageUrl">
                  <BilingualText vi="Đường dẫn ảnh (URL)" en="Image URL" />
                </label>
                <input
                  id="dest-imageUrl"
                  maxLength={2048}
                  disabled={busy}
                  className={`dest-studio__input${fieldErrors.imageUrl ? ' is-invalid' : ''}`}
                  value={draft.imageUrl}
                  onChange={(e) => updateField('imageUrl', e.target.value)}
                  placeholder="https://..."
                />
                {fieldErrors.imageUrl && <p className="dest-studio__error"><BilingualText vi={fieldErrors.imageUrl.vi} en={fieldErrors.imageUrl.en} /></p>}
              </div>
            </section>

            <section className="dest-studio__card">
              <h3><BilingualText vi="Thông tin hệ thống" en="System Info" /></h3>
              <dl className="dest-studio__meta-list">
                <dt>ID</dt>
                <dd>#{entry.id}</dd>
                <dt><BilingualText vi="Trạng thái" en="Status" /></dt>
                <dd><DestinationStatusBadge status={entry.status} /></dd>
                <dt><BilingualText vi="Ngày tạo" en="Created at" /></dt>
                <dd>{destinationDate(entry.createdAt)}</dd>
                <dt><BilingualText vi="Cập nhật gần nhất" en="Updated at" /></dt>
                <dd>{destinationDate(entry.updatedAt)}</dd>
                {entry.publishedAt && (
                  <>
                    <dt><BilingualText vi="Ngày xuất bản" en="Published at" /></dt>
                    <dd>{destinationDate(entry.publishedAt)}</dd>
                  </>
                )}
              </dl>
            </section>
          </aside>
        </div>
      )}

      {/* Tab 2: Bilingual Introduction Content (2 Columns) */}
      {activeTab === 'content' && (
        <div className="dest-studio__grid-bilingual">
          <section className="dest-studio__card">
            <h2><BilingualText vi="Nội dung Tiếng Việt" en="Vietnamese Content" /></h2>
            <div className="dest-studio__field">
              <label htmlFor="dest-shortVi">
                <BilingualText vi="Mô tả ngắn tiếng Việt" en="Vietnamese short description" />
                <span className={`dest-studio__counter${(draft.shortDescriptionVi || '').length > 500 ? ' is-over' : ''}`}>
                  {(draft.shortDescriptionVi || '').length} / 500
                </span>
              </label>
              <textarea
                id="dest-shortVi"
                lang="vi"
                rows={4}
                maxLength={500}
                disabled={busy}
                className={`dest-studio__input${fieldErrors.shortDescriptionVi ? ' is-invalid' : ''}`}
                value={draft.shortDescriptionVi}
                onChange={(e) => updateField('shortDescriptionVi', e.target.value)}
                placeholder="Tóm tắt 1-2 câu ngắn gọn hiển thị ở danh sách và đầu trang chi tiết..."
              />
              {fieldErrors.shortDescriptionVi && <p className="dest-studio__error"><BilingualText vi={fieldErrors.shortDescriptionVi.vi} en={fieldErrors.shortDescriptionVi.en} /></p>}
            </div>

            <div className="dest-studio__field flex-1">
              <label htmlFor="dest-descVi">
                <BilingualText vi="Nội dung giới thiệu chi tiết tiếng Việt" en="Detailed Vietnamese introduction" />
              </label>
              <textarea
                id="dest-descVi"
                lang="vi"
                rows={11}
                disabled={busy}
                value={draft.descriptionVi}
                onChange={(e) => updateField('descriptionVi', e.target.value)}
                placeholder="Nhập bài giới thiệu chi tiết về địa lý, văn hóa và nét đặc trưng của điểm đến bằng tiếng Việt..."
                style={{ minHeight: 240 }}
              />
            </div>
          </section>

          <section className="dest-studio__card">
            <h2><BilingualText vi="Nội dung Tiếng Anh" en="English Content" /></h2>
            <div className="dest-studio__field">
              <label htmlFor="dest-shortEn">
                <BilingualText vi="Mô tả ngắn tiếng Anh" en="English short description" />
                <span className={`dest-studio__counter${(draft.shortDescriptionEn || '').length > 500 ? ' is-over' : ''}`}>
                  {(draft.shortDescriptionEn || '').length} / 500
                </span>
              </label>
              <textarea
                id="dest-shortEn"
                lang="en"
                rows={4}
                maxLength={500}
                disabled={busy}
                className={`dest-studio__input${fieldErrors.shortDescriptionEn ? ' is-invalid' : ''}`}
                value={draft.shortDescriptionEn}
                onChange={(e) => updateField('shortDescriptionEn', e.target.value)}
                placeholder="Brief 1-2 sentence overview for destination cards and hero banner..."
              />
              {fieldErrors.shortDescriptionEn && <p className="dest-studio__error"><BilingualText vi={fieldErrors.shortDescriptionEn.vi} en={fieldErrors.shortDescriptionEn.en} /></p>}
            </div>

            <div className="dest-studio__field flex-1">
              <label htmlFor="dest-descEn">
                <BilingualText vi="Nội dung giới thiệu chi tiết tiếng Anh" en="Detailed English introduction" />
              </label>
              <textarea
                id="dest-descEn"
                lang="en"
                rows={11}
                disabled={busy}
                value={draft.descriptionEn}
                onChange={(e) => updateField('descriptionEn', e.target.value)}
                placeholder="Write a comprehensive introduction in English about culture, highlights, and travel context..."
                style={{ minHeight: 240 }}
              />
            </div>
          </section>
        </div>
      )}

      {/* Tab 3: Linked Content (4 focused sub-tabs) */}
      {activeTab === 'links' && (
        <section className="dest-studio__card">
          {linksStatus === 'loading' ? (
            <p className="muted"><BilingualText vi="Đang tải dữ liệu liên kết..." en="Loading linked content..." /></p>
          ) : linksStatus === 'error' ? (
            <div className="space-y-3">
              <Notice kind="error"><BilingualText>{linksError}</BilingualText></Notice>
              <button type="button" className="secondary inline-flex items-center gap-1.5" onClick={() => setLinksReloadToken((k) => k + 1)}>
                <RotateCcw size={14} />
                <BilingualText vi="Tải lại liên kết" en="Retry loading links" />
              </button>
            </div>
          ) : (
            <DestinationContentEditor
              destinationId={entry.id}
              region={draft.region}
              editable
              embedded
              disabled={busy}
              linksState={linksState}
              onLinksStateChange={setLinksState}
            />
          )}
        </section>
      )}

      {/* Tab 4: Live Preview using current draft state */}
      {activeTab === 'preview' && (
        <section className="dest-studio__card space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <p className="dest-studio__eyebrow" style={{ marginBottom: 2 }}>
                <BilingualText vi="XEM TRƯỚC HIỂN THỊ LEARNER (CHẾ ĐỘ CHỈ ĐỌC)" en="LEARNER VIEW PREVIEW (READ-ONLY)" />
              </p>
              <p className="m-0 text-xs text-slate-500">
                <BilingualText
                  vi="Hiển thị theo dữ liệu nháp hiện tại kể cả các thay đổi chưa lưu; không tạo dữ liệu học tập hay lưu từ."
                  en="Renders from current draft state including unsaved edits without creating learner progress."
                />
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200" role="group" aria-label={label('Ngôn ngữ xem trước', 'Preview language')}>
              <Globe size={14} className="ml-2 text-slate-500" />
              <button
                type="button"
                role="tab"
                aria-selected={previewLang === 'vi'}
                className={`dest-links-subtab${previewLang === 'vi' ? ' is-active' : ''}`}
                style={{ minHeight: 32, height: 32 }}
                onClick={() => setPreviewLang('vi')}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={previewLang === 'en'}
                className={`dest-links-subtab${previewLang === 'en' ? ' is-active' : ''}`}
                style={{ minHeight: 32, height: 32 }}
                onClick={() => setPreviewLang('en')}
              >
                English
              </button>
            </div>
          </div>

          <div className="destination-detail-page space-y-6">
            <div className="destination-hero card rounded-3xl bg-[#FFFDF9] border border-[#E8E5DF] p-6 sm:p-8 shadow-xs">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="eyebrow text-xs font-bold text-[#EA580C] uppercase tracking-wider">
                    {(() => {
                      const reg = DESTINATION_REGIONS.find((r) => r.value === draft.region);
                      return reg ? (previewLang === 'vi' ? reg.vi : reg.en) : (draft.region || '—');
                    })()}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#253044] m-0">
                  {previewLang === 'vi' ? (draft.nameVi || draft.nameEn || '—') : (draft.nameEn || draft.nameVi || '—')}
                </h2>
                <p className="lead text-sm text-[#64748B] m-0" style={{ whiteSpace: 'pre-wrap' }}>
                  {previewLang === 'vi'
                    ? (draft.shortDescriptionVi || draft.shortDescriptionEn || 'Chưa có mô tả ngắn.')
                    : (draft.shortDescriptionEn || draft.shortDescriptionVi || 'No short description yet.')}
                </p>
              </div>
              <div className="rounded-2xl overflow-hidden shadow-sm border border-[#E8E5DF]" style={{ minHeight: 220, height: 260 }}>
                {draft.imageUrl?.trim() ? (
                  <ContentImage src={draft.imageUrl.trim()} alt={draft.nameVi || draft.nameEn || 'Preview'} className="w-full h-full object-cover" loading="eager" />
                ) : (
                  <div className="w-full h-full bg-slate-100 grid place-items-center text-xs text-slate-400">
                    {previewLang === 'vi' ? 'Chưa có ảnh đại diện' : 'No cover image'}
                  </div>
                )}
              </div>
            </div>

            {(draft.descriptionVi || draft.descriptionEn) && (
              <section className="card bg-white rounded-2xl border border-[#E8E5DF] p-6 space-y-2">
                <h3 className="text-lg font-bold text-[#253044] m-0">
                  {previewLang === 'vi' ? 'Khám phá điểm đến' : 'Explore the destination'}
                </h3>
                <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 14, color: '#334155', lineHeight: 1.7 }}>
                  {previewLang === 'vi'
                    ? (draft.descriptionVi || draft.descriptionEn)
                    : (draft.descriptionEn || draft.descriptionVi)}
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="card bg-white rounded-2xl border border-[#E8E5DF] p-5 space-y-3">
                <h4 className="m-0 text-sm font-extrabold text-[#0F172A] flex items-center gap-1.5">
                  <BookOpen size={15} className="text-[#EA580C]" />
                  {previewLang === 'vi' ? `Từ vựng hữu ích (${linksState.words.length})` : `Useful vocabulary (${linksState.words.length})`}
                </h4>
                {linksState.words.length ? (
                  <ul className="m-0 p-0 list-none space-y-2 text-xs">
                    {linksState.words.map((w) => {
                      const regionVars = previewVariantsByWordId.get(String(w.id))
                        ?? (w.regionalVariants || []).filter((v) => v?.region === draft.region);
                      return (
                        <li key={w.id} className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-100 last:border-0">
                          <div className="min-w-0">
                            <strong className="text-slate-900 block">{w.word}</strong>
                            {regionVars.length > 0 && (
                              <span className="text-[11px] text-[#C2410C] font-medium block">
                                <DestinationRegion value={draft.region} />: {regionVars.map((v) => v.word).join(', ')}
                              </span>
                            )}
                          </div>
                          <AdminStatusBadge status={w.status} size="sm" />
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="muted text-xs m-0">{previewLang === 'vi' ? 'Chưa có từ vựng liên kết.' : 'No linked vocabulary.'}</p>}
              </div>

              <div className="card bg-white rounded-2xl border border-[#E8E5DF] p-5 space-y-3">
                <h4 className="m-0 text-sm font-extrabold text-[#0F172A] flex items-center gap-1.5">
                  <FileText size={15} className="text-[#EA580C]" />
                  {previewLang === 'vi' ? `Văn hóa liên quan (${linksState.cultures.length})` : `Related culture (${linksState.cultures.length})`}
                </h4>
                {linksState.cultures.length ? (
                  <ul className="m-0 p-0 list-none space-y-2 text-xs">
                    {linksState.cultures.map((c) => (
                      <li key={c.id} className="pb-1.5 border-b border-slate-100 last:border-0">
                        <strong className="block text-slate-900">{previewLang === 'vi' ? (c.titleVi || c.title) : (c.titleEn || c.title)}</strong>
                        {c.missing && <small className="text-red-600">{previewLang === 'vi' ? 'Không còn trong thư viện' : 'Unavailable'}</small>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="muted text-xs m-0">{previewLang === 'vi' ? 'Chưa có bài văn hóa liên kết.' : 'No linked culture articles.'}</p>}
              </div>

              <div className="card bg-white rounded-2xl border border-[#E8E5DF] p-5 space-y-3">
                <h4 className="m-0 text-sm font-extrabold text-[#0F172A] flex items-center gap-1.5">
                  <MessageSquare size={15} className="text-[#EA580C]" />
                  {previewLang === 'vi' ? `Hội thoại AI (${linksState.scenarios.length})` : `AI Scenarios (${linksState.scenarios.length})`}
                </h4>
                {linksState.scenarios.length ? (
                  <ul className="m-0 p-0 list-none space-y-2 text-xs">
                    {linksState.scenarios.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 last:border-0">
                        <strong className="text-slate-900">{previewLang === 'vi' ? (s.titleVi || s.title) : (s.titleEn || s.title)}</strong>
                        {s.level && <span className="font-bold text-[#EA580C]">{s.level}</span>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="muted text-xs m-0">{previewLang === 'vi' ? 'Chưa có kịch bản AI.' : 'No linked AI scenarios.'}</p>}
              </div>
            </div>

            {previewCourses.length > 0 && (
              <div className="space-y-3">
                <h4 className="m-0 text-sm font-extrabold text-[#0F172A]">
                  {previewLang === 'vi' ? `Khóa học liên quan (${previewCourses.length})` : `Related courses (${previewCourses.length})`}
                </h4>
                <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                  {previewCourses.map((course) => {
                    const cid = course.courseId ?? course.id;
                    return (
                      <div key={cid} className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
                        <div className="relative aspect-[16/9] bg-slate-900">
                          <CourseThumbnail course={{ id: cid, title: course.title, titleVi: course.titleVi, level: course.level, thumbnailUrl: course.thumbnailUrl }} />
                          {course.level && <span className="absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#EA580C] text-white">{course.level}</span>}
                        </div>
                        <div className="p-3 space-y-1">
                          <strong className="text-xs text-slate-900 block">
                            {previewLang === 'vi' ? (course.titleVi || course.title) : (course.title || course.titleVi)}
                          </strong>
                          <AdminStatusBadge status={course.status || 'PUBLISHED'} size="sm" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Sticky Footer Action Bar */}
      <footer className="dest-studio__footer">
        <div className="flex items-center gap-2">
          <span className={`dest-studio__save-pill ${isDirty ? 'is-dirty' : 'is-clean'}`}>
            {isDirty ? <AlertCircle size={13} /> : <CheckCircle2 size={13} />}
            <BilingualText
              vi={isDirty ? 'Có thay đổi chưa lưu' : 'Đã lưu tất cả thay đổi'}
              en={isDirty ? 'Unsaved changes' : 'All changes saved'}
            />
          </span>
        </div>

        <div className="actions" style={{ margin: 0 }}>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => confirmLeave(() => onExitEdit?.(false))}
          >
            <BilingualText vi="Hủy" en="Cancel" />
          </button>
          <button
            type="button"
            disabled={busy || linksStatus !== 'ready'}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5"
          >
            <Save size={15} />
            <BilingualText vi={busyAction === 'save' ? 'Đang lưu…' : 'Lưu bản nháp'} en={busyAction === 'save' ? 'Saving…' : 'Save draft'} />
          </button>
        </div>
      </footer>
      {confirmationDialog}
    </div>
  );
}
