/**
 * Chuẩn hóa nguồn media: ánh xạ audio sang Cloudinary, ảnh/video, link YouTube thành link nhúng.
 */
import cloudinaryAudioUrls from './cloudinaryAudioUrls.js';

const configuredApiOrigin = (import.meta.env?.VITE_API_BASE_URL || '')
  .replace(/\/api\/?$/, '')
  .replace(/\/$/, '');

// Đổi tên file audio sang URL Cloudinary đã tải lên (nếu có).
export function cloudinaryAudioSource(source, urls = cloudinaryAudioUrls) {
  return urls[source] || source;
}

// Normalize only at render time; the original form/API values remain untouched.
export function mediaSource(value, type = 'image') {
  if (typeof value !== 'string') return null;
  const source = value.trim();
  if (!source || /^(?:null|undefined|\[object Object\])$/i.test(source) || /[\u0000-\u001f\u007f]/.test(source)) return null;
  const scheme = source.match(/^([a-z][a-z\d+.-]*):/i)?.[1]?.toLowerCase();
  if (!scheme) {
    const localSource = type === 'audio' ? cloudinaryAudioSource(source) : source;
    if (localSource.startsWith('/media/') && configuredApiOrigin) return `${configuredApiOrigin}${localSource}`;
    return localSource;
  }
  if (scheme === 'http' || scheme === 'https') {
    try { return new URL(source).hostname ? source : null; } catch { return null; }
  }
  if (scheme === 'blob') return source;
  if (scheme === 'data' && new RegExp(`^data:${type}/`, 'i').test(source)) return source;
  return null;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

// Đọc thời điểm bắt đầu (t=…) trong link YouTube.
function youtubeStartSeconds(value) {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

/** Convert supported YouTube URLs to a privacy-enhanced embed URL. */
export function youtubeEmbedSource(value) {
  const source = mediaSource(value, 'video');
  if (!source || !/^https?:/i.test(source)) return null;
  try {
    const url = new URL(source);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let id = '';
    if (host === 'youtu.be') {
      id = url.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else if (/^\/(?:embed|shorts|live)\//.test(url.pathname)) id = url.pathname.split('/')[2] || '';
    } else {
      return null;
    }
    if (!YOUTUBE_ID.test(id)) return null;
    const embed = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
    const start = youtubeStartSeconds(url.searchParams.get('start') || url.searchParams.get('t'));
    if (start > 0) embed.searchParams.set('start', String(start));
    embed.searchParams.set('rel', '0');
    return embed.toString();
  } catch {
    return null;
  }
}
