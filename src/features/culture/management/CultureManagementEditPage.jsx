/**
 * Trang soạn/sửa bài văn hóa: nội dung song ngữ, ảnh, từ vựng, gửi duyệt.
 */
import { BilingualText, vietnameseLabel, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { backOfficeCultureAiService } from '@/features/ai/api/backOfficeCultureAiService';
import { useAuth } from '@/features/auth/context/AuthContext';
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, Clock, Eye, FileSpreadsheet, FileText, Globe, MapPin, MessageSquare, Pencil, Plus, Search, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { CultureArticleWorkbookPanel } from '@/features/culture/management/CultureArticleWorkbookPanel';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
import { AdminStatusBadge } from '@/shared/components/common/AdminStatusBadge';
import { destinationExploreService } from '@/features/explore/api/destinationExploreService';
import { courseLinkService } from '@/features/learning/api/courseLinkService';
import { RelatedCoursesManager } from '@/features/learning/management/components/RelatedCoursesManager';

const tabClass = (active) => `!min-h-0 !min-w-0 h-9 px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer !border-0 ${
  active ? '!bg-[#EA580C] !text-white shadow-sm' : '!bg-transparent !text-slate-600 hover:!text-slate-900 hover:!bg-white/60'
}`;

// Màu theo trạng thái bài viết.
const STATUS_STYLE = {
  DRAFT: { bg: '#f1f5f9', fg: '#475569', border: '#cbd5e1', vi: 'Bản nháp', en: 'Draft' },
  IN_REVIEW: { bg: '#eff6ff', fg: '#1d4ed8', border: '#bfdbfe', vi: 'Chờ Admin duyệt', en: 'In Review' },
  REJECTED: { bg: '#fef2f2', fg: '#b91c1c', border: '#fecaca', vi: 'Cần chỉnh sửa', en: 'Needs Revision' },
  PUBLISHED: { bg: '#f0fdf4', fg: '#15803d', border: '#bbf7d0', vi: 'Đã xuất bản', en: 'Published' },
  ARCHIVED: { bg: '#f8fafc', fg: '#64748b', border: '#e2e8f0', vi: 'Đã lưu trữ', en: 'Archived' },
};

// Trang soạn bài.
export function CultureManagementEditPage() {
  useTextLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAdmin, isContentCreator, user } = useAuth();
  const cultureBasePath = isAdmin ? '/admin/culture' : '/content/culture';
  const destinationBasePath = isAdmin ? '/admin/destinations' : '/content/destinations';
  const isNew = !id || id === 'new';

  const [categories, setCategories] = useState([]);

  const [formData, setFormData] = useState({
    id: '',
    title: '',
    subtitle: '',
    category: 'culinary',
    categoryName: 'Food (Ẩm thực)',
    region: 'Toàn quốc',
    recommendedLevel: '',
    topic: '',
    destination: 'Hà Nội',
    author: 'Biên tập viên Hola',
    authorRole: 'Chuyên gia văn hóa ẩm thực',
    readTime: '5 phút đọc',
    status: 'DRAFT',
    coverImage: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=80',
    summary: '',
    content: '',
    usefulPhrases: [
      { word: '', pronunciation: '', meaning: '', context: '' },
    ],
  });

  // 'import' | 'editor' | 'preview'. Admins land on the preview: they review, they do not author.
  const [activeTab, setActiveTab] = useState(() => (
    isNew && searchParams.get('mode') === 'import' ? 'import' : isAdmin ? 'preview' : 'editor'
  ));
  const [toastMessage, setToastMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [editReasonInput, setEditReasonInput] = useState('');
  const [primaryScenarioId, setPrimaryScenarioId] = useState('');
  const [primaryScenarioObj, setPrimaryScenarioObj] = useState(null);
  const [scenarioOptions, setScenarioOptions] = useState([]);
  const [scenarioSearch, setScenarioSearch] = useState('');
  const [pickingScenario, setPickingScenario] = useState(false);
  const [culturalComparisons, setCulturalComparisons] = useState([]);
  const [articleOptions, setArticleOptions] = useState([]);
  const [comparisonSearch, setComparisonSearch] = useState('');
  const [linkedDestinations, setLinkedDestinations] = useState([]);
  const [linkedCourses, setLinkedCourses] = useState([]);
  const [inferredCourses, setInferredCourses] = useState([]);

  useEffect(() => {
    let mounted = true;

    backOfficeCultureAiService.getCategories().then((res) => {
      if (mounted && Array.isArray(res)) setCategories(res);
    });

    destinationExploreService.scenarios()
      .then((res) => {
        if (mounted && Array.isArray(res)) setScenarioOptions(res);
      })
      .catch(() => {
        if (mounted) setScenarioOptions(backOfficeCultureAiService.getScenarios() || []);
      });

    backOfficeCultureAiService.getArticles()
      .then((res) => {
        if (mounted && Array.isArray(res)) setArticleOptions(res);
      })
      .catch(() => {});

    if (!isNew) {
      backOfficeCultureAiService.getArticle(id).then((existing) => {
        if (!mounted || !existing) return;
        setFormData({
          ...existing,
          category: existing.category || existing.categoryId || 'culinary',
          usefulPhrases: existing.usefulPhrases || [],
        });
        setPrimaryScenarioId(existing.primaryScenario?.id || existing.primaryScenarioId || '');
        setPrimaryScenarioObj(existing.primaryScenario || null);
        setLinkedDestinations(Array.isArray(existing.linkedDestinations) ? existing.linkedDestinations : []);
        const rawComparisons = Array.isArray(existing.culturalComparisons) ? existing.culturalComparisons : [];
        setCulturalComparisons(
          [...rawComparisons]
            .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
            .map((c, idx) => ({
              comparedArticleId: c.comparedArticleId || c.articleId,
              titleVi: c.titleVi || c.title || '',
              titleEn: c.titleEn || '',
              coverImage: c.coverImage || '',
              categoryNameVi: c.categoryNameVi || '',
              categoryNameEn: c.categoryNameEn || '',
              topicVi: c.topicVi || '',
              topicEn: c.topicEn || '',
              noteVi: c.noteVi || '',
              noteEn: c.noteEn || '',
              displayOrder: c.displayOrder ?? idx + 1,
            })),
        );
      });
      courseLinkService.getCultureCourses(id)
        .then((links) => {
          if (!mounted || !links) return;
          setLinkedCourses(links.directCourses || []);
          setInferredCourses(links.inferredCourses || []);
        })
        .catch(() => {
          if (!mounted) return;
          setLinkedCourses([]);
          setInferredCourses([]);
        });
    } else {
      setLinkedCourses([]);
      setInferredCourses([]);
    }

    return () => {
      mounted = false;
    };
  }, [id, isNew]);

  // Same permission rules as the AI scenario builder.
  const ownsOrUnassigned = !formData.createdBy || String(formData.createdBy) === String(user?.userId ?? user?.id);
  const canEdit = isContentCreator && !isAdmin && (isNew || (['DRAFT', 'REJECTED'].includes(formData.status) && ownsOrUnassigned));
  const canReview = isAdmin && !isNew && formData.status === 'IN_REVIEW';
  const canRequestEdit = isContentCreator && !isAdmin && !isNew && formData.status === 'PUBLISHED' && ownsOrUnassigned && formData.editRequestStatus !== 'PENDING';
  const canReviewEditRequest = isAdmin && !isNew && formData.status === 'PUBLISHED' && formData.editRequestStatus === 'PENDING';

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const handleCategoryChange = (catId) => {
    const selected = categories.find(c => c.id === catId || c.slug === catId || (c.slug || c.id) === catId);
    setFormData(prev => ({
      ...prev,
      category: selected?.id || catId,
      categoryName: selected?.name || 'Khác',
    }));
  };

  const handlePhraseChange = (index, field, value) => {
    const list = [...formData.usefulPhrases];
    list[index][field] = value;
    setFormData(prev => ({ ...prev, usefulPhrases: list }));
  };

  const handleAddPhrase = () => {
    setFormData(prev => ({
      ...prev,
      usefulPhrases: [
        ...prev.usefulPhrases,
        { word: '', pronunciation: '', meaning: '', context: '' },
      ],
    }));
  };

  const handleRemovePhrase = (index) => {
    setFormData(prev => ({
      ...prev,
      usefulPhrases: prev.usefulPhrases.filter((_, idx) => idx !== index),
    }));
  };

  const resolvedPrimaryScenario = primaryScenarioId
    ? (scenarioOptions.find((s) => String(s.id) === String(primaryScenarioId)) || primaryScenarioObj || { id: primaryScenarioId })
    : null;

  const filteredScenarioOptions = scenarioOptions.filter((s) => {
    const q = scenarioSearch.trim().toLowerCase();
    if (!q) return true;
    return [s.titleVi, s.titleEn, s.title, s.level, s.destination]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  }).slice(0, 12);

  const currentArticleId = String(formData.id || (isNew ? '' : id) || '');
  const addedComparisonIds = new Set(culturalComparisons.map((c) => String(c.comparedArticleId)));
  const filteredComparisonCandidates = articleOptions.filter((a) => {
    const aid = String(a.id || '');
    if (!aid || aid === currentArticleId || addedComparisonIds.has(aid)) return false;
    const q = comparisonSearch.trim().toLowerCase();
    if (!q) return false;
    return [a.titleVi, a.titleEn, a.title, a.destination, a.region]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  }).slice(0, 8);

  const addComparisonArticle = (article) => {
    if (!article?.id) return;
    setCulturalComparisons((prev) => {
      if (prev.some((c) => String(c.comparedArticleId) === String(article.id))) return prev;
      return [
        ...prev,
        {
          comparedArticleId: article.id,
          titleVi: article.titleVi || article.title || '',
          titleEn: article.titleEn || '',
          coverImage: article.coverImage || '',
          categoryNameVi: article.categoryNameVi || article.categoryName || '',
          categoryNameEn: article.categoryNameEn || '',
          topicVi: '',
          topicEn: '',
          noteVi: '',
          noteEn: '',
          displayOrder: prev.length + 1,
        },
      ];
    });
    setComparisonSearch('');
  };

  const updateComparisonField = (index, field, value) => {
    setCulturalComparisons((prev) => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  };

  const moveComparison = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= culturalComparisons.length) return;
    setCulturalComparisons((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy.map((item, idx) => ({ ...item, displayOrder: idx + 1 }));
    });
  };

  const removeComparison = (index) => {
    setCulturalComparisons((prev) => prev.filter((_, idx) => idx !== index).map((item, idx) => ({ ...item, displayOrder: idx + 1 })));
  };

  const handleSubmit = async (e, overrideStatus) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!formData.title?.trim()) {
      toast.error(bilingualLabel('Vui lòng nhập tiêu đề bài viết.', 'Please enter an article title.'));
      return;
    }

    if (!canEdit) return;
    const submitForReview = overrideStatus === 'IN_REVIEW';

    const payload = {
      ...formData,
      // A "needs revision" article keeps that status (and the Admin note) until it is resubmitted.
      status: formData.status === 'REJECTED' ? 'REJECTED' : 'DRAFT',
      id: isNew ? undefined : formData.id,
      usefulPhrases: formData.usefulPhrases.filter(p => p.word?.trim()),
      primaryScenarioId: primaryScenarioId || null,
      culturalComparisons: culturalComparisons.map((c, idx) => ({
        comparedArticleId: c.comparedArticleId,
        topicVi: String(c.topicVi ?? '').trim(),
        topicEn: String(c.topicEn ?? '').trim(),
        noteVi: String(c.noteVi ?? '').trim(),
        noteEn: String(c.noteEn ?? '').trim(),
        displayOrder: idx + 1,
      })),
    };

    setIsSubmitting(true);
    try {
      const saved = await backOfficeCultureAiService.saveArticle(payload);
      const savedId = saved?.id || formData.id || (!isNew ? id : '');
      if (savedId) {
        await courseLinkService.saveCultureCourses(
          savedId,
          linkedCourses
            .map((c) => Number(c.courseId ?? c.id))
            .filter((cid) => Number.isInteger(cid) && cid > 0),
        );
      }
      if (submitForReview) {
        await backOfficeCultureAiService.submitArticleReview(savedId);
      }
      let successMsg = 'Đã lưu bài viết văn hóa thành công!';
      if (submitForReview) {
        successMsg = 'Đã gửi bài viết cho Admin phê duyệt!';
      }
      showToast(bilingualLabel(successMsg));
      toast.success(bilingualLabel(successMsg));
      setTimeout(() => {
        navigate(cultureBasePath);
      }, 700);
    } catch (err) {
      toast.error(bilingualLabel(err.message || 'Lỗi khi lưu bài viết.'));
      setIsSubmitting(false);
    }
  };

  const runGovernance = async (action, successMsg, { leave = true } = {}) => {
    setIsSubmitting(true);
    try {
      const updated = await action();
      toast.success(successMsg);
      if (leave) {
        navigate(cultureBasePath);
      } else if (updated && updated.id) {
        setFormData(prev => ({ ...prev, ...updated, usefulPhrases: prev.usefulPhrases }));
      }
      return true;
    } catch (err) {
      toast.error(err?.message || bilingualLabel('Không thể xử lý yêu cầu.', 'Failed to process the request.'));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminDecision = (decision) => {
    if (decision === 'REJECT' && !reviewNoteInput.trim()) {
      toast.error(bilingualLabel('Vui lòng nhập nhận xét cần chỉnh sửa.', 'Please enter revision feedback.'));
      return;
    }
    runGovernance(
      () => backOfficeCultureAiService.reviewArticle(formData.id || id, decision, reviewNoteInput.trim()),
      decision === 'APPROVE'
        ? bilingualLabel('Bài viết đã được phê duyệt và xuất bản!', 'Article approved and published!')
        : bilingualLabel('Đã gửi yêu cầu chỉnh sửa cho Content Creator.', 'Sent revision request to Content Creator.'),
    );
  };

  const handleRequestEdit = () => {
    if (!editReasonInput.trim()) return;
    runGovernance(
      () => backOfficeCultureAiService.requestArticleEdit(formData.id || id, editReasonInput.trim()),
      bilingualLabel('Đã gửi yêu cầu chỉnh sửa cho Admin.', 'Edit request sent to Admin.'),
      { leave: false },
    ).then(ok => { if (ok) setEditReasonInput(''); });
  };

  const handleEditRequestDecision = (decision) => {
    if (decision === 'REJECT' && !reviewNoteInput.trim()) {
      toast.error(bilingualLabel('Vui lòng nhập phản hồi khi từ chối.', 'Please enter a reason for rejecting.'));
      return;
    }
    runGovernance(
      () => backOfficeCultureAiService.reviewArticleEditRequest(formData.id || id, decision, reviewNoteInput.trim()),
      decision === 'APPROVE'
        ? bilingualLabel('Đã duyệt. Bài viết được chuyển về bản nháp để chỉnh sửa.', 'Approved. The article moved back to draft for editing.')
        : bilingualLabel('Đã từ chối yêu cầu chỉnh sửa.', 'Edit request rejected.'),
    );
  };

  const status = isNew ? 'DRAFT' : (formData.status || 'DRAFT');
  const statusStyle = STATUS_STYLE[status] || STATUS_STYLE.DRAFT;
  const hasGovernancePanel = !isNew && (
    canReview || canReviewEditRequest || canRequestEdit
    || (status === 'REJECTED' && formData.reviewNote)
    || formData.editRequestStatus === 'PENDING'
    || (formData.editRequestStatus === 'REJECTED' && status === 'PUBLISHED' && !isAdmin)
    || (status === 'IN_REVIEW' && !isAdmin)
  );

  return (
    <div className="admin-content">
      {toastMessage && (
        <div style={{ position: 'fixed', top: '24px', right: '24px', background: 'var(--color-ink)', color: 'var(--color-surface)', padding: '12px 20px', borderRadius: '10px', zIndex: 9999, fontWeight: 700 }}>
          <BilingualText>{toastMessage}</BilingualText>
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '14px' }}>
        <div>
          <nav style={{ fontSize: '13px', color: 'var(--text-secondary, #64748B)', marginBottom: '6px' }}>
            <Link to={cultureBasePath} style={{ color: 'var(--primary-orange, #F97316)', textDecoration: 'none', fontWeight: 600 }}><BilingualText>{"← Quay lại danh sách bài viết"}</BilingualText></Link>
          </nav>
          <h1 style={{ margin: 0, fontSize: '30px' }}>
            <BilingualText
              vi={isNew ? 'Soạn thảo bài viết văn hóa mới' : `${isAdmin ? 'Kiểm duyệt bài viết: ' : canEdit ? 'Biên tập: ' : 'Bài viết: '}${formData.titleVi || formData.title || ''}`}
              en={isNew ? 'New culture article' : `${isAdmin ? 'Review article: ' : canEdit ? 'Edit: ' : 'Article: '}${formData.titleEn || formData.title || ''}`}
            />
          </h1>
        </div>

        <div className="culture-editor-actions" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div
            role="tablist"
            aria-label={bilingualLabel('Chế độ biên soạn bài viết', 'Article studio mode')}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#f4f1ec] border border-[#e6dfd5]"
          >
            {isNew && canEdit && (
              <button type="button" role="tab" aria-selected={activeTab === 'import'} className={tabClass(activeTab === 'import')} onClick={() => setActiveTab('import')}>
                <FileSpreadsheet size={15} />
                <BilingualText vi="Import từ Excel" en="Import from Excel" />
              </button>
            )}
            <button type="button" role="tab" aria-selected={activeTab === 'editor'} className={tabClass(activeTab === 'editor')} onClick={() => setActiveTab('editor')}>
              <FileText size={15} />
              <BilingualText vi={canEdit ? 'Trình biên tập' : 'Nội dung bài viết'} en={canEdit ? 'Editor' : 'Article content'} />
            </button>
            <button type="button" role="tab" aria-selected={activeTab === 'preview'} className={tabClass(activeTab === 'preview')} onClick={() => setActiveTab('preview')}>
              <Eye size={15} />
              <BilingualText vi="Xem trước" en="Preview" />
            </button>
          </div>

          {canEdit && activeTab !== 'import' && (
            <>
              <button
                type="button"
                className="button secondary"
                disabled={isSubmitting}
                onClick={(e) => handleSubmit(e, 'DRAFT')}
                style={{ fontSize: '13px', cursor: 'pointer' }}
              >
                <BilingualText>{isSubmitting ? 'Đang lưu...' : 'Lưu bản nháp'}</BilingualText>
              </button>
              <button
                type="button"
                className="button"
                disabled={isSubmitting}
                onClick={(e) => handleSubmit(e, 'IN_REVIEW')}
                style={{
                  background: 'var(--primary-orange, #F97316)',
                  borderColor: 'var(--primary-orange, #F97316)',
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Send size={14} strokeWidth={2.2} />
                <BilingualText vi="Gửi kiểm duyệt" en="Submit for Review" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Review governance: same panels as the AI scenario builder */}
      {hasGovernancePanel && activeTab !== 'import' && (
        <div className="admin-card" style={{ marginBottom: '20px', display: 'grid', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <ShieldCheck size={18} style={{ color: '#c2410c' }} />
            <strong style={{ fontSize: '15px', color: 'var(--color-ink)' }}>
              <BilingualText vi="Kiểm duyệt bài viết" en="Article review" />
            </strong>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 700, background: statusStyle.bg, color: statusStyle.fg, border: `1px solid ${statusStyle.border}` }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }} />
              <BilingualText vi={statusStyle.vi} en={statusStyle.en} />
            </span>
          </div>

          {status === 'REJECTED' && formData.reviewNote && (
            <div style={{ padding: '12px 14px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '13px', lineHeight: 1.5 }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                <AlertCircle size={15} />
                <BilingualText vi="Nhận xét từ Admin:" en="Admin review note:" />
              </strong>
              <span style={{ whiteSpace: 'pre-line' }}>{formData.reviewNote}</span>
            </div>
          )}

          {status === 'IN_REVIEW' && !isAdmin && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '8px', background: '#eff6ff', color: '#1d4ed8', fontSize: '13px' }}>
              <Clock size={16} />
              <BilingualText
                vi="Bài viết đang chờ Admin phê duyệt. Nội dung tạm khóa chỉnh sửa trong thời gian xét duyệt."
                en="The article is awaiting Admin review. Editing is locked during review."
              />
            </div>
          )}

          {formData.editRequestStatus === 'PENDING' && status === 'PUBLISHED' && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '13px', lineHeight: 1.5 }}>
              <Clock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong><BilingualText vi="Yêu cầu mở chỉnh sửa đang chờ Admin duyệt. " en="Edit request awaiting Admin approval. " /></strong>
                {formData.editRequestReason}
              </span>
            </div>
          )}

          {formData.editRequestStatus === 'REJECTED' && status === 'PUBLISHED' && !isAdmin && (
            <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '13px', lineHeight: 1.5 }}>
              <strong><BilingualText vi="Yêu cầu chỉnh sửa đã bị từ chối: " en="Edit request was rejected: " /></strong>
              {formData.editRequestReviewNote || bilingualLabel('Không có phản hồi.', 'No feedback.')}
            </div>
          )}

          {canRequestEdit && (
            <div>
              <p style={{ margin: '0 0 8px', fontSize: '12.5px', color: 'var(--color-muted)', lineHeight: 1.5 }}>
                <BilingualText
                  vi="Bài viết đã xuất bản. Nêu rõ lý do cần cập nhật; bài viết vẫn hiển thị với học viên cho đến khi Admin duyệt yêu cầu."
                  en="This article is published. Describe what needs updating; it stays live for learners until Admin approves the request."
                />
              </p>
              <textarea
                rows={3}
                maxLength={2000}
                value={editReasonInput}
                onChange={e => setEditReasonInput(e.target.value)}
                placeholder={bilingualLabel('Ví dụ: cập nhật giá vé và thêm 2 cụm từ hữu ích...', 'e.g. update ticket prices and add 2 useful phrases...')}
                disabled={isSubmitting}
              />
              <button
                type="button"
                className="button"
                disabled={isSubmitting || !editReasonInput.trim()}
                onClick={handleRequestEdit}
                style={{ marginTop: '10px', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Pencil size={15} />
                <BilingualText vi="Gửi yêu cầu chỉnh sửa" en="Submit edit request" />
              </button>
            </div>
          )}

          {(canReview || canReviewEditRequest) && (
            <div>
              <label style={{ fontSize: '13px' }}>
                <BilingualText
                  vi={canReview ? 'Nhận xét cho người biên soạn (bắt buộc khi yêu cầu chỉnh sửa)' : 'Phản hồi của Admin (bắt buộc khi từ chối)'}
                  en={canReview ? 'Feedback for the Content Creator (required to request revisions)' : 'Admin response (required to reject)'}
                />
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={reviewNoteInput}
                  onChange={e => setReviewNoteInput(e.target.value)}
                  placeholder={canReview
                    ? bilingualLabel('Nêu nội dung cần chỉnh sửa nếu từ chối...', 'Specify required revisions if rejecting...')
                    : bilingualLabel('Ghi chú cho Content Creator...', 'Note for the Content Creator...')}
                  disabled={isSubmitting}
                  style={{ marginTop: '6px' }}
                />
              </label>
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="button"
                  disabled={isSubmitting}
                  onClick={() => (canReview ? handleAdminDecision('APPROVE') : handleEditRequestDecision('APPROVE'))}
                  style={{ fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  {canReview ? <Globe size={15} /> : <CheckCircle2 size={15} />}
                  <BilingualText
                    vi={canReview ? 'Phê duyệt & xuất bản' : 'Duyệt & mở quyền chỉnh sửa'}
                    en={canReview ? 'Approve & publish' : 'Approve & unlock editing'}
                  />
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={isSubmitting || !reviewNoteInput.trim()}
                  onClick={() => (canReview ? handleAdminDecision('REJECT') : handleEditRequestDecision('REJECT'))}
                  style={{ fontSize: '13px', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                >
                  <BilingualText
                    vi={canReview ? 'Yêu cầu chỉnh sửa' : 'Từ chối yêu cầu'}
                    en={canReview ? 'Request revisions' : 'Reject request'}
                  />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'import' && isNew && canEdit ? (
        <CultureArticleWorkbookPanel basePath={cultureBasePath} busy={isSubmitting} onBusyChange={setIsSubmitting} />
      ) : activeTab === 'editor' || activeTab === 'import' ? (
        <form onSubmit={handleSubmit}>
          {!canEdit && (
            <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: 'var(--color-muted)' }}>
              <BilingualText
                vi={isAdmin
                  ? 'Admin xem bài viết ở chế độ chỉ đọc để tách biệt việc biên soạn và kiểm duyệt.'
                  : 'Bài viết đang ở chế độ chỉ đọc. Chỉ bài Bản nháp hoặc Cần chỉnh sửa mới sửa được.'}
                en={isAdmin
                  ? 'Admins see articles read-only to keep authoring and review separate.'
                  : 'This article is read-only. Only Draft or Needs Revision articles can be edited.'}
              />
            </p>
          )}
          <fieldset disabled={!canEdit || isSubmitting} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', alignItems: 'start' }}>
            {/* Left Column: Title, Content, Phrases */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="admin-card">
                <label><BilingualText>{"Tiêu đề bài viết:"}</BilingualText><input
                    type="text"
                    required
                    value={formData.title ?? ''}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                    placeholder={vietnameseLabel("Ví dụ: Văn hóa Cà phê Phin - Nét sống chậm của người Việt")}
                  />
                </label>

                <label style={{ marginTop: '14px' }}><BilingualText>{"Phụ đề / Tiêu đề phụ:"}</BilingualText><input
                    type="text"
                    value={formData.subtitle ?? ''}
                    onChange={e => setFormData({ ...formData, subtitle: e.target.value })}
                    placeholder={vietnameseLabel("Mô tả ngắn gọn, thu hút người học")}
                  />
                </label>

                <label style={{ marginTop: '14px' }}><BilingualText>{"Tóm tắt bài viết:"}</BilingualText><textarea
                    rows={3}
                    value={formData.summary ?? ''}
                    onChange={e => setFormData({ ...formData, summary: e.target.value })}
                    placeholder={vietnameseLabel("Tóm tắt sơ lược 2-3 câu về nội dung bài viết...")}
                  />
                </label>
              </div>

              <div className="admin-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ margin: 0, fontWeight: 700 }}><BilingualText>{"Nội dung chi tiết bài viết:"}</BilingualText></label>
                  <span style={{ fontSize: '12px', color: 'var(--color-muted)' }}><BilingualText>{"(Hỗ trợ xuống dòng và các đoạn văn)"}</BilingualText></span>
                </div>
                <textarea
                  rows={14}
                  required
                  value={formData.content ?? ''}
                  onChange={e => setFormData({ ...formData, content: e.target.value })}
                  placeholder={vietnameseLabel("Soạn thảo nội dung bài viết tại đây...")}
                  style={{ lineHeight: 1.6, fontSize: '15px' }}
                />
              </div>

              {/* Useful Phrases Box */}
              <div className="admin-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"Từ vựng & Cụm từ hữu ích kèm bài viết"}</BilingualText></h3>
                    <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', color: 'var(--color-muted)' }}><BilingualText>{"Giúp học viên học từ ngữ xuất hiện trong bài viết văn hóa này"}</BilingualText></p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPhrase}
                    className="button secondary"
                    style={{ fontSize: '12px', padding: '6px 12px' }}
                  ><BilingualText>{"+ Thêm từ vựng"}</BilingualText></button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {formData.usefulPhrases.map((phrase, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.5fr auto', gap: '10px', alignItems: 'center' }}>
                      <input
                        type="text"
                        placeholder={vietnameseLabel("Từ tiếng Việt (vd: Cà phê phin)")}
                        value={phrase.word ?? ''}
                        onChange={e => handlePhraseChange(idx, 'word', e.target.value)}
                        style={{ fontSize: '13px' }}
                      />
                      <input
                        type="text"
                        placeholder={vietnameseLabel("Phiên âm (vd: kà-phê-phin)")}
                        value={phrase.pronunciation ?? ''}
                        onChange={e => handlePhraseChange(idx, 'pronunciation', e.target.value)}
                        style={{ fontSize: '13px' }}
                      />
                      <input
                        type="text"
                        placeholder={vietnameseLabel("Nghĩa tiếng Anh / Diễn giải")}
                        value={phrase.meaning ?? ''}
                        onChange={e => handlePhraseChange(idx, 'meaning', e.target.value)}
                        style={{ fontSize: '13px' }}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhrase(idx)}
                        style={{ background: 'transparent', border: 'none', color: 'var(--color-red)', cursor: 'pointer', fontSize: '16px' }}
                        title={bilingualLabel("Xóa cụm từ này", "Delete this phrase")}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Primary Speaking Scenario Picker */}
              <div className="admin-card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="m-0 text-base font-bold text-slate-900 flex items-center gap-2">
                      <MessageSquare size={16} className="text-[#EA580C]" />
                      <BilingualText vi="Kịch bản luyện nói tương ứng" en="Related speaking scenario" />
                    </h3>
                    <p className="m-0 mt-0.5 text-xs text-slate-500">
                      <BilingualText
                        vi="Gắn một kịch bản hội thoại AI phù hợp để học viên thực hành ngay sau khi đọc bài."
                        en="Attach one matching AI roleplay scenario so learners can practice right after reading."
                      />
                    </p>
                  </div>
                  {canEdit && resolvedPrimaryScenario && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="button secondary !text-xs !py-1.5 !px-2.5"
                        onClick={() => setPickingScenario((v) => !v)}
                      >
                        <BilingualText vi="Đổi" en="Change" />
                      </button>
                      <button
                        type="button"
                        className="button secondary !text-xs !py-1.5 !px-2.5 !text-red-600"
                        onClick={() => {
                          setPrimaryScenarioId('');
                          setPrimaryScenarioObj(null);
                          setPickingScenario(false);
                        }}
                      >
                        <BilingualText vi="Gỡ" en="Remove" />
                      </button>
                    </div>
                  )}
                </div>

                {resolvedPrimaryScenario ? (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                    <div className="w-16 h-12 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
                      <ContentImage
                        src={resolvedPrimaryScenario.thumbnail || resolvedPrimaryScenario.coverImage}
                        alt={resolvedPrimaryScenario.titleVi || resolvedPrimaryScenario.title || 'Scenario'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <strong className="text-sm text-slate-900 block truncate">
                        <BilingualText
                          vi={resolvedPrimaryScenario.titleVi || resolvedPrimaryScenario.title || resolvedPrimaryScenario.id}
                          en={resolvedPrimaryScenario.titleEn || resolvedPrimaryScenario.title || resolvedPrimaryScenario.id}
                        />
                      </strong>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                        {resolvedPrimaryScenario.level && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FFF0DC] text-[#EA580C] font-bold">
                            {resolvedPrimaryScenario.level}
                          </span>
                        )}
                        {resolvedPrimaryScenario.status && (
                          <AdminStatusBadge status={resolvedPrimaryScenario.status} size="sm" />
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="m-0 text-xs text-slate-500">
                    <BilingualText vi="Chưa chọn kịch bản luyện nói tương ứng." en="No related speaking scenario selected." />
                  </p>
                )}

                {canEdit && (!resolvedPrimaryScenario || pickingScenario) && (
                  <div className="space-y-2 pt-1">
                    <div className="relative">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={scenarioSearch}
                        onChange={(e) => setScenarioSearch(e.target.value)}
                        placeholder={bilingualLabel('Tìm kịch bản theo tiêu đề hoặc trình độ…', 'Search scenarios by title or CEFR level…')}
                        style={{ paddingLeft: '32px', fontSize: '13px' }}
                      />
                    </div>
                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                      {filteredScenarioOptions.length > 0 ? filteredScenarioOptions.map((sc) => {
                        const selected = String(sc.id) === String(primaryScenarioId);
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => {
                              setPrimaryScenarioId(sc.id);
                              setPrimaryScenarioObj(sc);
                              setPickingScenario(false);
                              setScenarioSearch('');
                            }}
                            className={`w-full text-left p-2.5 flex items-center gap-3 hover:bg-slate-50 transition-colors !border-0 !rounded-none ${selected ? 'bg-orange-50/70' : '!bg-white'}`}
                          >
                            <div className="w-12 h-9 rounded-md overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
                              <ContentImage src={sc.thumbnail || sc.coverImage} alt={sc.titleVi || sc.title || ''} className="w-full h-full object-cover" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-semibold text-slate-900 block truncate">
                                <BilingualText vi={sc.titleVi || sc.title} en={sc.titleEn || sc.title} />
                              </span>
                              <span className="inline-flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                                {sc.level && <strong className="text-[#EA580C]">{sc.level}</strong>}
                                {sc.status && <AdminStatusBadge status={sc.status} size="sm" />}
                              </span>
                            </div>
                          </button>
                        );
                      }) : (
                        <p className="m-0 p-3 text-xs text-slate-500">
                          <BilingualText vi="Không tìm thấy kịch bản phù hợp." en="No matching scenarios found." />
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Cultural Comparisons Editor */}
              <div className="admin-card space-y-3">
                <div>
                  <h3 className="m-0 text-base font-bold text-slate-900">
                    <BilingualText vi="So sánh văn hóa vùng miền" en="Cultural comparisons" />
                  </h3>
                  <p className="m-0 mt-0.5 text-xs text-slate-500">
                    <BilingualText
                      vi="Liên kết các bài viết văn hóa khác để so sánh nét tương đồng và khác biệt giữa các vùng miền."
                      en="Link other culture articles to compare regional similarities and differences."
                    />
                  </p>
                </div>

                {canEdit && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={comparisonSearch}
                        onChange={(e) => setComparisonSearch(e.target.value)}
                        placeholder={bilingualLabel('Tìm bài viết văn hóa để thêm vào so sánh…', 'Search culture articles to add for comparison…')}
                        style={{ paddingLeft: '32px', fontSize: '13px' }}
                      />
                    </div>
                    {comparisonSearch.trim() && (
                      <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                        {filteredComparisonCandidates.length > 0 ? filteredComparisonCandidates.map((art) => (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => addComparisonArticle(art)}
                            className="w-full text-left p-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 !bg-white !border-0 !rounded-none"
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-semibold text-slate-900 block truncate">
                                <BilingualText vi={art.titleVi || art.title} en={art.titleEn || art.title} />
                              </span>
                              {art.region && <span className="text-[11px] text-slate-500">{art.region}</span>}
                            </div>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] shrink-0">
                              <Plus size={13} />
                              <BilingualText vi="Thêm" en="Add" />
                            </span>
                          </button>
                        )) : (
                          <p className="m-0 p-3 text-xs text-slate-500">
                            <BilingualText vi="Không tìm thấy bài viết phù hợp." en="No matching articles found." />
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {culturalComparisons.length > 0 ? (
                  <div className="space-y-3">
                    {culturalComparisons.map((comp, idx) => (
                      <div key={comp.comparedArticleId || idx} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 text-xs font-bold shrink-0">
                              #{idx + 1}
                            </span>
                            <strong className="text-sm text-slate-900 truncate">
                              <BilingualText vi={comp.titleVi || comp.comparedArticleId} en={comp.titleEn || comp.titleVi || comp.comparedArticleId} />
                            </strong>
                          </div>
                          {canEdit && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                className="button secondary !px-2 !py-1"
                                disabled={idx === 0}
                                aria-label={bilingualLabel('Di chuyển lên', 'Move up')}
                                onClick={() => moveComparison(idx, -1)}
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                className="button secondary !px-2 !py-1"
                                disabled={idx === culturalComparisons.length - 1}
                                aria-label={bilingualLabel('Di chuyển xuống', 'Move down')}
                                onClick={() => moveComparison(idx, 1)}
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                className="button secondary !px-2 !py-1 !text-red-600"
                                aria-label={bilingualLabel('Xóa so sánh', 'Remove comparison')}
                                onClick={() => removeComparison(idx)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            value={comp.topicVi ?? ''}
                            onChange={(e) => updateComparisonField(idx, 'topicVi', e.target.value)}
                            placeholder={bilingualLabel('Chủ đề so sánh (VI)', 'Comparison topic (VI)')}
                            style={{ fontSize: '12.5px' }}
                          />
                          <input
                            type="text"
                            value={comp.topicEn ?? ''}
                            onChange={(e) => updateComparisonField(idx, 'topicEn', e.target.value)}
                            placeholder={bilingualLabel('Chủ đề so sánh (EN)', 'Comparison topic (EN)')}
                            style={{ fontSize: '12.5px' }}
                          />
                          <textarea
                            rows={2}
                            value={comp.noteVi ?? ''}
                            onChange={(e) => updateComparisonField(idx, 'noteVi', e.target.value)}
                            placeholder={bilingualLabel('Ghi chú khác biệt vùng miền (VI)', 'Regional difference note (VI)')}
                            style={{ fontSize: '12.5px' }}
                          />
                          <textarea
                            rows={2}
                            value={comp.noteEn ?? ''}
                            onChange={(e) => updateComparisonField(idx, 'noteEn', e.target.value)}
                            placeholder={bilingualLabel('Ghi chú khác biệt vùng miền (EN)', 'Regional difference note (EN)')}
                            style={{ fontSize: '12.5px' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="m-0 text-xs text-slate-500">
                    <BilingualText vi="Chưa có bài viết so sánh văn hóa nào." en="No cultural comparisons added yet." />
                  </p>
                )}
              </div>
            </div>

            {/* Right Column: Settings & Metadata */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="admin-card">
                <h3 style={{ margin: '0 0 14px 0', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"Phân loại & Trạng thái"}</BilingualText></h3>

                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--color-ink)', marginBottom: '8px' }}>
                    <BilingualText vi="Trạng thái hiện tại:" en="Current status:" />
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        background: statusStyle.bg,
                        color: statusStyle.fg,
                        border: `1px solid ${statusStyle.border}`,
                      }}
                    >
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'currentColor' }} />
                      <BilingualText
                        vi={isNew ? 'Bản nháp mới' : statusStyle.vi}
                        en={isNew ? 'New Draft' : statusStyle.en}
                      />
                    </span>
                  </div>
                  <p style={{ margin: '8px 0 0 0', fontSize: '11.5px', color: 'var(--color-muted)', lineHeight: 1.4 }}>
                    <BilingualText
                      vi={isAdmin ? 'Dùng khung “Kiểm duyệt bài viết” phía trên để phê duyệt hoặc yêu cầu chỉnh sửa.' : 'Dùng nút “Lưu bản nháp” hoặc “Gửi kiểm duyệt” ở thanh trên để lưu.'}
                      en={isAdmin ? 'Use the “Article review” panel above to approve or request revisions.' : 'Use “Save Draft” or “Submit for Review” button above to save.'}
                    />
                  </p>
                </div>

                <label style={{ marginTop: '12px' }}><BilingualText>{"Danh mục văn hóa:"}</BilingualText><HolaNativeSelect
                    value={formData.category ?? ''}
                    onChange={e => handleCategoryChange(e.target.value)}
                  >
                    {categories.map(c => (
                      <option key={c.id} value={c.slug || c.id}>
                        {c.name}
                      </option>
                    ))}
                  </HolaNativeSelect>
                </label>

                <label style={{ marginTop: '12px' }}><BilingualText>{"Vùng miền:"}</BilingualText><HolaNativeSelect
                    value={formData.region ?? ''}
                    onChange={e => setFormData({ ...formData, region: e.target.value })}
                  >
                    <option value="Toàn quốc">{vietnameseLabel("Toàn quốc")}</option>
                    <option value="Miền Bắc">{vietnameseLabel("Miền Bắc")}</option>
                    <option value="Miền Trung">{vietnameseLabel("Miền Trung")}</option>
                    <option value="Miền Nam">{vietnameseLabel("Miền Nam")}</option>
                  </HolaNativeSelect>
                </label>
                <label style={{ marginTop: '12px' }}><BilingualText vi="Trình độ đề xuất:" en="Recommended level:" /><HolaNativeSelect
                    value={formData.recommendedLevel ?? ''}
                    onChange={e => setFormData({ ...formData, recommendedLevel: e.target.value })}
                  >
                    <option value="">{bilingualLabel('Chưa phân loại', 'Not classified')}</option>
                    {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(level => <option key={level} value={level}>{level}</option>)}
                  </HolaNativeSelect>
                </label>
                <label style={{ marginTop: '12px' }}><BilingualText vi="Chủ đề học:" en="Learning topic:" /><HolaNativeSelect
                    value={formData.topic ?? ''}
                    onChange={e => setFormData({ ...formData, topic: e.target.value })}
                  >
                    <option value="">{bilingualLabel('Chưa phân loại', 'Not classified')}</option>
                    {['FOOD', 'TRAVEL', 'DAILY_LIFE', 'WORK', 'FAMILY', 'CULTURE', 'HISTORY', 'EDUCATION', 'TRANSPORTATION', 'SHOPPING'].map(topic => <option key={topic} value={topic}>{topic}</option>)}
                  </HolaNativeSelect>
                </label>

                <label style={{ marginTop: '12px' }}><BilingualText>{"Điểm đến cụ thể:"}</BilingualText><input
                    type="text"
                    value={formData.destination ?? ''}
                    onChange={e => setFormData({ ...formData, destination: e.target.value })}
                    placeholder={vietnameseLabel("Ví dụ: Hà Nội, Hội An, Huế...")}
                  />
                </label>
              </div>

              <div className="admin-card">
                <h3 style={{ margin: '0 0 14px 0', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"Ảnh bìa bài viết"}</BilingualText></h3>

                <label><BilingualText>{"URL hình ảnh:"}</BilingualText><input
                    type="text"
                    value={formData.coverImage ?? ''}
                    onChange={e => setFormData({ ...formData, coverImage: e.target.value })}
                  />
                </label>

                {formData.coverImage && (
                  <div style={{ marginTop: '12px', borderRadius: '12px', overflow: 'hidden', height: '160px', border: '1px solid var(--color-border)' }}>
                    <ContentImage
                      src={formData.coverImage}
                      alt={formData.title || bilingualLabel('Ảnh bìa bài viết', 'Article cover image')}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                )}
              </div>

              <div className="admin-card">
                <h3 style={{ margin: '0 0 14px 0', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"Thông tin tác giả"}</BilingualText></h3>

                <label><BilingualText>{"Tên tác giả:"}</BilingualText><input
                    type="text"
                    value={formData.author ?? ''}
                    onChange={e => setFormData({ ...formData, author: e.target.value })}
                  />
                </label>

                <label style={{ marginTop: '12px' }}><BilingualText>{"Chức danh tác giả:"}</BilingualText><input
                    type="text"
                    value={formData.authorRole ?? ''}
                    onChange={e => setFormData({ ...formData, authorRole: e.target.value })}
                  />
                </label>

                <label style={{ marginTop: '12px' }}><BilingualText>{"Thời lượng ước tính:"}</BilingualText><input
                    type="text"
                    value={formData.readTime ?? ''}
                    onChange={e => setFormData({ ...formData, readTime: e.target.value })}
                  />
                </label>
              </div>

              {/* Linked Destinations (Read-only) */}
              {!isNew && (
                <div className="admin-card space-y-2.5">
                  <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--color-ink)' }} className="flex items-center gap-2">
                    <MapPin size={16} className="text-[#EA580C]" />
                    <BilingualText vi="Điểm đến liên kết" en="Linked destinations" />
                  </h3>
                  {linkedDestinations.length > 0 ? (
                    <ul className="m-0 p-0 list-none space-y-2">
                      {linkedDestinations.map((dest) => (
                        <li key={dest.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs">
                          <div className="min-w-0">
                            <strong className="text-slate-900 block truncate">
                              <BilingualText vi={dest.nameVi || dest.nameEn} en={dest.nameEn || dest.nameVi} />
                            </strong>
                            {dest.region && <span className="text-[11px] text-slate-500">{dest.region}</span>}
                          </div>
                          <Link
                            to={`${destinationBasePath}/${dest.id}`}
                            className="text-xs font-semibold text-[#EA580C] hover:underline shrink-0"
                          >
                            <BilingualText vi="Quản lý →" en="Manage →" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 text-xs text-slate-500">
                      <BilingualText
                        vi="Chưa gắn với điểm đến nào. Liên kết được quản lý tại trang Quản lý điểm đến."
                        en="Not linked to any destination yet. Manage links from Destination Management."
                      />
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
          </fieldset>
          <RelatedCoursesManager
            selectedCourses={linkedCourses}
            inferredCourses={inferredCourses}
            onChange={setLinkedCourses}
            editable={canEdit && !isSubmitting}
            disabled={isSubmitting}
            titleVi="Khóa học liên quan (cấp Course)"
            titleEn="Related courses (Course level)"
            subtitleVi="Chọn khóa học phù hợp với bài văn hóa này. Danh sách khóa học liên kết được lưu cùng khi bạn lưu bản nháp hoặc gửi duyệt."
            subtitleEn="Select courses related to this culture article. Course links are saved when you save Draft or Submit for Review."
            readOnlyNote={bilingualLabel(
              isAdmin
                ? 'Admin xem danh sách khóa học liên kết ở chế độ chỉ đọc để tách biệt biên soạn và kiểm duyệt.'
                : 'Chỉ bài viết Bản nháp (DRAFT) hoặc Cần chỉnh sửa (REJECTED) mới được cập nhật khóa học liên kết.',
              isAdmin
                ? 'Admins view course links read-only to separate authoring from review.'
                : 'Only Draft or Needs Revision culture articles can edit linked courses.',
            )}
          />
        </form>
      ) : (
        /* Live Preview Mode */
        <div className="admin-card" style={{ padding: '36px', background: 'var(--color-surface)' }}>
          <div style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: '18px', marginBottom: '24px' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--color-red-hover)', textTransform: 'uppercase' }}><BilingualText>{"PREVIEW TRÊN GIAO DIỆN HỌC VIÊN"}</BilingualText></span>
            <h1 style={{ fontSize: '32px', margin: '8px 0', color: 'var(--color-ink)' }}><BilingualText>{formData.title || 'Chưa có tiêu đề'}</BilingualText></h1>
            <p style={{ fontSize: '16px', color: 'var(--color-red-hover)' }}>{formData.subtitle}</p>
            <div style={{ fontSize: '13px', color: 'var(--color-muted)' }}><BilingualText>{"Tác giả:"}</BilingualText><strong>{formData.author}</strong><BilingualText>{"• Điểm đến: "}</BilingualText>{formData.destination}
            </div>
          </div>

          {formData.coverImage && (
            <div style={{ borderRadius: '16px', overflow: 'hidden', height: '320px', marginBottom: '28px' }}>
              <ContentImage src={formData.coverImage} alt={formData.title || bilingualLabel('Ảnh bìa bài viết', 'Article cover image')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          )}

          <div style={{ whiteSpace: 'pre-line', fontSize: '16px', lineHeight: 1.8, color: 'var(--color-ink)' }}>
            <BilingualText>{formData.content || '(Nội dung bài viết chưa được nhập)'}</BilingualText>
          </div>

          {formData.usefulPhrases?.length > 0 && (
            <div style={{ marginTop: '36px', padding: '24px', background: 'var(--color-cream)', borderRadius: '16px' }}>
              <h3 style={{ margin: '0 0 14px 0', color: 'var(--color-red-hover)' }}><BilingualText>{"Cụm từ hữu ích kèm theo bài viết:"}</BilingualText></h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                {formData.usefulPhrases.filter(p => p.word).map((p, idx) => (
                  <div key={idx} style={{ background: 'var(--color-surface)', padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--color-border)' }}>
                    <strong style={{ color: 'var(--color-red-hover)' }}>{p.word}</strong>
                    <div style={{ fontSize: '12px', color: 'var(--color-forest)' }}>{p.meaning}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isNew && (
            <div style={{ marginTop: '36px' }}>
              <RelatedCoursesManager
                selectedCourses={linkedCourses}
                inferredCourses={inferredCourses}
                editable={false}
                titleVi="Khóa học liên quan"
                titleEn="Related courses"
                subtitleVi="Các khóa học được liên kết trực tiếp hoặc có bài học gắn với bài viết văn hóa này."
                subtitleEn="Courses directly linked to or teaching this culture article in lessons."
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
