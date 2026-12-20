/**
 * Đọc tiếng Việt thành tiếng: ưu tiên file ghi âm sẵn (clip), nếu không có thì dùng
 * giọng đọc tiếng Việt của trình duyệt (SpeechSynthesis).
 */
import { toast } from 'sonner';
import { getStoredAudioSpeed } from '@/features/account/services/userSettingsService';

const VOICE_LOAD_TIMEOUT_MS = 1000;
let latestRequest = 0;

const isVietnamese = (voice) => /^vi([-_]|$)/i.test(voice?.lang || '');

/** Best Vietnamese voice in the list (natural/online voices first), or null. */
export function pickVietnameseVoice(voices = []) {
  const vietnamese = voices.filter(isVietnamese);
  return vietnamese.find((voice) => /natural|neural|online|google|enhanced|premium/i.test(voice.name || ''))
    || vietnamese[0] || null;
}

/** Remove written symbols that a voice would read aloud, e.g. "bố / ba" or "____". */
export function toSpokenVietnamese(text) {
  return String(text ?? '')
    .replace(/_{2,}/g, ', ')
    .replace(/([^\d\s])\s*[/|]\s*(?=[^\d\s])/g, '$1, ')
    .replace(/\s*[→–—]\s*/g, ', ')
    .replace(/[“”"*#`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Chrome fills the voice list asynchronously, so the first call can see an empty list.
function loadVoices(synth) {
  const voices = synth.getVoices();
  if (voices.length || typeof synth.addEventListener !== 'function') return Promise.resolve(voices);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      synth.removeEventListener('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    const timer = setTimeout(finish, VOICE_LOAD_TIMEOUT_MS);
    synth.addEventListener('voiceschanged', finish);
  });
}

// Recorded clips (scripts/speech) cover lesson, dictionary and home-page text, so those sound the
// same on every device. Anything else, such as AI replies, uses the device's Vietnamese voice.
const CLIP_BASE = '/assets/speech/v1/';
let clipIds = new Set();
let deviceVoiceOnly = false;
let activeClip = null;
let pendingTimer = null;

// Ghi nhận danh sách clip ghi âm có sẵn trên server.
export function setSpeechClips(ids) {
  clipIds = new Set(ids);
}

// Bật khi một trang muốn đọc mọi câu bằng giọng trình duyệt (vd. khóa học mẫu), bỏ qua clip ghi âm.
export function setDeviceVoiceOnly(enabled) {
  deviceVoiceOnly = Boolean(enabled);
}

if (typeof document !== 'undefined') {
  window.speechSynthesis?.getVoices?.();
  import('./speechClips.json').then((module) => setSpeechClips(module.default)).catch(() => {});
}

/** Text that sounds the same shares one clip: case and closing punctuation do not matter, "?" does. */
export function speechClipKey(text) {
  return toSpokenVietnamese(text).normalize('NFC').toLowerCase().replace(/^[\s,.]+|[\s.,!;:…]+$/g, '');
}

/** Short stable id (cyrb53) used as the clip's file name. */
export function speechClipId(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const char of speechClipKey(text)) {
    const code = char.codePointAt(0);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(11, '0');
}

// Đường dẫn file ghi âm tương ứng với một câu (nếu có).
export function speechClipUrl(text) {
  const id = speechClipId(text);
  return clipIds.has(id) ? `${CLIP_BASE}${id}.mp3` : null;
}

/** Stop recorded clips and the device voice, whichever is playing. */
export function stopVietnameseSpeech() {
  latestRequest += 1;
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  const clip = activeClip;
  activeClip = null;
  if (clip) {
    clip.audio.pause();
    clip.utterance.onend?.();
  }
  if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
}

// Phát một clip ghi âm; báo lại cho utterance khi bắt đầu/kết thúc.
async function playClip(url, utterance, request) {
  const audio = new Audio(url);
  const clip = { audio, utterance };
  audio.playbackRate = utterance.rate || 1;
  activeClip = clip;
  audio.onended = () => {
    if (activeClip !== clip) return;
    activeClip = null;
    utterance.onend?.();
  };
  try {
    await audio.play();
    if (activeClip === clip) utterance.onstart?.();
    return true;
  } catch {
    if (activeClip === clip) activeClip = null;
    // A newer request already ended this one; otherwise the device voice takes over.
    return request !== latestRequest;
  }
}

// Thông báo khi máy không có giọng đọc tiếng Việt.
export function vietnameseVoiceMissingMessage() {
  return document.documentElement.lang === 'vi'
    ? 'Thiết bị chưa có giọng đọc tiếng Việt. Hãy cài giọng tiếng Việt trong phần cài đặt giọng nói, hoặc mở trang bằng Microsoft Edge.'
    : 'This device has no Vietnamese voice. Install one in your speech settings, or open this page in Microsoft Edge.';
}

/**
 * Speak an utterance with its recorded clip, or else a Vietnamese voice only. Without one, browsers fall back to the default
 * (usually English) voice, which teaches learners a wrong pronunciation, so we tell them instead.
 */
export async function speakWithVietnameseVoice(utterance, { onUnavailable } = {}) {
  stopVietnameseSpeech();
  const synth = window.speechSynthesis;
  const request = latestRequest;
  const clipUrl = deviceVoiceOnly ? null : speechClipUrl(utterance.text);
  if (clipUrl && await playClip(clipUrl, utterance, request)) return true;
  const voices = await loadVoices(synth);
  if (request !== latestRequest) {
    utterance.onend?.();
    return false;
  }
  const voice = pickVietnameseVoice(voices);
  // Some mobile browsers never expose their voices; there the language tag alone selects one.
  if (!voice && voices.length) {
    if (onUnavailable) onUnavailable();
    else {
      toast.error(vietnameseVoiceMissingMessage(), { id: 'vietnamese-voice-missing' });
      utterance.onend?.();
    }
    return false;
  }
  const spokenText = toSpokenVietnamese(utterance.text);
  const rate = utterance.rate || 1;
  const slowVoice = rate <= 0.75 ? voices.find((v) => isVietnamese(v) && v.localService) || voice : voice;

  // Remote browser TTS voices (e.g. Chrome Google Vietnamese) clamp slow rates;
  // speak slow device speech word-by-word with brief pauses so slow mode is clearly slower.
  if (rate <= 0.75 && typeof SpeechSynthesisUtterance !== 'undefined') {
    const words = spokenText.split(/\s+/).filter(Boolean);
    const slowRate = Math.min(rate, 0.6);
    const speakWord = (index) => {
      if (request !== latestRequest) return;
      if (index >= words.length) {
        utterance.onend?.();
        return;
      }
      const part = new SpeechSynthesisUtterance(words[index]);
      part.lang = slowVoice?.lang || 'vi-VN';
      if (slowVoice) part.voice = slowVoice;
      part.rate = slowRate;
      if (index === 0) part.onstart = () => utterance.onstart?.();
      part.onerror = (event) => utterance.onerror?.(event);
      part.onend = () => {
        if (request !== latestRequest) return;
        if (index + 1 < words.length) {
          pendingTimer = setTimeout(() => speakWord(index + 1), 220);
        } else {
          utterance.onend?.();
        }
      };
      synth.speak(part);
    };
    speakWord(0);
    return true;
  }

  utterance.text = spokenText;
  utterance.lang = voice?.lang || 'vi-VN';
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
  return true;
}

/** Speak Vietnamese text at the given rate, or at the learner's configured audio speed. */
export const speakVietnamese = (text, rate) => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = typeof rate === 'number' ? rate : getStoredAudioSpeed();
  speakWithVietnameseVoice(utterance);
};

export default speakVietnamese;
