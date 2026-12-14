/**
 * Bộ nhớ đệm nội dung bài học (sessionStorage) để chuyển bài nhanh.
 */
import { contentService } from '@/features/learning/api/contentService';

/**
 * Lightweight session-scoped in-memory cache for enrolled lesson content
 * and in-flight request deduplication. Automatically clears if the
 * authenticated session token changes.
 */
let cachedSessionToken = null;
const lessonContentCache = new Map();
const inFlightLessonRequests = new Map();

// Xóa cache khi đổi người dùng.
function ensureSessionScope() {
  const currentToken =
    typeof window !== 'undefined' ? window.localStorage?.getItem('token') || '' : '';
  if (cachedSessionToken !== null && cachedSessionToken !== currentToken) {
    lessonContentCache.clear();
    inFlightLessonRequests.clear();
  }
  cachedSessionToken = currentToken;
}

function cacheKey(courseId, lessonId) {
  return `${courseId ?? 'default'}:${lessonId}`;
}

// Đọc / ghi cache.
export function getCachedLessonContent(courseId, lessonId) {
  ensureSessionScope();
  if (!lessonId) return null;
  return lessonContentCache.get(cacheKey(courseId, lessonId)) || null;
}

export function setCachedLessonContent(courseId, lessonId, data) {
  ensureSessionScope();
  if (!lessonId || !data) return;
  lessonContentCache.set(cacheKey(courseId, lessonId), data);
}

// Cập nhật tiến độ trong cache.
export function updateCachedLessonProgress(courseId, lessonId, progressResult) {
  ensureSessionScope();
  if (!lessonId || !progressResult) return;
  const key = cacheKey(courseId, lessonId);
  const existing = lessonContentCache.get(key);
  if (existing) {
    lessonContentCache.set(key, {
      ...existing,
      progress: progressResult,
    });
  }
}

// Xóa cache của một bài / một khóa.
export function invalidateLessonCache(courseId, lessonId) {
  ensureSessionScope();
  if (!lessonId) return;
  lessonContentCache.delete(cacheKey(courseId, lessonId));
}

export function invalidateCourseCache(courseId) {
  ensureSessionScope();
  const prefix = `${courseId ?? 'default'}:`;
  for (const key of lessonContentCache.keys()) {
    if (key.startsWith(prefix)) {
      lessonContentCache.delete(key);
    }
  }
}

/**
 * Fetches lesson details & activities with in-flight deduplication and
 * session-scoped caching. Never suppresses errors or bypasses backend auth.
 */
export function fetchLessonContentCached(courseId, lessonId) {
  ensureSessionScope();
  const key = cacheKey(courseId, lessonId);
  const existingRequest = inFlightLessonRequests.get(key);
  if (existingRequest) {
    return existingRequest;
  }

  const request = contentService
    .lesson(lessonId)
    .then((data) => {
      if (data && String(data.id) === String(lessonId)) {
        setCachedLessonContent(courseId, lessonId, data);
      }
      return data;
    })
    .finally(() => {
      if (inFlightLessonRequests.get(key) === request) {
        inFlightLessonRequests.delete(key);
      }
    });

  inFlightLessonRequests.set(key, request);
  return request;
}
