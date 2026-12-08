/**
 * User Settings Service
 * Manages local persistence, cross-component reactivity, and live tests
 * for learning audio speed, daily goals, pronunciation hints, translations, and streak notifications.
 */

import { bilingualLabel } from '@/shared/components/common/BilingualText';

export const DEFAULT_USER_SETTINGS = {
  audioSpeed: 1.0,
  dailyLearningGoalMinutes: 15,
  pronunciationHintsEnabled: true,
  autoTranslateEnabled: true,
  notificationsEnabled: true,
  learningEmailEnabled: true,
  learningReminderEmailEnabled: true,
  vocabularyReminderEmailEnabled: false,
  achievementEmailEnabled: true,
  weeklyReportEmailEnabled: false,
  systemEmailEnabled: false,
  contentReviewEmailEnabled: true,
};

const SETTINGS_STORAGE_KEY = 'hola_user_settings';
const SETTINGS_EVENT = 'hola-settings-changed';

export function normalizeUserSettings(parsed = {}) {
  const safe = parsed && typeof parsed === 'object' ? parsed : {};
  const boolOrDefault = (key) =>
    typeof safe[key] === 'boolean' ? safe[key] : DEFAULT_USER_SETTINGS[key];

  return {
    audioSpeed: typeof safe.audioSpeed === 'number' ? safe.audioSpeed : DEFAULT_USER_SETTINGS.audioSpeed,
    dailyLearningGoalMinutes: typeof safe.dailyLearningGoalMinutes === 'number'
      ? safe.dailyLearningGoalMinutes
      : DEFAULT_USER_SETTINGS.dailyLearningGoalMinutes,
    pronunciationHintsEnabled: boolOrDefault('pronunciationHintsEnabled'),
    autoTranslateEnabled: boolOrDefault('autoTranslateEnabled'),
    notificationsEnabled: boolOrDefault('notificationsEnabled'),
    learningEmailEnabled: boolOrDefault('learningEmailEnabled'),
    learningReminderEmailEnabled: boolOrDefault('learningReminderEmailEnabled'),
    vocabularyReminderEmailEnabled: boolOrDefault('vocabularyReminderEmailEnabled'),
    achievementEmailEnabled: boolOrDefault('achievementEmailEnabled'),
    weeklyReportEmailEnabled: boolOrDefault('weeklyReportEmailEnabled'),
    systemEmailEnabled: boolOrDefault('systemEmailEnabled'),
    contentReviewEmailEnabled: boolOrDefault('contentReviewEmailEnabled'),
  };
}

/**
 * Retrieve current user settings from localStorage with fallback to defaults.
 */
export function getStoredSettings() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_USER_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    return normalizeUserSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

/**
 * Save user settings to localStorage and notify all listeners.
 */
export function saveStoredSettings(patch) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_USER_SETTINGS, ...patch };
  }
  const current = getStoredSettings();
  const next = { ...current, ...patch };
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
  } catch (err) {
    console.error('Failed to save settings locally:', err);
  }
  return next;
}

/**
 * Get current configured audio playback rate (e.g. 0.75, 0.85, 1.0, 1.25).
 */
export function getStoredAudioSpeed() {
  return getStoredSettings().audioSpeed || 1.0;
}

/**
 * Check if pronunciation & tongue placement hints are active.
 */
export function isPronunciationHintsEnabled() {
  return getStoredSettings().pronunciationHintsEnabled !== false;
}

/**
 * Check if bilingual subtitles / translations are active.
 */
export function isAutoTranslateEnabled() {
  return getStoredSettings().autoTranslateEnabled !== false;
}

/**
 * Check if daily streak reminders are active.
 */
export function isNotificationsEnabled() {
  return getStoredSettings().notificationsEnabled !== false;
}

/**
 * Play a test sample of Vietnamese speech at a specific rate.
 * @param {number} rate - Playback rate (0.75 - 1.25)
 * @param {string} [text] - Optional text to speak
 * @param {Function} [onEnd] - Callback when playback finishes
 */
export function playAudioSpeedSample(rate, text, onEnd) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (typeof onEnd === 'function') onEnd();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const sampleText = text || 'Xin chào! Đây là tốc độ phát âm mẫu của bạn trên HolaVietnamese.';
    const utterance = new SpeechSynthesisUtterance(sampleText);
    utterance.lang = 'vi-VN';
    utterance.rate = typeof rate === 'number' ? rate : getStoredAudioSpeed();

    // Prefer a native Vietnamese voice if available
    const voices = window.speechSynthesis.getVoices() || [];
    const viVoice = voices.find((v) => (v.lang || '').toLowerCase().startsWith('vi'));
    if (viVoice) {
      utterance.voice = viVoice;
    }

    if (typeof onEnd === 'function') {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch (err) {
    console.warn('SpeechSynthesis error:', err);
    if (typeof onEnd === 'function') onEnd();
    return false;
  }
}

/**
 * Play a specific tone sample word (e.g. ba, bà, bá, bả, bã, bạ) at the configured speed.
 */
export function playToneSample(word, rate, onEnd) {
  return playAudioSpeedSample(rate, word, onEnd);
}

/**
 * Stop any ongoing speech synthesis playback.
 */
export function stopSpeechSample() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Test Streak reminder notification using Web Notification API.
 * Requests permission if needed, and fires a native desktop notification.
 */
export async function sendTestNotification() {
  if (typeof window === 'undefined') {
    return { success: false, status: 'unsupported', message: bilingualLabel('Môi trường không hỗ trợ Web Notification.', 'This environment does not support web notifications.') };
  }

  if (!('Notification' in window)) {
    return {
      success: false,
      status: 'unsupported',
      message: bilingualLabel('Trình duyệt này không hỗ trợ hiển thị thông báo ngoài màn hình (Web Notification).', 'This browser does not support desktop notifications.'),
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = 'denied';
    }
  }

  if (permission === 'granted') {
    try {
      const notification = new Notification(bilingualLabel('🔥 HolaVietnamese: Giữ chuỗi Streak hôm nay!', '🔥 HolaVietnamese: Keep your streak today!'), {
        body: bilingualLabel('Bạn ơi, hãy dành 10-15 phút hoàn thành bài học trước 21h để duy trì chuỗi học tập nhé!', 'Spend 10-15 minutes on a lesson before 9:00 PM to keep your learning streak going!'),
        icon: '/favicon.ico',
        tag: 'hola-streak-reminder-test',
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
      return {
        success: true,
        status: 'granted',
        message: bilingualLabel('Đã gửi thông báo hệ thống mẫu thành công!', 'Test notification sent!'),
      };
    } catch (err) {
      return {
        success: false,
        status: 'error',
        message: bilingualLabel('Lỗi khi gửi thông báo: ', 'Could not send the notification: ') + (err.message || bilingualLabel('Không thể tạo thông báo.', 'Notification could not be created.')),
      };
    }
  }

  return {
    success: false,
    status: 'denied',
    message: bilingualLabel('Bạn đang tắt quyền thông báo trên trình duyệt. Hãy bấm vào biểu tượng ổ khóa cạnh thanh địa chỉ để bật lại nhé!', 'Notifications are blocked in your browser. Click the lock icon next to the address bar to allow them.'),
  };
}
