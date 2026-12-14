/**
 * Trang soạn/sửa kịch bản hội thoại AI: vai diễn, mục tiêu, cụm từ, gửi duyệt.
 */
import { BilingualText, vietnameseLabel, bilingualLabel, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { backOfficeCultureAiService } from '@/features/ai/api/backOfficeCultureAiService';
import { AiScenarioWorkbookPanel } from '@/features/ai/management/AiScenarioWorkbookPanel';
import { HolaSelect } from '@/shared/components/common/HolaSelect';
import { AlertCircle, CheckCircle2, Clock, FileSpreadsheet, FileText, Globe, Pencil, Play, Save, Send, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

export function AiScenarioManagementBuilderPage() {
  const lang = useTextLanguage();
  const label = useBilingualLabel();
  const { isAdmin, isContentCreator, user } = useAuth();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';
  const basePath = isAdmin ? '/admin/ai-scenarios' : '/content/ai-scenarios';

  const [formData, setFormData] = useState({
    id: '',
    title: '',
    titleVi: '',
    titleEn: '',
    topic: 'dining',
    topicName: 'Ẩm thực & Quán xá',
    level: 'A1',
    destination: 'Hà Nội',
    difficulty: 'Dễ',
    status: 'DRAFT',
    createdBy: null,
    reviewNote: '',
    thumbnail: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=80',
    coverImage: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=1200&q=80',
    overview: '',
    overviewVi: '',
    overviewEn: '',
    contextStory: '',
    learnerRole: '',
    aiRole: {
      name: '',
      avatar: '🤖',
      role: '',
      tone: '',
      initialGreeting: '',
    },
    objectives: [
      'Chào hỏi và xác nhận chỗ ngồi',
      'Gọi món chính kèm yêu cầu khẩu vị riêng',
    ],
    sampleHints: [
      'Em chào chị, cho em gọi món nhé ạ...',
    ],
    endCondition: {
      maxTurns: 10,
      requireAllObjectives: true,
    },
    criteria: ['Lưu loát', 'Vốn từ vựng', 'Ngữ pháp', 'Sắc thái văn hóa'],
  });

  const [busy, setBusy] = useState(false);
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [editReasonInput, setEditReasonInput] = useState('');
  const [activeTab, setActiveTab] = useState(() => (isNew && searchParams.get('mode') === 'import' ? 'import' : 'builder'));
  const [simMessages, setSimMessages] = useState([]);
  const [simInput, setSimInput] = useState('');

  useEffect(() => {
    if (isAdmin && isNew) {
      navigate('/admin/ai-scenarios', { replace: true });
      return;
    }
    if (!isNew) {
      backOfficeCultureAiService.listScenarioRecords().then(records => {
        const existing = records.find(item => item.id === id);
        if (existing) {
          const learnerRoleText = typeof existing.learnerRole === 'string'
            ? existing.learnerRole
            : (existing.learnerRole?.role || '');
          const learnerContextText = typeof existing.learnerRole === 'object'
            ? (existing.learnerRole?.context || '')
            : (existing.contextStory || '');
          setFormData({
            ...existing,
            titleVi: existing.titleVi || existing.title || '',
            titleEn: existing.titleEn || '',
            overviewVi: existing.overviewVi || existing.overview || '',
            overviewEn: existing.overviewEn || '',
            learnerRole: learnerRoleText,
            contextStory: learnerContextText,
            objectives: existing.objectives?.map(o => typeof o === 'string' ? o : o.label) || [],
            sampleHints: existing.sampleHints || [],
            criteria: existing.criteria || ['Lưu loát', 'Vốn từ vựng', 'Ngữ pháp', 'Sắc thái văn hóa'],
            endCondition: existing.endCondition || { maxTurns: existing.maxTurns || 10, requireAllObjectives: true },
          });

          if (existing.aiRole?.initialGreeting) {
            setSimMessages([
              { sender: 'ai', text: existing.aiRole.initialGreeting },
            ]);
          }
        }
      }).catch(error => toast.error(error.message));
    }
  }, [id, isNew, isAdmin, navigate]);

  const ownsOrUnassigned = !formData.createdBy || String(formData.createdBy) === String(user?.userId ?? user?.id);
  const canEdit = isContentCreator && !isAdmin && (isNew || (['DRAFT', 'REJECTED'].includes(formData.status) && ownsOrUnassigned));
  const canReview = isAdmin && !isNew && formData.status === 'REVIEW';
  const canRequestEdit = isContentCreator && !isAdmin && !isNew && formData.status === 'ACTIVE' && ownsOrUnassigned && formData.editRequestStatus !== 'PENDING';
  const canReviewEditRequest = isAdmin && !isNew && formData.status === 'ACTIVE' && formData.editRequestStatus === 'PENDING';

  const handleRequestEdit = async () => {
    if (!editReasonInput.trim()) return;
    setBusy(true);
    try {
      const updated = await backOfficeCultureAiService.requestScenarioEdit(formData.id || id, editReasonInput.trim());
      setFormData(prev => ({ ...prev, ...updated, aiRole: prev.aiRole, learnerRole: prev.learnerRole, objectives: prev.objectives, sampleHints: prev.sampleHints, endCondition: prev.endCondition }));
      setEditReasonInput('');
      toast.success(bilingualLabel('Đã gửi yêu cầu chỉnh sửa cho Admin.', 'Edit request sent to Admin.'));
    } catch (error) {
      toast.error(error?.message || bilingualLabel('Không thể gửi yêu cầu chỉnh sửa.', 'Failed to send edit request.'));
    } finally {
      setBusy(false);
    }
  };

  const handleEditRequestDecision = async (decision) => {
    if (decision === 'REJECT' && !reviewNoteInput.trim()) {
      toast.error(bilingualLabel('Vui lòng nhập phản hồi khi từ chối.', 'Please enter a reason for rejecting.'));
      return;
    }
    setBusy(true);
    try {
      await backOfficeCultureAiService.reviewScenarioEditRequest(formData.id || id, decision, reviewNoteInput);
      toast.success(
        decision === 'APPROVE'
          ? bilingualLabel('Đã duyệt. Kịch bản được chuyển về bản nháp để chỉnh sửa.', 'Approved. Scenario moved back to draft for editing.')
          : bilingualLabel('Đã từ chối yêu cầu chỉnh sửa.', 'Edit request rejected.'),
      );
      navigate(basePath);
    } catch (error) {
      toast.error(error?.message || bilingualLabel('Không thể xử lý yêu cầu.', 'Failed to process request.'));
    } finally {
      setBusy(false);
    }
  };

  const readinessIssues = [
    !(formData.titleVi || formData.title || '').trim() && label('Nhập tên kịch bản tiếng Việt.', 'Enter Vietnamese scenario title.'),
    !(formData.aiRole?.name || '').trim() && label('Nhập tên nhân vật AI.', 'Enter AI character name.'),
    !(formData.aiRole?.initialGreeting || '').trim() && label('Nhập câu chào mở đầu của AI.', 'Enter AI initial greeting.'),
    formData.objectives.filter(o => String(o || '').trim()).length === 0 && label('Thêm ít nhất 1 nhiệm vụ đối thoại.', 'Add at least 1 dialogue objective.'),
  ].filter(Boolean);
  const isReadyToSubmit = readinessIssues.length === 0;

  const buildPayload = () => ({
    ...formData,
    title: (formData.titleVi || formData.title || '').trim(),
    overview: formData.overviewVi || formData.overview,
    id: formData.id || `sc-${Date.now()}`,
    status: formData.status === 'REJECTED' ? 'REJECTED' : 'DRAFT',
    objectives: formData.objectives.map(s => String(s || '').trim()).filter(Boolean).map((itemLabel, idx) => ({
      id: `task-${idx + 1}`,
      label: itemLabel,
      completed: false,
    })),
    sampleHints: formData.sampleHints.map(s => String(s || '').trim()).filter(Boolean),
  });

  const handleSaveDraft = async (e) => {
    if (e) e.preventDefault();
    if (!canEdit) return;
    if (!(formData.titleVi || formData.title || '').trim()) {
      toast.error(bilingualLabel('Vui lòng nhập tên kịch bản.', 'Please enter a scenario name.'));
      return;
    }
    setBusy(true);
    try {
      const saved = await backOfficeCultureAiService.saveScenarioRecord(buildPayload());
      setFormData(prev => ({ ...prev, id: saved.id, status: saved.status, createdBy: saved.createdBy }));
      toast.success(bilingualLabel('Đã lưu bản nháp kịch bản AI!', 'Saved AI scenario draft!'));
      if (isNew && saved?.id) {
        navigate(`${basePath}/${saved.id}`, { replace: true });
      }
    } catch (error) {
      toast.error(error?.message || bilingualLabel('Không thể lưu bản nháp.', 'Failed to save draft.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAndSubmit = async () => {
    if (!canEdit) return;
    if (!isReadyToSubmit) {
      toast.error(readinessIssues[0]);
      return;
    }
    setBusy(true);
    try {
      const saved = await backOfficeCultureAiService.saveScenarioRecord(buildPayload());
      const targetId = saved?.id || formData.id;
      await backOfficeCultureAiService.submitScenarioRecord(targetId);
      toast.success(bilingualLabel('Đã gửi kịch bản AI cho Admin kiểm duyệt!', 'Submitted AI scenario for Admin review!'));
      navigate(basePath);
    } catch (error) {
      toast.error(error?.message || bilingualLabel('Không thể gửi kiểm duyệt kịch bản.', 'Failed to submit scenario for review.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAdminDecision = async (decision) => {
    if (!canReview) return;
    if (decision === 'REJECT' && !reviewNoteInput.trim()) {
      toast.error(bilingualLabel('Vui lòng nhập nhận xét cần chỉnh sửa.', 'Please enter revision feedback.'));
      return;
    }
    setBusy(true);
    try {
      await backOfficeCultureAiService.reviewScenarioRecord(formData.id || id, decision, reviewNoteInput);
      toast.success(
        decision === 'APPROVE'
          ? bilingualLabel('Kịch bản AI đã được phê duyệt và xuất bản!', 'AI scenario approved and published!')
          : bilingualLabel('Đã gửi yêu cầu chỉnh sửa cho Content Creator.', 'Sent revision request to Content Creator.'),
      );
      navigate(basePath);
    } catch (error) {
      toast.error(error?.message || bilingualLabel('Không thể xử lý kiểm duyệt.', 'Failed to submit review decision.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddObjective = () => {
    setFormData(prev => ({ ...prev, objectives: [...prev.objectives, ''] }));
  };

  const handleObjectiveChange = (index, val) => {
    const list = [...formData.objectives];
    list[index] = val;
    setFormData(prev => ({ ...prev, objectives: list }));
  };

  const handleRemoveObjective = (index) => {
    setFormData(prev => ({
      ...prev,
      objectives: prev.objectives.filter((_, idx) => idx !== index),
    }));
  };

  const handleAddHint = () => {
    setFormData(prev => ({ ...prev, sampleHints: [...prev.sampleHints, ''] }));
  };

  const handleHintChange = (index, val) => {
    const list = [...formData.sampleHints];
    list[index] = val;
    setFormData(prev => ({ ...prev, sampleHints: list }));
  };

  const handleRemoveHint = (index) => {
    setFormData(prev => ({
      ...prev,
      sampleHints: prev.sampleHints.filter((_, idx) => idx !== index),
    }));
  };

  const handleSimulateSend = () => {
    if (!simInput.trim()) return;
    const userText = simInput.trim();
    setSimInput('');
    setSimMessages(prev => [
      ...prev,
      { sender: 'user', text: userText },
      { sender: 'ai', text: lang === 'en' ? `(Simulated AI "${formData.aiRole.name}"): Thank you for responding! I am roleplaying with tone: "${formData.aiRole.tone}". Your line fits the context well!` : `(Mô phỏng AI "${formData.aiRole.name}"): Cảm ơn bạn đã phản hồi! Tôi đang đóng vai với phong cách: "${formData.aiRole.tone}". Câu nói của bạn rất phù hợp với ngữ cảnh!` },
    ]);
  };

  return (
    <div className="admin-content">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '14px' }}>
        <div>
          <nav style={{ fontSize: '13px', color: 'var(--color-forest)', marginBottom: '6px' }}>
            <Link to={basePath} style={{ color: 'var(--color-red-hover)', textDecoration: 'none' }}>
              <BilingualText vi="← Danh sách kịch bản AI" en="← Back to AI scenarios" />
            </Link>
          </nav>
          <h1 style={{ margin: 0, fontSize: '30px' }}>
            <BilingualText
              vi={<>{isAdmin ? 'Kiểm duyệt kịch bản: ' : 'Thiết kế kịch bản: '}{formData.titleVi || formData.title || 'Kịch bản mới'}</>}
              en={<>{isAdmin ? 'Review scenario: ' : 'Scenario builder: '}{formData.titleEn || formData.titleVi || formData.title || 'New scenario'}</>}
            />
          </h1>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div
            role="tablist"
            aria-label={label('Chế độ thiết kế kịch bản', 'Scenario studio mode')}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#f4f1ec] border border-[#e6dfd5]"
          >
            {isNew && canEdit && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'import'}
                className={`!min-h-0 !min-w-0 h-9 px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer !border-0 ${
                  activeTab === 'import'
                    ? '!bg-[#EA580C] !text-white shadow-sm'
                    : '!bg-transparent !text-slate-600 hover:!text-slate-900 hover:!bg-white/60'
                }`}
                onClick={() => setActiveTab('import')}
              >
                <FileSpreadsheet size={15} />
                <BilingualText vi="Import từ Excel" en="Import from Excel" />
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'builder'}
              className={`!min-h-0 !min-w-0 h-9 px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer !border-0 ${
                activeTab === 'builder'
                  ? '!bg-[#EA580C] !text-white shadow-sm'
                  : '!bg-transparent !text-slate-600 hover:!text-slate-900 hover:!bg-white/60'
              }`}
              onClick={() => setActiveTab('builder')}
            >
              <FileText size={15} />
              <BilingualText vi="Nội dung kịch bản" en="Scenario content" />
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'simulation'}
              className={`!min-h-0 !min-w-0 h-9 px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer !border-0 ${
                activeTab === 'simulation'
                  ? '!bg-[#EA580C] !text-white shadow-sm'
                  : '!bg-transparent !text-slate-600 hover:!text-slate-900 hover:!bg-white/60'
              }`}
              onClick={() => setActiveTab('simulation')}
            >
              <Play size={14} />
              <BilingualText vi="Thử nghiệm giả lập" en="Simulation test" />
            </button>
          </div>

          {canEdit && activeTab !== 'import' && (
            <button
              type="button"
              className="button secondary !min-h-0 h-10 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5"
              disabled={busy}
              onClick={handleSaveDraft}
            >
              <Save size={15} />
              <BilingualText vi={busy ? 'Đang lưu...' : 'Lưu bản nháp'} en={busy ? 'Saving...' : 'Save draft'} />
            </button>
          )}
        </div>
      </div>

      {activeTab === 'import' && isNew && canEdit ? (
        <AiScenarioWorkbookPanel basePath={basePath} busy={busy} onBusyChange={setBusy} />
      ) : activeTab === 'builder' ? (
        <form onSubmit={handleSaveDraft}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: '24px', alignItems: 'start' }}>
            {/* Left Column: Authoring fields (read-only when !canEdit) */}
            <fieldset disabled={!canEdit || busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="admin-card">
                <h3 style={{ margin: '0 0 14px', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"1. Thông tin chung & Bối cảnh"}</BilingualText></h3>

                <label><BilingualText vi="Tên kịch bản nhập vai tiếng Việt:" en="Vietnamese scenario title:" /><input
                    type="text"
                    required
                    value={formData.titleVi || formData.title}
                    onChange={e => setFormData({ ...formData, titleVi: e.target.value, title: e.target.value })}
                    placeholder={vietnameseLabel("Ví dụ: Gọi món tại quán Phở gia truyền Hà Nội...")}
                  />
                </label>

                <label style={{ marginTop: '12px' }}><BilingualText vi="Tên kịch bản nhập vai tiếng Anh:" en="English scenario title:" /><input
                    type="text"
                    value={formData.titleEn || ''}
                    onChange={e => setFormData({ ...formData, titleEn: e.target.value })}
                    placeholder="Example: Ordering at a traditional Hanoi pho shop..."
                  />
                </label>

                <label style={{ marginTop: '12px' }}><BilingualText vi="Bối cảnh tình huống tiếng Việt:" en="Vietnamese scenario overview:" /><textarea
                    rows={3}
                    value={formData.overviewVi || formData.overview}
                    onChange={e => setFormData({ ...formData, overviewVi: e.target.value, overview: e.target.value })}
                    placeholder={vietnameseLabel("Mô tả hoàn cảnh xuất phát khi học viên bắt đầu kịch bản...")}
                  />
                </label>

                <label style={{ marginTop: '12px' }}><BilingualText vi="Bối cảnh tình huống tiếng Anh:" en="English scenario overview:" /><textarea
                    rows={3}
                    value={formData.overviewEn || ''}
                    onChange={e => setFormData({ ...formData, overviewEn: e.target.value })}
                    placeholder="Describe the situation when the learner starts the scenario..."
                  />
                </label>
              </div>

              <div className="admin-card">
                <h3 style={{ margin: '0 0 14px', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"2. Thiết lập vai trò"}</BilingualText></h3>

                <div style={{ display: 'grid', gridTemplateColumns: '70px 1fr', gap: '12px' }}>
                  <label><BilingualText>{"Ảnh đại diện:"}</BilingualText><input
                      type="text"
                      value={formData.aiRole.avatar}
                      onChange={e => setFormData({ ...formData, aiRole: { ...formData.aiRole, avatar: e.target.value } })}
                      style={{ textAlign: 'center', fontSize: '18px' }}
                    />
                  </label>
                  <label><BilingualText>{"Tên nhân vật AI:"}</BilingualText><input
                      type="text"
                      required
                      value={formData.aiRole.name}
                      onChange={e => setFormData({ ...formData, aiRole: { ...formData.aiRole, name: e.target.value } })}
                      placeholder={vietnameseLabel("Cô Mai (Chủ quán Phở), Bác Hùng (Tài xế)...")}
                    />
                  </label>
                </div>

                <label style={{ marginTop: '12px' }}><BilingualText>{"Mô tả vai trò AI:"}</BilingualText><input
                    type="text"
                    value={formData.aiRole.role}
                    onChange={e => setFormData({ ...formData, aiRole: { ...formData.aiRole, role: e.target.value } })}
                    placeholder={vietnameseLabel("Chủ quán phở Hà Nội nhanh nhẹn, xưng hô 'cô - cháu'...")}
                  />
                </label>

                <label style={{ marginTop: '12px' }}><BilingualText>{"Tính cách & Tông giọng xưng hô của AI:"}</BilingualText><input
                    type="text"
                    value={formData.aiRole.tone}
                    onChange={e => setFormData({ ...formData, aiRole: { ...formData.aiRole, tone: e.target.value } })}
                    placeholder={vietnameseLabel("Thân thiện, xởi lởi, giọng Bắc chuẩn Tràng An, phục vụ nhanh nhẹn...")}
                  />
                </label>

                <label style={{ marginTop: '14px', borderTop: '1px dashed var(--color-border)', paddingTop: '14px' }}><BilingualText>{"Vai trò của Học viên:"}</BilingualText><input
                    type="text"
                    value={formData.learnerRole}
                    onChange={e => setFormData({ ...formData, learnerRole: e.target.value })}
                    placeholder={vietnameseLabel("Du khách lần đầu thưởng thức phở truyền thống phố cổ...")}
                  />
                </label>
              </div>

              <div className="admin-card">
                <h3 style={{ margin: '0 0 14px', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"3. Lời thoại mở đầu & Gợi ý trả lời"}</BilingualText></h3>

                <label><BilingualText>{"Câu chào mở đầu của AI:"}</BilingualText><textarea
                    rows={3}
                    required
                    value={formData.aiRole.initialGreeting}
                    onChange={e => setFormData({ ...formData, aiRole: { ...formData.aiRole, initialGreeting: e.target.value } })}
                    placeholder={vietnameseLabel("Câu đầu tiên AI sẽ tự động nói khi học viên vào phiên...")}
                  />
                </label>

                <div style={{ marginTop: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-ink)' }}><BilingualText>{"Gợi ý câu trả lời mẫu cho học viên:"}</BilingualText></span>
                    {canEdit && (
                      <button type="button" className="button secondary !min-h-0 !min-w-0 rounded-lg" onClick={handleAddHint} style={{ fontSize: '12px', padding: '5px 10px' }}><BilingualText>{"+ Thêm gợi ý"}</BilingualText></button>
                    )}
                  </div>
                  {formData.sampleHints.map((hint, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '8px', marginBottom: '6px' }}>
                      <input
                        type="text"
                        value={hint}
                        onChange={e => handleHintChange(idx, e.target.value)}
                        placeholder={vietnameseLabel("Mẫu câu gợi ý...")}
                        style={{ fontSize: '13px' }}
                      />
                      {canEdit && (
                        <button type="button" onClick={() => handleRemoveHint(idx)} style={{ background: 'transparent', border: 'none', color: 'var(--color-red)', cursor: 'pointer' }}>
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="admin-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"4. Danh sách nhiệm vụ"}</BilingualText></h3>
                  {canEdit && (
                    <button type="button" className="button secondary !min-h-0 !min-w-0 rounded-lg" onClick={handleAddObjective} style={{ fontSize: '12px', padding: '5px 10px' }}><BilingualText>{"+ Thêm nhiệm vụ"}</BilingualText></button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {formData.objectives.map((task, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <span style={{ width: '22px', height: '22px', borderRadius: '50%', background: 'var(--color-red-hover)', color: 'var(--color-surface)', display: 'grid', placeItems: 'center', fontSize: '11px', fontWeight: 800 }}>
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={task}
                        onChange={e => handleObjectiveChange(idx, e.target.value)}
                        placeholder={bilingualLabel(`Mục tiêu ${idx + 1}...`, `Objective ${idx + 1}...`)}
                        style={{ fontSize: '13px' }}
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemoveObjective(idx)}
                          style={{ background: 'transparent', border: 'none', color: 'var(--color-red)', cursor: 'pointer', fontSize: '16px' }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </fieldset>

            {/* Right Column: Review Workflow Card + Classification + End Conditions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Review & Approval Workflow Card (matching CourseStudio) */}
              <div className="admin-card" style={{ border: canReview ? '1.5px solid #fed7aa' : undefined }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <ShieldCheck size={18} style={{ color: 'var(--color-red-hover)' }} />
                  <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--color-ink)' }}>
                    <BilingualText vi="Quy trình xuất bản & Kiểm duyệt" en="Publishing & Review Workflow" />
                  </h3>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '12px', fontSize: '13px', color: 'var(--color-muted)' }}>
                  <span><BilingualText vi="Trạng thái hiện tại:" en="Current status:" /></span>
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold"
                    style={
                      formData.status === 'ACTIVE'
                        ? { background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0' }
                        : formData.status === 'REVIEW'
                          ? { background: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' }
                          : formData.status === 'REJECTED'
                            ? { background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }
                            : formData.status === 'ARCHIVED'
                              ? { background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }
                              : { background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }
                    }
                  >
                    {formData.status === 'ACTIVE'
                      ? label('Đã xuất bản (ACTIVE)', 'Published (ACTIVE)')
                      : formData.status === 'REVIEW'
                        ? label('Chờ Admin duyệt (REVIEW)', 'Pending Review (REVIEW)')
                        : formData.status === 'REJECTED'
                          ? label('Cần chỉnh sửa (REJECTED)', 'Needs Revision (REJECTED)')
                          : formData.status === 'ARCHIVED'
                            ? label('Lưu trữ (ARCHIVED)', 'Archived (ARCHIVED)')
                            : label('Bản nháp (DRAFT)', 'Draft (DRAFT)')}
                  </span>
                </div>

                {formData.reviewNote && (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: '10px',
                      marginBottom: '14px',
                      background: formData.status === 'REJECTED' ? '#fef2f2' : '#f8fafc',
                      border: formData.status === 'REJECTED' ? '1px solid #fecaca' : '1px solid #e2e8f0',
                      color: formData.status === 'REJECTED' ? '#991b1b' : 'var(--color-ink)',
                      fontSize: '13px',
                      lineHeight: 1.5,
                    }}
                  >
                    <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                      <AlertCircle size={15} />
                      <BilingualText vi="Nhận xét từ Admin:" en="Admin review note:" />
                    </strong>
                    <span>{formData.reviewNote}</span>
                  </div>
                )}

                {formData.editRequestStatus === 'PENDING' && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '13px', marginBottom: '14px', lineHeight: 1.5 }}>
                    <Clock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong><BilingualText vi="Yêu cầu mở chỉnh sửa đang chờ Admin duyệt. " en="Edit request awaiting Admin approval. " /></strong>
                      {formData.editRequestReason}
                    </span>
                  </div>
                )}

                {formData.editRequestStatus === 'REJECTED' && formData.status === 'ACTIVE' && !isAdmin && (
                  <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '13px', marginBottom: '14px', lineHeight: 1.5 }}>
                    <strong><BilingualText vi="Yêu cầu chỉnh sửa đã bị từ chối: " en="Edit request was rejected: " /></strong>
                    {formData.editRequestReviewNote || label('Không có phản hồi.', 'No feedback.')}
                  </div>
                )}

                {canRequestEdit && (
                  <div style={{ marginBottom: '14px' }}>
                    <p style={{ margin: '0 0 8px', fontSize: '12.5px', color: 'var(--color-muted)', lineHeight: 1.5 }}>
                      <BilingualText
                        vi="Kịch bản đã xuất bản. Nêu rõ lý do cần cập nhật; kịch bản vẫn hiển thị với học viên cho đến khi Admin duyệt yêu cầu."
                        en="This scenario is published. Describe what needs updating; it stays live for learners until Admin approves the request."
                      />
                    </p>
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={editReasonInput}
                      onChange={e => setEditReasonInput(e.target.value)}
                      placeholder={label('Ví dụ: cập nhật nhiệm vụ 1 và gợi ý trả lời...', 'e.g. update objective 1 and sample hints...')}
                      disabled={busy}
                    />
                    <button
                      type="button"
                      className="button !min-h-0 h-10 rounded-xl"
                      disabled={busy || !editReasonInput.trim()}
                      onClick={handleRequestEdit}
                      style={{ width: '100%', justifyContent: 'center', fontSize: '13px', fontWeight: 700, marginTop: '10px' }}
                    >
                      <Pencil size={15} />
                      <BilingualText vi="Gửi yêu cầu chỉnh sửa" en="Submit edit request" />
                    </button>
                  </div>
                )}

                {canReviewEditRequest && (
                  <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '14px', marginTop: '8px' }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: '14px', color: 'var(--color-ink)' }}>
                      <BilingualText vi="Duyệt yêu cầu chỉnh sửa kịch bản" en="Review scenario edit request" />
                    </h4>
                    <label style={{ fontSize: '13px' }}>
                      <BilingualText vi="Phản hồi của Admin" en="Admin response" />
                      <textarea
                        rows={3}
                        value={reviewNoteInput}
                        onChange={e => setReviewNoteInput(e.target.value)}
                        placeholder={label('Ghi chú cho Content Creator...', 'Note for Content Creator...')}
                        disabled={busy}
                        style={{ marginTop: '6px' }}
                      />
                    </label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
                      <button
                        type="button"
                        className="button !min-h-0 h-10 rounded-xl"
                        disabled={busy}
                        onClick={() => handleEditRequestDecision('APPROVE')}
                        style={{ width: '100%', justifyContent: 'center', fontSize: '13px', fontWeight: 700 }}
                      >
                        <CheckCircle2 size={15} />
                        <BilingualText vi="Duyệt & mở quyền chỉnh sửa" en="Approve & unlock editing" />
                      </button>
                      <button
                        type="button"
                        className="button secondary !min-h-0 h-10 rounded-xl"
                        disabled={busy || !reviewNoteInput.trim()}
                        onClick={() => handleEditRequestDecision('REJECT')}
                        style={{ width: '100%', justifyContent: 'center', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2', fontSize: '13px', fontWeight: 600 }}
                      >
                        <BilingualText vi="Từ chối yêu cầu" en="Reject request" />
                      </button>
                    </div>
                  </div>
                )}

                {canEdit && (
                  <div>
                    {readinessIssues.length > 0 ? (
                      <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fde68a', marginBottom: '14px' }}>
                        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#b45309' }}>
                          {readinessIssues.map((issue, idx) => (
                            <li key={idx} style={{ marginBottom: idx === readinessIssues.length - 1 ? 0 : '4px' }}>{issue}</li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 12px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#047857', fontSize: '12.5px', fontWeight: 600, marginBottom: '14px' }}>
                        <CheckCircle2 size={16} />
                        <BilingualText vi="Kịch bản đã đủ điều kiện gửi Admin kiểm duyệt." en="Scenario is ready to submit for Admin review." />
                      </div>
                    )}

                    <button
                      type="button"
                      className="button !min-h-0 h-10 rounded-xl"
                      disabled={busy || !isReadyToSubmit}
                      onClick={handleSaveAndSubmit}
                      style={{ width: '100%', justifyContent: 'center', fontSize: '13px', fontWeight: 700 }}
                    >
                      <Send size={15} />
                      <BilingualText vi={busy ? 'Đang gửi...' : 'Gửi kiểm duyệt'} en={busy ? 'Submitting...' : 'Submit for review'} />
                    </button>
                  </div>
                )}

                {!canEdit && formData.status === 'REVIEW' && !isAdmin && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '8px', background: '#eff6ff', color: '#1d4ed8', fontSize: '13px' }}>
                    <Clock size={16} />
                    <BilingualText
                      vi="Kịch bản đang chờ Admin phê duyệt. Nội dung tạm khóa chỉnh sửa trong thời gian xét duyệt."
                      en="Scenario is awaiting Admin review. Editing is locked during review."
                    />
                  </div>
                )}

                {canReview && (
                  <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '14px', marginTop: '8px' }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: '14px', color: 'var(--color-ink)' }}>
                      <BilingualText vi="Quyết định kiểm duyệt" en="Review decision" />
                    </h4>
                    <label style={{ fontSize: '13px' }}>
                      <BilingualText vi="Nhận xét cho người biên soạn" en="Feedback for Content Creator" />
                      <textarea
                        rows={3}
                        value={reviewNoteInput}
                        onChange={e => setReviewNoteInput(e.target.value)}
                        placeholder={label('Nêu nội dung cần chỉnh sửa nếu từ chối...', 'Specify required revisions if rejecting...')}
                        disabled={busy}
                        style={{ marginTop: '6px' }}
                      />
                    </label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
                      <button
                        type="button"
                        className="button !min-h-0 h-10 rounded-xl"
                        disabled={busy || !isReadyToSubmit}
                        onClick={() => handleAdminDecision('APPROVE')}
                        style={{ width: '100%', justifyContent: 'center', fontSize: '13px', fontWeight: 700 }}
                      >
                        <Globe size={15} />
                        <BilingualText vi="Phê duyệt & xuất bản" en="Approve & publish" />
                      </button>
                      <button
                        type="button"
                        className="button secondary !min-h-0 h-10 rounded-xl"
                        disabled={busy || !reviewNoteInput.trim()}
                        onClick={() => handleAdminDecision('REJECT')}
                        style={{ width: '100%', justifyContent: 'center', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2', fontSize: '13px', fontWeight: 600 }}
                      >
                        <BilingualText vi="Yêu cầu chỉnh sửa" en="Request revisions" />
                      </button>
                    </div>
                  </div>
                )}

                {isAdmin && !canReview && !canReviewEditRequest && (
                  <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--color-muted)' }}>
                    <BilingualText
                      vi="Tài khoản Admin xem kịch bản ở chế độ chỉ đọc để đảm bảo tính độc lập giữa biên soạn và kiểm duyệt."
                      en="Administrators view scenario content in read-only mode to separate authoring from review."
                    />
                  </p>
                )}
              </div>

              <fieldset disabled={!canEdit || busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="admin-card">
                  <h3 style={{ margin: '0 0 14px', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"Phân loại kịch bản"}</BilingualText></h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div>
                      <span style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: 'var(--color-ink)', marginBottom: '6px' }}>
                        <BilingualText>{"Trình độ (CEFR):"}</BilingualText>
                      </span>
                      <HolaSelect
                        fullWidth
                        align="left"
                        disabled={!canEdit || busy}
                        value={formData.level}
                        onChange={val => setFormData({ ...formData, level: val })}
                        options={[
                          { value: 'A1', label: vietnameseLabel('A1 - Sơ cấp 1') },
                          { value: 'A2', label: vietnameseLabel('A2 - Sơ cấp 2') },
                          { value: 'B1', label: vietnameseLabel('B1 - Trung cấp 1') },
                          { value: 'B2', label: vietnameseLabel('B2 - Trung cấp 2') },
                          { value: 'C1', label: vietnameseLabel('C1 - Nâng cao') },
                        ]}
                      />
                    </div>

                    <div>
                      <span style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: 'var(--color-ink)', marginBottom: '6px' }}>
                        <BilingualText>{"Chủ đề kịch bản:"}</BilingualText>
                      </span>
                      <HolaSelect
                        fullWidth
                        align="left"
                        disabled={!canEdit || busy}
                        value={formData.topic}
                        onChange={val => setFormData({ ...formData, topic: val })}
                        options={[
                          { value: 'dining', label: vietnameseLabel('Ẩm thực & Quán xá') },
                          { value: 'shopping', label: vietnameseLabel('Mua sắm & Mặc cả') },
                          { value: 'travel', label: vietnameseLabel('Di chuyển & Du lịch') },
                          { value: 'hospitality', label: vietnameseLabel('Khách sạn & Nghỉ dưỡng') },
                          { value: 'social', label: vietnameseLabel('Gia đình & Bạn bè') },
                          { value: 'work', label: vietnameseLabel('Giao tiếp công sở') },
                        ]}
                      />
                    </div>

                    <div>
                      <span style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: 'var(--color-ink)', marginBottom: '6px' }}>
                        <BilingualText>{"Độ khó hiển thị:"}</BilingualText>
                      </span>
                      <HolaSelect
                        fullWidth
                        align="left"
                        disabled={!canEdit || busy}
                        value={formData.difficulty || 'Dễ'}
                        onChange={val => setFormData({ ...formData, difficulty: val })}
                        options={[
                          { value: 'Dễ', label: vietnameseLabel('Dễ') },
                          { value: 'Dễ - Trung bình', label: vietnameseLabel('Dễ - Trung bình') },
                          { value: 'Trung bình', label: vietnameseLabel('Trung bình') },
                          { value: 'Nâng cao', label: vietnameseLabel('Nâng cao') },
                          { value: 'Thử thách', label: vietnameseLabel('Thử thách') },
                        ]}
                      />
                    </div>

                    <label><BilingualText>{"Địa điểm bối cảnh:"}</BilingualText><input
                        type="text"
                        value={formData.destination}
                        onChange={e => setFormData({ ...formData, destination: e.target.value })}
                        placeholder={vietnameseLabel("Hà Nội, Sài Gòn, Đà Nẵng...")}
                      />
                    </label>
                  </div>
                </div>

                <div className="admin-card">
                  <h3 style={{ margin: '0 0 14px', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"Điều kiện kết thúc phiên"}</BilingualText></h3>

                  <label><BilingualText>{"Số lượt trao đổi tối đa:"}</BilingualText><input
                      type="number"
                      min={4}
                      max={30}
                      value={formData.endCondition.maxTurns}
                      onChange={e => setFormData({ ...formData, endCondition: { ...formData.endCondition, maxTurns: parseInt(e.target.value) || 10 } })}
                    />
                  </label>

                  <label style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formData.endCondition.requireAllObjectives}
                      onChange={e => setFormData({ ...formData, endCondition: { ...formData.endCondition, requireAllObjectives: e.target.checked } })}
                      style={{ width: 'auto' }}
                    />
                    <span><BilingualText>{"Yêu cầu hoàn thành tất cả mục tiêu mới mở nút kết thúc"}</BilingualText></span>
                  </label>
                </div>
              </fieldset>

              <div className="admin-card">
                <h3 style={{ margin: '0 0 14px', fontSize: '16px', color: 'var(--color-ink)' }}><BilingualText>{"Tiêu chí phản hồi & Đánh giá"}</BilingualText></h3>
                <p style={{ fontSize: '12.5px', color: 'var(--color-red-hover)', margin: '0 0 12px' }}><BilingualText>{"Hệ thống phân tích 4 thang điểm cốt lõi dựa trên tương tác thực tế:"}</BilingualText></p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ background: 'var(--color-cream)', padding: '8px 12px', borderRadius: '8px', fontSize: '13px' }}>
                    <strong><BilingualText>{"Độ lưu loát"}</BilingualText></strong><BilingualText>{": Khả năng phản xạ và nhịp đối thoại."}</BilingualText></div>
                  <div style={{ background: 'var(--color-cream)', padding: '8px 12px', borderRadius: '8px', fontSize: '13px' }}>
                    <strong><BilingualText>{"Vốn từ vựng"}</BilingualText></strong><BilingualText>{": Từ ngữ chính xác theo chủ đề."}</BilingualText></div>
                  <div style={{ background: 'var(--color-cream)', padding: '8px 12px', borderRadius: '8px', fontSize: '13px' }}>
                    <strong><BilingualText>{"Ngữ pháp"}</BilingualText></strong><BilingualText>{": Trật tự từ và hư từ biểu cảm."}</BilingualText></div>
                  <div style={{ background: 'var(--color-cream)', padding: '8px 12px', borderRadius: '8px', fontSize: '13px' }}>
                    <strong><BilingualText>{"Văn hóa & Ngữ cảnh"}</BilingualText></strong><BilingualText>{": Kính ngữ, thái độ lịch thiệp."}</BilingualText></div>
                </div>
              </div>
            </div>
          </div>
        </form>
      ) : (
        /* Interactive Simulation Mode */
        <div className="admin-card" style={{ maxWidth: '800px', margin: '0 auto', background: 'var(--color-surface)' }}>
          <div style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: '14px', marginBottom: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--color-red-hover)', textTransform: 'uppercase' }}><BilingualText>{"SIMULATION TEST SANDBOX"}</BilingualText></span>
            <h2 style={{ margin: '4px 0', fontSize: '20px' }}><BilingualText>{"Thử nghiệm kịch bản:"}</BilingualText>{formData.aiRole.name} (<BilingualText vi={formData.titleVi || formData.title} en={formData.titleEn || formData.titleVi || formData.title} />)
            </h2>
          </div>

          <div style={{ minHeight: '280px', maxHeight: '420px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', padding: '10px 0' }}>
            {simMessages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
                  background: m.sender === 'user' ? 'var(--color-ink)' : 'var(--color-cream)',
                  color: m.sender === 'user' ? 'var(--color-surface)' : 'var(--color-ink)',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  maxWidth: '80%',
                  fontSize: '13.5px',
                  lineHeight: 1.5,
                }}
              >
                {m.text}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '16px', borderTop: '1px solid var(--color-border)', paddingTop: '14px' }}>
            <input
              type="text"
              placeholder={vietnameseLabel("Nhập thử phản hồi của học viên...")}
              value={simInput}
              onChange={e => setSimInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSimulateSend()}
            />
            <button type="button" className="button" onClick={handleSimulateSend}><BilingualText>{"Gửi thử"}</BilingualText></button>
          </div>
        </div>
      )}
    </div>
  );
}
