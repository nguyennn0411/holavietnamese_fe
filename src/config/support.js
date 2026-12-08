export const DEFAULT_SUPPORT_EMAIL = 'support@holavietnamese.online';

export function resolveSupportEmail(env = import.meta?.env) {
  const configured = typeof env?.VITE_SUPPORT_EMAIL === 'string'
    ? env.VITE_SUPPORT_EMAIL.trim()
    : '';
  return configured || DEFAULT_SUPPORT_EMAIL;
}

export function buildSupportMailto(email = SUPPORT_EMAIL, subject = '') {
  const target = typeof email === 'string' && email.trim() ? email.trim() : DEFAULT_SUPPORT_EMAIL;
  if (!subject) {
    return `mailto:${target}`;
  }
  return `mailto:${target}?subject=${encodeURIComponent(subject)}`;
}

export const SUPPORT_EMAIL = resolveSupportEmail();
export const SUPPORT_MAILTO = buildSupportMailto(SUPPORT_EMAIL);
