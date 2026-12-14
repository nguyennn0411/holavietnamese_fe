/**
 * Đọc và định dạng ngày giờ từ BE (nhiều định dạng khác nhau) cho giao diện.
 */
const LOCAL_DATE_TIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?)?$/;

const HAS_TIMEZONE_RE = /(?:[zZ]|[+-]\d{2}:?\d{2})$/;

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * Parses a Backend LocalDateTime string (no timezone) as wall-clock time without
 * shifting timezones, while still supporting ISO strings that explicitly carry a timezone.
 */
export function parseBackendDateTime(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const raw = String(value).trim();
  if (!raw) return null;

  if (!HAS_TIMEZONE_RE.test(raw)) {
    const match = raw.match(LOCAL_DATE_TIME_RE);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const hour = match[4] !== undefined ? Number(match[4]) : 0;
      const minute = match[5] !== undefined ? Number(match[5]) : 0;
      const second = match[6] !== undefined ? Number(match[6]) : 0;
      const parsed = new Date(year, month - 1, day, hour, minute, second);
      if (
        !Number.isNaN(parsed.getTime()) &&
        parsed.getFullYear() === year &&
        parsed.getMonth() === month - 1 &&
        parsed.getDate() === day
      ) {
        return parsed;
      }
      return null;
    }
  }

  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Formats a user registration timestamp into structured parts for tables and detail views.
 * - `vi`: DD/MM/YYYY + HH:mm (tooltip: DD/MM/YYYY HH:mm:ss)
 * - `en`: MMM DD, YYYY + HH:mm (tooltip: MMM DD, YYYY, HH:mm:ss)
 */
export function formatRegistrationDate(value, language = 'vi') {
  const date = parseBackendDateTime(value);
  if (!date) {
    return {
      isValid: false,
      date: '—',
      time: '',
      full: '',
      iso: undefined,
    };
  }

  const isVi = String(language || 'vi').toLowerCase().startsWith('vi');
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());
  const time = `${hours}:${minutes}`;
  const timeWithSeconds = `${hours}:${minutes}:${seconds}`;

  const dateText = isVi
    ? `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`
    : new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }).format(date);

  const full = isVi ? `${dateText} ${timeWithSeconds}` : `${dateText}, ${timeWithSeconds}`;

  return {
    isValid: true,
    date: dateText,
    time,
    full,
    iso: typeof value === 'string' ? value : date.toISOString(),
  };
}
