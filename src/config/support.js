/**
 * Email hỗ trợ: lấy từ biến môi trường hoặc dùng giá trị mặc định, và tạo link mailto.
 */
export const DEFAULT_SUPPORT_EMAIL = 'support@holavietnamese.online';

// Đọc email hỗ trợ từ biến môi trường VITE_SUPPORT_EMAIL (nếu có).
export function resolveSupportEmail(env = import.meta?.env) {
  const configured = typeof env?.VITE_SUPPORT_EMAIL === 'string'
    ? env.VITE_SUPPORT_EMAIL.trim()
    : '';
  return configured || DEFAULT_SUPPORT_EMAIL;
}

// Tạo đường dẫn mailto:, kèm tiêu đề thư nếu có.
export function buildSupportMailto(email = SUPPORT_EMAIL, subject = '') {
  const target = typeof email === 'string' && email.trim() ? email.trim() : DEFAULT_SUPPORT_EMAIL;
  if (!subject) {
    return `mailto:${target}`;
  }
  return `mailto:${target}?subject=${encodeURIComponent(subject)}`;
}

export const SUPPORT_EMAIL = resolveSupportEmail();
export const SUPPORT_MAILTO = buildSupportMailto(SUPPORT_EMAIL);
