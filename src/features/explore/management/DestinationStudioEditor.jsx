/**
 * Trình soạn điểm đến: thông tin, ảnh, địa danh, nội dung liên kết; kiểm tra dữ liệu và lưu.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Landmark,
  Link2,
  MapPin,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { Modal } from '@/shared/components/common/Modal';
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

// Các tab của trình soạn.
const STUDIO_TABS = [
  { id: 'general', vi: 'Thông tin chung', en: 'General info', icon: MapPin },
  { id: 'content', vi: 'Nội dung giới thiệu', en: 'Introduction', icon: FileText },
  { id: 'landmarks', vi: 'Địa danh nổi bật', en: 'Landmarks', icon: Landmark },
  { id: 'links', vi: 'Nội dung liên kết', en: 'Linked content', icon: Link2 },
  { id: 'preview', vi: 'Xem trước', en: 'Preview', icon: Eye },
];

// Lỗi thuộc tab nào (để chuyển tới đúng tab).
const ERROR_TAB_MAP = {
  nameVi: 'general',
  nameEn: 'general',
  slug: 'general',
  region: 'general',
  imageUrl: 'general',
  shortDescriptionVi: 'content',
  shortDescriptionEn: 'content',
};

// Kiểm tra dữ liệu bắt buộc.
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

// Kiểm tra URL ảnh hợp lệ.
function validateHttpImageUrl(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (value.length > 2048) {
    return { vi: 'URL ảnh tối đa 2048 ký tự.', en: 'Image URL max 2048 chars.' };
  }
  const lower = value.toLowerCase();
  if (/^(javascript|data|file|blob):/.test(lower) || !/^https?:\/\//.test(lower)) {
    return { vi: 'URL ảnh chỉ chấp nhận http:// hoặc https://.', en: 'Image URL must start with http:// or https://.' };
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { vi: 'URL ảnh chỉ chấp nhận http:// hoặc https://.', en: 'Image URL must use http:// or https://.' };
    }
  } catch {
    return { vi: 'URL ảnh không hợp lệ.', en: 'Invalid image URL.' };
  }
  return null;
}

// Chuẩn hóa danh sách địa danh.
function normalizeLandmarks(items) {
  if (!Array.isArray(items)) return [];
  return [...items]
    .map((item, idx) => ({
      id: item?.id ?? null,
      _clientKey: item?._clientKey || (item?.id != null ? `id-${item.id}` : `new-${idx}-${Date.now()}`),
      slug: item?.slug || '',
      nameVi: item?.nameVi || '',
      nameEn: item?.nameEn || '',
      descriptionVi: item?.descriptionVi || '',
      descriptionEn: item?.descriptionEn || '',
      imageUrl: item?.imageUrl || '',
      imageAttribution: item?.imageAttribution || '',
      displayOrder: Number.isFinite(Number(item?.displayOrder)) ? Number(item.displayOrder) : idx + 1,
    }))
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

// Định dạng địa danh gửi lên API.
function landmarksPayload(items) {
  return (items || []).map((item, idx) => ({
    id: item.id ?? null,
    slug: item.slug?.trim() || undefined,
    nameVi: String(item.nameVi ?? '').trim(),
    nameEn: String(item.nameEn ?? '').trim(),
    descriptionVi: String(item.descriptionVi ?? '').trim(),
    descriptionEn: String(item.descriptionEn ?? '').trim(),
    imageUrl: String(item.imageUrl ?? '').trim(),
    imageAttribution: String(item.imageAttribution ?? '').trim() || undefined,
    displayOrder: Number.isFinite(Number(item.displayOrder)) ? Number(item.displayOrder) : idx + 1,
  }));
}

// Chuỗi hóa trạng thái soạn thảo (để biết có thay đổi chưa lưu).
const serializeEditorState = (draft, linksState, landmarks = []) =>
  JSON.stringify({
    draft,
    landmarks: landmarksPayload(landmarks),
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
  const [landmarks, setLandmarks] = useState(() => normalizeLandmarks(entry?.landmarks));
  const [landmarkModal, setLandmarkModal] = useState(null); // { mode: 'add' | 'edit', index?: number, form: {...} }
  const [landmarkFormErrors, setLandmarkFormErrors] = useState({});
  const [landmarkImgState, setLandmarkImgState] = useState('idle'); // 'idle' | 'loading' | 'loaded' | 'error'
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
    setLandmarks(normalizeLandmarks(entry?.landmarks));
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
        setBaseline(serializeEditorState(destinationDraft(entry), nextLinks, normalizeLandmarks(entry?.landmarks)));
        setLinksStatus('ready');
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        setLinksError(err?.message || label('Không tải được nội dung liên kết.', 'Failed to load linked content.'));
        setLinksStatus('error');
      });

    return () => controller.abort();
  }, [entry, linksReloadToken, label]);

  const currentSerialized = useMemo(() => serializeEditorState(draft, linksState, landmarks), [draft, linksState, landmarks]);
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

      const saved = await destinationManagementService.updateManagement(
        entry.id,
        payload,
        exploreContent,
        landmarksPayload(landmarks),
      );
      const savedEntry = saved?.destination || entry;
      const refreshedLandmarks = normalizeLandmarks(saved?.landmarks ?? savedEntry?.landmarks ?? landmarks);
      const mergedEntry = { ...savedEntry, landmarks: refreshedLandmarks };
      const refreshedLinks = {
        words: saved?.exploreContent?.vocabulary || linksState.words,
        cultures: linksState.cultures,
        scenarios: saved?.exploreContent?.scenarios || linksState.scenarios,
        courses: saved?.exploreContent?.courses || linksState.courses,
      };
      setDraft(destinationDraft(savedEntry));
      setLandmarks(refreshedLandmarks);
      setLinksState(refreshedLinks);
      setBaseline(serializeEditorState(destinationDraft(savedEntry), refreshedLinks, refreshedLandmarks));
      onEntryUpdated?.(mergedEntry);
      return mergedEntry;
    },
    [draft, landmarks, linksState, linksStatus, entry, label, onEntryUpdated],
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
      const msg = err?.status === 409
        ? label('Slug đã tồn tại. Vui lòng nhập slug khác.', 'This slug already exists. Please use another slug.')
        : err?.message || label('Không thể lưu điểm đến.', 'Failed to save destination.');
      setSaveError(msg);
      toast.error(msg);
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
      const msg = err?.message || label('Gửi duyệt thất bại.', 'Failed to submit for review.');
      setSaveError(msg);
      toast.error(msg);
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

  const openAddLandmarkModal = () => {
    const nextOrder = landmarks.length
      ? Math.max(...landmarks.map((l) => Number(l.displayOrder) || 0)) + 1
      : 1;
    setLandmarkFormErrors({});
    setLandmarkImgState('idle');
    setLandmarkModal({
      mode: 'add',
      form: {
        id: null,
        _clientKey: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        slug: '',
        nameVi: '',
        nameEn: '',
        descriptionVi: '',
        descriptionEn: '',
        imageUrl: '',
        imageAttribution: '',
        displayOrder: nextOrder,
      },
    });
  };

  const openEditLandmarkModal = (index) => {
    const item = landmarks[index];
    if (!item) return;
    setLandmarkFormErrors({});
    setLandmarkImgState(item.imageUrl?.trim() ? 'loading' : 'idle');
    setLandmarkModal({
      mode: 'edit',
      index,
      form: { ...item },
    });
  };

  const updateLandmarkField = (field, value) => {
    setLandmarkModal((prev) => (prev ? { ...prev, form: { ...prev.form, [field]: value } } : prev));
    if (field === 'imageUrl') {
      const trimmed = String(value ?? '').trim();
      const urlErr = validateHttpImageUrl(trimmed);
      setLandmarkImgState(!trimmed ? 'idle' : urlErr ? 'error' : 'loading');
    }
    setLandmarkFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const saveLandmarkModal = (event) => {
    event.preventDefault();
    if (!landmarkModal) return;
    const { form, mode, index } = landmarkModal;
    const errors = {};
    if (!String(form.nameVi ?? '').trim()) {
      errors.nameVi = { vi: 'Tên tiếng Việt không được để trống.', en: 'Vietnamese name is required.' };
    }
    if (!String(form.nameEn ?? '').trim()) {
      errors.nameEn = { vi: 'Tên tiếng Anh không được để trống.', en: 'English name is required.' };
    }
    const urlError = validateHttpImageUrl(form.imageUrl);
    if (urlError) {
      errors.imageUrl = urlError;
    }
    if (Object.keys(errors).length > 0) {
      setLandmarkFormErrors(errors);
      return;
    }

    const normalizedItem = {
      ...form,
      nameVi: String(form.nameVi).trim(),
      nameEn: String(form.nameEn).trim(),
      descriptionVi: String(form.descriptionVi ?? '').trim(),
      descriptionEn: String(form.descriptionEn ?? '').trim(),
      imageUrl: String(form.imageUrl ?? '').trim(),
      displayOrder: Number.isFinite(Number(form.displayOrder)) ? Number(form.displayOrder) : landmarks.length + 1,
    };

    setLandmarks((prev) => {
      const next = mode === 'edit' && index != null
        ? prev.map((item, idx) => (idx === index ? normalizedItem : item))
        : [...prev, normalizedItem];
      return [...next].sort((a, b) => a.displayOrder - b.displayOrder);
    });
    setLandmarkModal(null);
    setLandmarkFormErrors({});
  };

  const moveLandmark = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= landmarks.length) return;
    setLandmarks((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy.map((item, idx) => ({ ...item, displayOrder: idx + 1 }));
    });
  };

  const removeLandmark = async (index) => {
    const item = landmarks[index];
    if (!item) return;
    const ok = await confirm({
      tone: 'danger',
      title: label('Xóa địa danh nổi bật?', 'Remove landmark?'),
      description: label(
        `Bạn có chắc muốn xóa "${item.nameVi || item.nameEn}" khỏi danh sách địa danh nổi bật? Thay đổi sẽ có hiệu lực khi lưu bản nháp.`,
        `Remove "${item.nameEn || item.nameVi}" from landmarks? Changes take effect when you save draft.`,
      ),
      confirmLabel: label('Xóa', 'Remove'),
      cancelLabel: label('Hủy', 'Cancel'),
    });
    if (!ok) return;
    setLandmarks((prev) => prev.filter((_, idx) => idx !== index).map((l, idx) => ({ ...l, displayOrder: idx + 1 })));
  };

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

      {/* Tab 3: Landmarks */}
      {activeTab === 'landmarks' && (
        <section className="dest-studio__card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <h2 className="m-0"><BilingualText vi="Địa danh nổi bật" en="Landmarks" /></h2>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF0DC] text-[#EA580C]">
                {landmarks.length}
              </span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={openAddLandmarkModal}
              className="inline-flex items-center gap-1.5"
            >
              <Plus size={15} />
              <BilingualText vi="Thêm địa danh" en="Add landmark" />
            </button>
          </div>

          {landmarks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-2">
              <Landmark size={26} className="mx-auto text-slate-400" />
              <p className="m-0 text-sm font-semibold text-slate-700">
                <BilingualText vi="Chưa có địa danh nổi bật nào" en="No landmarks yet" />
              </p>
              <p className="m-0 text-xs text-slate-500">
                <BilingualText
                  vi="Thêm các địa điểm tiêu biểu kèm hình ảnh và mô tả song ngữ để hiển thị ở trang Khám phá."
                  en="Add notable places with photos and bilingual descriptions to showcase on the Explore page."
                />
              </p>
            </div>
          ) : (
            <ul className="m-0 p-0 list-none space-y-3">
              {landmarks.map((item, idx) => (
                <li
                  key={item._clientKey || item.id || idx}
                  className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl border border-slate-200 bg-white"
                >
                  <div className="w-[120px] h-[90px] rounded-lg overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
                    <ContentImage
                      src={item.imageUrl}
                      alt={item.nameVi || item.nameEn}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-bold">
                        #{item.displayOrder}
                      </span>
                      <strong className="text-sm text-slate-900" lang="vi">{item.nameVi || '—'}</strong>
                      {item.nameEn && (
                        <span className="text-xs text-slate-500" lang="en">· {item.nameEn}</span>
                      )}
                    </div>
                    {(item.descriptionVi || item.descriptionEn) && (
                      <p className="m-0 text-xs text-slate-600 line-clamp-2">
                        {label({ vi: item.descriptionVi || item.descriptionEn, en: item.descriptionEn || item.descriptionVi })}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      className="secondary !px-2 !py-1.5"
                      disabled={busy || idx === 0}
                      aria-label={label('Di chuyển lên', 'Move up')}
                      title={label('Di chuyển lên', 'Move up')}
                      onClick={() => moveLandmark(idx, -1)}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="secondary !px-2 !py-1.5"
                      disabled={busy || idx === landmarks.length - 1}
                      aria-label={label('Di chuyển xuống', 'Move down')}
                      title={label('Di chuyển xuống', 'Move down')}
                      onClick={() => moveLandmark(idx, 1)}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="secondary !px-2.5 !py-1.5 inline-flex items-center gap-1 text-xs"
                      disabled={busy}
                      onClick={() => openEditLandmarkModal(idx)}
                    >
                      <Pencil size={13} />
                      <BilingualText vi="Sửa" en="Edit" />
                    </button>
                    <button
                      type="button"
                      className="secondary !px-2.5 !py-1.5 inline-flex items-center gap-1 text-xs text-red-600"
                      disabled={busy}
                      onClick={() => removeLandmark(idx)}
                    >
                      <Trash2 size={13} />
                      <BilingualText vi="Xóa" en="Remove" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Tab 4: Linked Content (4 focused sub-tabs) */}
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

            {landmarks.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-lg font-bold text-[#253044] m-0">
                  {previewLang === 'vi' ? `Địa danh nổi bật (${landmarks.length})` : `Notable landmarks (${landmarks.length})`}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {landmarks.map((lm, idx) => (
                    <article key={lm._clientKey || lm.id || idx} className="rounded-2xl border border-[#E8E5DF] bg-white overflow-hidden">
                      <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                        <ContentImage
                          src={lm.imageUrl}
                          alt={previewLang === 'vi' ? (lm.nameVi || lm.nameEn) : (lm.nameEn || lm.nameVi)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3.5 space-y-1">
                        <strong className="text-sm font-bold text-[#253044] block">
                          {previewLang === 'vi' ? (lm.nameVi || lm.nameEn) : (lm.nameEn || lm.nameVi)}
                        </strong>
                        {(lm.descriptionVi || lm.descriptionEn) && (
                          <p className="m-0 text-xs text-[#64748B] line-clamp-3">
                            {previewLang === 'vi' ? (lm.descriptionVi || lm.descriptionEn) : (lm.descriptionEn || lm.descriptionVi)}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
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
      {landmarkModal && (
        <Modal
          title={landmarkModal.mode === 'edit'
            ? label('Chỉnh sửa địa danh nổi bật', 'Edit landmark')
            : label('Thêm địa danh nổi bật', 'Add landmark')}
          onClose={() => setLandmarkModal(null)}
          busy={busy}
        >
          <form className="space-y-4 mt-3" onSubmit={saveLandmarkModal}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="dest-studio__field">
                <label htmlFor="lm-nameVi">
                  <span><BilingualText vi="Tên tiếng Việt" en="Vietnamese name" /> <span className="dest-studio__required">*</span></span>
                </label>
                <input
                  id="lm-nameVi"
                  lang="vi"
                  maxLength={150}
                  className={`dest-studio__input${landmarkFormErrors.nameVi ? ' is-invalid' : ''}`}
                  value={landmarkModal.form.nameVi}
                  onChange={(e) => updateLandmarkField('nameVi', e.target.value)}
                  placeholder="Ví dụ: Hồ Hoàn Kiếm"
                />
                {landmarkFormErrors.nameVi && (
                  <p className="dest-studio__error"><BilingualText vi={landmarkFormErrors.nameVi.vi} en={landmarkFormErrors.nameVi.en} /></p>
                )}
              </div>

              <div className="dest-studio__field">
                <label htmlFor="lm-nameEn">
                  <span><BilingualText vi="Tên tiếng Anh" en="English name" /> <span className="dest-studio__required">*</span></span>
                </label>
                <input
                  id="lm-nameEn"
                  lang="en"
                  maxLength={150}
                  className={`dest-studio__input${landmarkFormErrors.nameEn ? ' is-invalid' : ''}`}
                  value={landmarkModal.form.nameEn}
                  onChange={(e) => updateLandmarkField('nameEn', e.target.value)}
                  placeholder="e.g. Hoan Kiem Lake"
                />
                {landmarkFormErrors.nameEn && (
                  <p className="dest-studio__error"><BilingualText vi={landmarkFormErrors.nameEn.vi} en={landmarkFormErrors.nameEn.en} /></p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="dest-studio__field">
                <label htmlFor="lm-descVi">
                  <BilingualText vi="Mô tả ngắn tiếng Việt" en="Vietnamese description" />
                </label>
                <textarea
                  id="lm-descVi"
                  lang="vi"
                  rows={3}
                  maxLength={500}
                  className="dest-studio__input"
                  value={landmarkModal.form.descriptionVi}
                  onChange={(e) => updateLandmarkField('descriptionVi', e.target.value)}
                  placeholder="Mô tả ngắn gọn về địa danh..."
                />
              </div>

              <div className="dest-studio__field">
                <label htmlFor="lm-descEn">
                  <BilingualText vi="Mô tả ngắn tiếng Anh" en="English description" />
                </label>
                <textarea
                  id="lm-descEn"
                  lang="en"
                  rows={3}
                  maxLength={500}
                  className="dest-studio__input"
                  value={landmarkModal.form.descriptionEn}
                  onChange={(e) => updateLandmarkField('descriptionEn', e.target.value)}
                  placeholder="Short description of the landmark..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="dest-studio__field sm:col-span-2">
                <label htmlFor="lm-imageUrl">
                  <BilingualText vi="Đường dẫn ảnh (URL)" en="Image URL" />
                </label>
                <input
                  id="lm-imageUrl"
                  type="url"
                  maxLength={2048}
                  className={`dest-studio__input${landmarkFormErrors.imageUrl ? ' is-invalid' : ''}`}
                  value={landmarkModal.form.imageUrl}
                  onChange={(e) => updateLandmarkField('imageUrl', e.target.value)}
                  placeholder="https://..."
                />
                {landmarkFormErrors.imageUrl && (
                  <p className="dest-studio__error"><BilingualText vi={landmarkFormErrors.imageUrl.vi} en={landmarkFormErrors.imageUrl.en} /></p>
                )}
              </div>

              <div className="dest-studio__field">
                <label htmlFor="lm-order">
                  <BilingualText vi="Thứ tự hiển thị" en="Display order" />
                </label>
                <input
                  id="lm-order"
                  type="number"
                  min={1}
                  className="dest-studio__input"
                  value={landmarkModal.form.displayOrder}
                  onChange={(e) => updateLandmarkField('displayOrder', e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 block">
                <BilingualText vi="Xem trước ảnh" en="Image preview" />
              </span>
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 h-[170px] flex items-center justify-center">
                {landmarkModal.form.imageUrl?.trim() && !validateHttpImageUrl(landmarkModal.form.imageUrl) ? (
                  <>
                    <ContentImage
                      src={landmarkModal.form.imageUrl.trim()}
                      alt={landmarkModal.form.nameVi || landmarkModal.form.nameEn || 'Landmark preview'}
                      className="w-full h-full object-cover"
                      loading="eager"
                      onLoad={() => setLandmarkImgState('loaded')}
                      onError={() => setLandmarkImgState('error')}
                    />
                    {landmarkImgState === 'loading' && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-slate-900/70 text-white text-[11px]">
                        <BilingualText vi="Đang tải ảnh…" en="Loading image…" />
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-xs text-slate-400">
                    {landmarkModal.form.imageUrl?.trim()
                      ? label('URL ảnh không hợp lệ (chỉ hỗ trợ http:// hoặc https://).', 'Invalid image URL (http:// or https:// only).')
                      : label('Nhập URL ảnh để xem trước.', 'Enter an image URL to preview.')}
                  </span>
                )}
              </div>
            </div>

            <div className="actions justify-end pt-2" style={{ margin: 0 }}>
              <button type="button" className="secondary" onClick={() => setLandmarkModal(null)}>
                <BilingualText vi="Hủy" en="Cancel" />
              </button>
              <button type="submit">
                <BilingualText
                  vi={landmarkModal.mode === 'edit' ? 'Cập nhật địa danh' : 'Thêm địa danh'}
                  en={landmarkModal.mode === 'edit' ? 'Update landmark' : 'Add landmark'}
                />
              </button>
            </div>
          </form>
        </Modal>
      )}
      {confirmationDialog}
    </div>
  );
}
