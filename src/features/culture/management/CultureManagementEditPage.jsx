import { BilingualText, vietnameseLabel, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { backOfficeCultureAiService } from '@/features/ai/api/backOfficeCultureAiService';
import { useAuth } from '@/features/auth/context/AuthContext';
import { AlertCircle, CheckCircle2, Clock, Eye, FileSpreadsheet, FileText, Globe, Pencil, Send, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { CultureArticleWorkbookPanel } from '@/features/culture/management/CultureArticleWorkbookPanel';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
import { courseLinkService } from '@/features/learning/api/courseLinkService';
import { RelatedCoursesManager } from '@/features/learning/management/components/RelatedCoursesManager';

const tabClass = (active) => `!min-h-0 !min-w-0 h-9 px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer !border-0 ${
  active ? '!bg-[#EA580C] !text-white shadow-sm' : '!bg-transparent !text-slate-600 hover:!text-slate-900 hover:!bg-white/60'
}`;

const STATUS_STYLE = {
  DRAFT: { bg: '#f1f5f9', fg: '#475569', border: '#cbd5e1', vi: 'Bản nháp', en: 'Draft' },
  IN_REVIEW: { bg: '#eff6ff', fg: '#1d4ed8', border: '#bfdbfe', vi: 'Chờ Admin duyệt', en: 'In Review' },
  REJECTED: { bg: '#fef2f2', fg: '#b91c1c', border: '#fecaca', vi: 'Cần chỉnh sửa', en: 'Needs Revision' },
  PUBLISHED: { bg: '#f0fdf4', fg: '#15803d', border: '#bbf7d0', vi: 'Đã xuất bản', en: 'Published' },
  ARCHIVED: { bg: '#f8fafc', fg: '#64748b', border: '#e2e8f0', vi: 'Đã lưu trữ', en: 'Archived' },
};

export function CultureManagementEditPage() {
  useTextLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAdmin, isContentCreator, user } = useAuth();
  const cultureBasePath = isAdmin ? '/admin/culture' : '/content/culture';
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
  const [linkedCourses, setLinkedCourses] = useState([]);
  const [inferredCourses, setInferredCourses] = useState([]);

  useEffect(() => {
    let mounted = true;

    backOfficeCultureAiService.getCategories().then((res) => {
      if (mounted && Array.isArray(res)) setCategories(res);
    });

    if (!isNew) {
      backOfficeCultureAiService.getArticle(id).then((existing) => {
        if (!mounted || !existing) return;
        setFormData({
          ...existing,
          category: existing.category || existing.categoryId || 'culinary',
          usefulPhrases: existing.usefulPhrases || [],
        });
      });
      courseLinkService
        .getCultureCourses(id)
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
    };

    setIsSubmitting(true);
    try {
      const saved = await backOfficeCultureAiService.saveArticle(payload);
      const savedId = saved?.id || formData.id || (!isNew ? id : '');
      if (savedId) {
        await courseLinkService.saveCultureCourses(
          savedId,
          linkedCourses.map((c) => Number(c.courseId ?? c.id)).filter((cid) => Number.isInteger(cid) && cid > 0),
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
            </div>
          </div>
          </fieldset>
          <div style={{ marginTop: '20px' }}>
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
          </div>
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
            <div style={{ marginTop: '24px' }}>
              <RelatedCoursesManager
                selectedCourses={linkedCourses}
                inferredCourses={inferredCourses}
                editable={false}
                titleVi="Khóa học liên quan (cấp Course)"
                titleEn="Related courses (Course level)"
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
