/**
 * Panel kiểm duyệt nội dung nội tuyến (inline) dùng chung cho Vocabulary,
 * Regional Vocabulary và Explore Destination — đồng bộ giao diện với CultureManagementEditPage.
 */
import { useState } from 'react';
import { CheckCircle2, Clock, Globe, Pencil, ShieldCheck, XCircle } from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { AdminStatusBadge } from '@/shared/components/common/AdminStatusBadge';

/** Văn bản phụ hiển thị trạng thái yêu cầu mở chỉnh sửa dưới badge trạng thái chính (không viền/nền pill). */
export function EditRequestStatusBadge({ item }) {
  const label = useBilingualLabel();
  if (!item || !item.editRequestStatus) return null;

  const status = String(item.status || item.publicationStatus || '').toUpperCase();
  const isPublished = status === 'PUBLISHED' || status === 'ACTIVE';
  const isDraft = status === 'DRAFT';

  const baseStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '12px',
    fontWeight: 500,
    lineHeight: 1.25,
    whiteSpace: 'nowrap',
  };

  if (isPublished && item.editRequestStatus === 'PENDING') {
    return (
      <span
        title={item.editRequestReason || label('Chờ duyệt chỉnh sửa', 'Edit request pending')}
        style={{ ...baseStyle, color: '#B45309' }}
      >
        <Clock size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
        <BilingualText vi="Chờ duyệt chỉnh sửa" en="Edit request pending" />
      </span>
    );
  }
  if (isPublished && item.editRequestStatus === 'REJECTED') {
    return (
      <span
        title={item.editRequestReviewNote || label('Từ chối yêu cầu chỉnh sửa', 'Edit request rejected')}
        style={{ ...baseStyle, color: '#B91C1C' }}
      >
        <XCircle size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
        <BilingualText vi="Từ chối yêu cầu" en="Edit request rejected" />
      </span>
    );
  }
  if (isDraft && item.editRequestStatus === 'APPROVED') {
    return (
      <span
        title={label('Yêu cầu chỉnh sửa đã được duyệt', 'Edit request approved')}
        style={{ ...baseStyle, color: '#15803D' }}
      >
        <CheckCircle2 size={13} aria-hidden="true" style={{ flexShrink: 0 }} />
        <BilingualText vi="Đã mở chỉnh sửa" en="Editing unlocked" />
      </span>
    );
  }
  return null;
}

/**
 * Panel kiểm duyệt đặt trực tiếp phía trên các trường nội dung trong màn hình chi tiết,
 * bám sát thiết kế của CultureManagementEditPage.jsx.
 */
export function ContentGovernancePanel({
  item,
  headingVi = 'Kiểm duyệt nội dung',
  headingEn = 'Content review',
  placeholderVi = 'Mô tả rõ nội dung cần cập nhật hoặc sửa lỗi...',
  placeholderEn = 'Describe what needs to be updated or corrected...',
  canWrite = false,
  canReview = false,
  onRequestEdit,
  onReviewEditRequest,
  onReviewContent,
}) {
  const label = useBilingualLabel();
  const [reasonInput, setReasonInput] = useState('');
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!item) return null;

  const status = item.status || 'DRAFT';
  const canRequestEdit = canWrite && !canReview && status === 'PUBLISHED' && item.editRequestStatus !== 'PENDING' && Boolean(onRequestEdit);
  const canReviewEditRequest = canReview && status === 'PUBLISHED' && item.editRequestStatus === 'PENDING' && Boolean(onReviewEditRequest);
  const canReviewInitial = canReview && status === 'PENDING_REVIEW' && Boolean(onReviewContent);

  const hasPanelContent =
    canRequestEdit
    || canReviewEditRequest
    || canReviewInitial
    || (status === 'PENDING_REVIEW' && !canReview)
    || (status === 'PUBLISHED' && item.editRequestStatus === 'PENDING')
    || (status === 'PUBLISHED' && item.editRequestStatus === 'REJECTED' && !canReview);

  if (!hasPanelContent) return null;

  const handleSubmitRequest = async () => {
    const cleanReason = reasonInput.trim();
    if (!cleanReason || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onRequestEdit(cleanReason);
      setReasonInput('');
    } catch (err) {
      setError(err?.message || label('Không thể gửi yêu cầu chỉnh sửa.', 'Failed to submit edit request.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditRequestDecision = async (decision) => {
    if (submitting) return;
    const cleanNote = reviewNoteInput.trim();
    if (decision === 'REJECT' && !cleanNote) {
      setError(label('Vui lòng nhập phản hồi khi từ chối yêu cầu chỉnh sửa.', 'Please enter a review note when rejecting.'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onReviewEditRequest(decision, cleanNote);
      setReviewNoteInput('');
    } catch (err) {
      setError(err?.message || label('Không thể xử lý yêu cầu chỉnh sửa.', 'Failed to review edit request.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitialContentDecision = async (decision) => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await onReviewContent(decision);
    } catch (err) {
      setError(err?.message || label('Không thể xử lý phê duyệt nội dung.', 'Failed to review content.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="admin-card"
      style={{
        marginBottom: '18px',
        padding: '16px 18px',
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '14px',
        display: 'grid',
        gap: '14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <ShieldCheck size={18} style={{ color: '#c2410c', flexShrink: 0 }} aria-hidden="true" />
        <strong style={{ fontSize: '15px', color: 'var(--color-ink, #0f172a)' }}>
          <BilingualText vi={headingVi} en={headingEn} />
        </strong>
        <AdminStatusBadge status={status} size="sm" />
      </div>

      {status === 'PENDING_REVIEW' && !canReview && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '8px',
            background: '#eff6ff',
            color: '#1d4ed8',
            fontSize: '13px',
          }}
        >
          <Clock size={16} style={{ flexShrink: 0 }} aria-hidden="true" />
          <BilingualText
            vi="Nội dung đang chờ Admin phê duyệt. Chỉnh sửa tạm khóa trong thời gian xét duyệt."
            en="Content is awaiting Admin review. Editing is locked during review."
          />
        </div>
      )}

      {item.editRequestStatus === 'PENDING' && status === 'PUBLISHED' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '10px',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1d4ed8',
            fontSize: '13px',
            lineHeight: 1.5,
          }}
        >
          <Clock size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>
            <strong>
              <BilingualText
                vi="Yêu cầu mở chỉnh sửa đang chờ Admin duyệt. "
                en="Edit request awaiting Admin approval. "
              />
            </strong>
            {item.editRequestReason}
          </span>
        </div>
      )}

      {item.editRequestStatus === 'REJECTED' && status === 'PUBLISHED' && !canReview && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '10px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: '13px',
            lineHeight: 1.5,
          }}
        >
          <strong>
            <BilingualText vi="Yêu cầu chỉnh sửa đã bị từ chối: " en="Edit request was rejected: " />
          </strong>
          {item.editRequestReviewNote || label('Không có phản hồi.', 'No feedback.')}
        </div>
      )}

      {canRequestEdit && (
        <div>
          <p style={{ margin: '0 0 8px', fontSize: '12.5px', color: 'var(--color-muted, #64748b)', lineHeight: 1.5 }}>
            <BilingualText
              vi="Nội dung đã xuất bản. Nêu rõ lý do cần cập nhật; nội dung vẫn hiển thị với học viên cho đến khi Admin duyệt yêu cầu."
              en="This content is published. Describe what needs updating; it stays live for learners until Admin approves the request."
            />
          </p>
          <textarea
            rows={3}
            maxLength={2000}
            value={reasonInput}
            onChange={(e) => { setReasonInput(e.target.value); setError(''); }}
            placeholder={label(placeholderVi, placeholderEn)}
            disabled={submitting}
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              fontSize: '13.5px',
              fontFamily: 'inherit',
              boxSizing: 'border-box',
            }}
          />
          <button
            type="button"
            className="button"
            disabled={submitting || !reasonInput.trim()}
            onClick={handleSubmitRequest}
            style={{ marginTop: '10px', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Pencil size={15} aria-hidden="true" />
            <BilingualText vi="Gửi yêu cầu chỉnh sửa" en="Submit edit request" />
          </button>
        </div>
      )}

      {canReviewEditRequest && (
        <div>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155' }}>
            <BilingualText
              vi="Phản hồi của Admin (bắt buộc khi từ chối)"
              en="Admin response (required to reject)"
            />
            <textarea
              rows={3}
              maxLength={2000}
              value={reviewNoteInput}
              onChange={(e) => { setReviewNoteInput(e.target.value); setError(''); }}
              placeholder={label('Ghi chú cho Content Creator...', 'Note for the Content Creator...')}
              disabled={submitting}
              style={{
                width: '100%',
                marginTop: '6px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                fontSize: '13.5px',
                fontFamily: 'inherit',
                fontWeight: 400,
                boxSizing: 'border-box',
              }}
            />
          </label>
          <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button"
              disabled={submitting}
              onClick={() => handleEditRequestDecision('APPROVE')}
              style={{ fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              <BilingualText vi="Duyệt & mở quyền chỉnh sửa" en="Approve & unlock editing" />
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={submitting || !reviewNoteInput.trim()}
              onClick={() => handleEditRequestDecision('REJECT')}
              style={{ fontSize: '13px', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
            >
              <BilingualText vi="Từ chối yêu cầu" en="Reject request" />
            </button>
          </div>
        </div>
      )}

      {canReviewInitial && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="button"
            disabled={submitting}
            onClick={() => handleInitialContentDecision('APPROVE')}
            style={{ fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Globe size={15} aria-hidden="true" />
            <BilingualText vi="Phê duyệt & xuất bản" en="Approve & publish" />
          </button>
          <button
            type="button"
            className="button secondary"
            disabled={submitting}
            onClick={() => handleInitialContentDecision('REJECT')}
            style={{ fontSize: '13px', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
          >
            <BilingualText vi="Trả về bản nháp" en="Return to draft" />
          </button>
        </div>
      )}

      {error && (
        <div role="alert" style={{ color: '#dc2626', fontSize: '13px', fontWeight: 600 }}>
          {error}
        </div>
      )}
    </div>
  );
}
