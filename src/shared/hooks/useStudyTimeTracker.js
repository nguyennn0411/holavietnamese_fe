/**
 * Đo thời gian học thực tế: chỉ tính khi đang ở trang học, tab đang mở và người dùng còn
 * thao tác (hoặc đang phát media); gửi số giây lên BE định kỳ và khi rời trang.
 */
import { useEffect, useRef } from 'react';
import axiosClient from '@/shared/api/axiosClient';

/*
 * Real study time. While a signed-in learner is on a study screen (lesson, quiz, vocabulary,
 * AI practice, ...) with the tab visible and not idle, active seconds are counted and sent to
 * POST /api/users/study-time about every 30 seconds. Browsing pages (home, profile, settings,
 * course lists) are not counted.
 */

const ENDPOINT = '/api/users/study-time';
const FLUSH_EVERY_SECONDS = 30;
/** The server never adds more than this per report. */
const MAX_PENDING_SECONDS = 120;
/** No mouse, keyboard, touch or scroll for this long = idle, unless media is playing. */
export const IDLE_AFTER_MS = 2 * 60 * 1000;
/** Watching an embedded video (focus inside an iframe) gives no input events: allow longer. */
const IFRAME_IDLE_AFTER_MS = 15 * 60 * 1000;
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'];

// Các trang được tính là thời gian học, kèm nguồn (bài học, từ vựng, AI…).
const STUDY_ROUTES = [
  [/^\/courses\/[^/]+\/(lessons\/[^/]+\/)?(quizzes|quiz-attempts)\//, 'quiz'],
  [/^\/(quizzes|quiz-attempts)\//, 'quiz'],
  [/^\/courses\/[^/]+\/(lessons\/[^/]+|learn)\/?$/, 'lesson'],
  [/^\/vocabulary(\/|$)/, 'vocabulary'],
  [/^\/regional-vietnamese(\/|$)/, 'vocabulary'],
  [/^\/alphabet(\/|$)/, 'pronunciation'],
  [/^\/ai-tutor(\/|$)/, 'ai'],
  [/^\/(ai-roleplay|ai\/roleplay)\//, 'roleplay'],
  [/^\/culture\/[^/]+/, 'culture'],
  [/^\/(explore|destinations)\/[^/]+/, 'explore'],
];

/** Which study activity a page is, or null when the page is not study time. */
export function studySourceForPath(pathname = '', aiSidebarOpen = false) {
  const path = String(pathname || '').replace(/\/+$/, '') || '/';
  for (const [pattern, source] of STUDY_ROUTES) {
    if (pattern.test(path)) return source;
  }
  // Talking with the AI Coach panel counts on any page.
  return aiSidebarOpen ? 'ai' : null;
}

// Có video/audio nào đang phát không (đang phát thì vẫn tính là đang học).
function mediaIsPlaying() {
  return Array.from(document.querySelectorAll('video, audio')).some((m) => !m.paused && !m.ended);
}

/** Sends a report that survives closing or reloading the tab. */
function sendOnUnload(source, seconds) {
  const token = localStorage.getItem('token');
  if (!token || seconds <= 0) return;
  try {
    fetch(new URL(ENDPOINT, axiosClient.defaults.baseURL).toString(), {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ source, seconds }),
    }).catch(() => {});
  } catch {
    // ignore: time is best effort
  }
}

// Hook chính: bật bộ đếm khi đăng nhập và đang ở trang học.
export function useStudyTimeTracker({ enabled, pathname, aiSidebarOpen }) {
  const source = enabled ? studySourceForPath(pathname, aiSidebarOpen) : null;
  const state = useRef({ source: null, pending: 0, lastInput: Date.now(), sending: false });

  // Remember the last time the learner did something.
  useEffect(() => {
    if (!enabled) return undefined;
    const mark = () => { state.current.lastInput = Date.now(); };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, mark, { passive: true, capture: true }));
    return () => ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, mark, { capture: true }));
  }, [enabled]);

  useEffect(() => {
    const s = state.current;

    const flush = (unloading = false) => {
      const seconds = Math.min(s.pending, MAX_PENDING_SECONDS);
      const from = s.source;
      if (!from || seconds <= 0) return;
      if (unloading) {
        s.pending = 0;
        sendOnUnload(from, seconds);
        return;
      }
      if (s.sending) return;
      s.pending -= seconds;
      s.sending = true;
      axiosClient.post(ENDPOINT, { source: from, seconds })
        .catch(() => {
          // Keep the time for the next try, still within what the server accepts.
          s.pending = Math.min(MAX_PENDING_SECONDS, s.pending + seconds);
        })
        .finally(() => { s.sending = false; });
    };

    // Changed page: send what the previous activity collected, then count the new one.
    // Signed out: drop it instead (the token is gone, a request would only fail with 401).
    if (s.source !== source) {
      if (enabled) flush();
      s.source = source;
      s.pending = 0;
      s.lastInput = Date.now();
    }
    if (!source) return undefined;

    const tick = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const idleFor = Date.now() - s.lastInput;
      const inIframe = document.activeElement?.tagName === 'IFRAME';
      const active = idleFor < IDLE_AFTER_MS
        || mediaIsPlaying()
        || (inIframe && idleFor < IFRAME_IDLE_AFTER_MS);
      if (!active) return;
      s.pending = Math.min(MAX_PENDING_SECONDS, s.pending + 1);
      if (s.pending >= FLUSH_EVERY_SECONDS) flush();
    }, 1000);

    const onHidden = () => { if (document.visibilityState === 'hidden') flush(true); };
    const onPageHide = () => flush(true);
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [source, enabled]);
}
