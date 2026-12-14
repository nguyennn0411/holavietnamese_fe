/**
 * Theo dõi bài kiểm tra đang làm (để chặn mở nhiều tab và nhận biết trang kiểm tra).
 */
import { contentService } from '@/features/learning/api/contentService';
import { learningPathService } from '@/features/learning/learning-path/api/learningPathService';

export { isAiTestBlockedError } from '@/features/ai/utils/aiTestBlock';

/**
 * Tracks the test the learner is taking so that leaving it counts as a 0% attempt.
 *
 * The open test page writes a heartbeat to localStorage every few seconds. Reloading the same
 * page (F5) keeps the attempt. When the learner closes the tab or opens another page, the
 * heartbeat goes stale and the layout closes the attempt on the server.
 */
const STORAGE_KEY = 'hola:active-quiz-attempt';
export const ACTIVE_TEST_HEARTBEAT_MS = 4000;
export const ACTIVE_TEST_STALE_MS = 15000;

// Đọc / đánh dấu / xóa bài kiểm tra đang làm.
export function readActiveTest() {
  try {
    const record = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return record?.kind ? record : null;
  } catch {
    return null;
  }
}

export function markActiveTest(kind, id) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ kind, id: String(id ?? ''), ts: Date.now() }));
  } catch {
    // Storage may be unavailable (private mode); the server still blocks AI during the test.
  }
}

export function clearActiveTest(kind, id) {
  const record = readActiveTest();
  if (!record) return;
  if (kind && (record.kind !== kind || (id != null && record.id !== String(id)))) return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

// Bản ghi còn mới không.
export function isActiveTestFresh(record, now = Date.now()) {
  return Boolean(record?.ts) && now - Number(record.ts) < ACTIVE_TEST_STALE_MS;
}

/** True when the pathname is the page where the recorded test is taken (so it must not be closed). */
export function isActiveTestRoute(record, pathname) {
  if (!record) return false;
  if (record.kind === 'assessment') return pathname.startsWith('/learning-path');
  if (record.kind === 'quiz') {
    return new RegExp(`/quiz-attempts/${record.id}/?$`).test(pathname);
  }
  return false;
}

/** Closes the recorded test on the server as a 0% attempt. */
export async function forfeitRecordedTest(record) {
  if (!record) return null;
  if (record.kind === 'assessment') return learningPathService.forfeitAssessment();
  if (record.kind === 'quiz' && record.id) return contentService.forfeitAttempt(record.id);
  return contentService.forfeitActiveAttempts();
}

/** Routes where Hola AI is hidden: quiz start screens and attempts (result pages stay allowed). */
const TEST_ROUTE_PATTERNS = [
  /^\/(?:courses\/[^/]+\/(?:lessons?\/[^/]+\/)?)?(?:quizzes|quiz)\/[^/]+\/?$/,
  /^\/(?:courses\/[^/]+\/(?:lessons?\/[^/]+\/)?)?quiz-attempts\/[^/]+\/?$/,
  /^\/trial\/[^/]+\/quizzes\//,
  /^\/onboarding\/placement-test/,
];

// Đường dẫn có phải trang làm bài kiểm tra không.
export function isTestRoute(pathname = '') {
  return TEST_ROUTE_PATTERNS.some(pattern => pattern.test(pathname));
}
