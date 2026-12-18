/**
 * Hook tải và cập nhật lộ trình học của học viên.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { learningPathService } from '@/features/learning/learning-path/api/learningPathService';
import {
  fetchCourseRoadmapPreview,
  isSameCourseId,
  normalizeCourseIdKey,
} from '@/features/learning/learning-path/utils/roadmapPreview';
import { extractLearningPathLevel, notifyUserLevelChanged } from '@/shared/utils/userLevel';

// Lỗi do yêu cầu bị hủy (không cần báo người dùng).
export const isCanceledRequest = reason => (
  reason?.code === 'ERR_CANCELED'
  || reason?.name === 'CanceledError'
  || reason?.name === 'AbortError'
);

// Hook lộ trình.
export function useLearningPath() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [selectingCourseId, setSelectingCourseId] = useState(null);
  const loadSequence = useRef(0);
  const selectSequence = useRef(0);
  const selectControllerRef = useRef(null);
  const roadmapCacheRef = useRef(new Map());
  const dataRef = useRef(null);

  const applyPathState = useCallback((next) => {
    selectControllerRef.current?.abort();
    selectControllerRef.current = null;
    selectSequence.current += 1;
    setRoadmapLoading(false);
    setSelectingCourseId(null);
    roadmapCacheRef.current.clear();

    if (next && typeof next === 'object') {
      const initialKey = normalizeCourseIdKey(next.roadmapCourse);
      if (initialKey && Array.isArray(next.roadmap)) {
        roadmapCacheRef.current.set(initialKey, {
          roadmapCourse: next.roadmapCourse,
          roadmap: next.roadmap,
          roadmapPreview: Boolean(next.roadmapPreview ?? !next.roadmapCourse?.isEnrolled),
        });
      }
      notifyUserLevelChanged(extractLearningPathLevel(next));
    }

    dataRef.current = next;
    setData(next);
  }, []);

  const load = useCallback(async (signal) => {
    const request = ++loadSequence.current;
    setLoading(true);
    setError('');
    try {
      const next = await learningPathService.me(signal ? { signal } : {});
      if (loadSequence.current === request) applyPathState(next);
    } catch (reason) {
      if (loadSequence.current === request && !isCanceledRequest(reason)) {
        setError(reason?.message || 'Không thể tải lộ trình học tập.');
      }
    } finally {
      if (loadSequence.current === request) setLoading(false);
    }
  }, [applyPathState]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => {
      loadSequence.current += 1;
      selectSequence.current += 1;
      controller.abort();
      selectControllerRef.current?.abort();
    };
  }, [load]);

  const mutate = useCallback(async action => {
    setSaving(true);
    setError('');
    try {
      const next = await action();
      applyPathState(next);
      return next;
    } catch (reason) {
      if (!isCanceledRequest(reason)) {
        setError(reason?.message || 'Không thể cập nhật lộ trình học tập.');
      }
      throw reason;
    } finally {
      setSaving(false);
    }
  }, [applyPathState]);

  const selectCourse = useCallback(async (courseId, fallbackCourse = null) => {
    const targetKey = normalizeCourseIdKey(courseId);
    if (!targetKey) return dataRef.current;

    selectControllerRef.current?.abort();
    selectControllerRef.current = null;
    const requestId = ++selectSequence.current;

    const currentData = dataRef.current;
    let resolvedFallback = fallbackCourse;
    if (!resolvedFallback && currentData) {
      const pools = [
        currentData.activePath,
        currentData.recommendation?.recommendedPath,
        currentData.recommendation?.courses,
        currentData.recommendation?.nearestCourses,
        currentData.progression?.nextCourses,
      ];
      for (const pool of pools) {
        if (!Array.isArray(pool)) continue;
        const found = pool.find(item => isSameCourseId(item, targetKey));
        if (found) {
          resolvedFallback = found;
          break;
        }
      }
    }

    if (roadmapCacheRef.current.has(targetKey)) {
      const cached = roadmapCacheRef.current.get(targetKey);
      setRoadmapLoading(false);
      setSelectingCourseId(null);
      const nextState = currentData
        ? {
            ...currentData,
            roadmapCourse: resolvedFallback
              ? { ...resolvedFallback, ...cached.roadmapCourse }
              : cached.roadmapCourse,
            roadmap: cached.roadmap,
            roadmapPreview: cached.roadmapPreview,
          }
        : currentData;
      dataRef.current = nextState;
      setData(nextState);
      return nextState;
    }

    const controller = new AbortController();
    selectControllerRef.current = controller;
    setRoadmapLoading(true);
    setSelectingCourseId(courseId);
    setError('');

    try {
      const [meRes, previewRes] = await Promise.allSettled([
        learningPathService.me({ params: { courseId }, signal: controller.signal }),
        fetchCourseRoadmapPreview(courseId, resolvedFallback, { signal: controller.signal }),
      ]);

      if (selectSequence.current !== requestId || controller.signal.aborted) {
        return dataRef.current;
      }

      let resolvedRoadmap = null;
      const mePayload = meRes.status === 'fulfilled' ? meRes.value : null;
      const previewPayload = previewRes.status === 'fulfilled' ? previewRes.value : null;

      const meMatchesTarget = Boolean(
        mePayload?.roadmapCourse && isSameCourseId(mePayload.roadmapCourse, targetKey)
      );
      const meHasStages = Array.isArray(mePayload?.roadmap) && mePayload.roadmap.length > 0;
      const previewHasStages = Array.isArray(previewPayload?.roadmap) && previewPayload.roadmap.length > 0;

      if (meMatchesTarget && (meHasStages || !previewHasStages)) {
        resolvedRoadmap = {
          roadmapCourse: resolvedFallback
            ? { ...resolvedFallback, ...mePayload.roadmapCourse }
            : mePayload.roadmapCourse,
          roadmap: Array.isArray(mePayload.roadmap) ? mePayload.roadmap : [],
          roadmapPreview: Boolean(mePayload.roadmapPreview ?? !mePayload.roadmapCourse?.isEnrolled),
        };
      } else if (previewPayload) {
        resolvedRoadmap = previewPayload;
      } else {
        const failure = (previewRes.status === 'rejected' && previewRes.reason)
          || (meRes.status === 'rejected' && meRes.reason)
          || new Error('Không thể tải xem trước lộ trình khóa học.');
        throw failure;
      }

      roadmapCacheRef.current.set(targetKey, resolvedRoadmap);
      const latestData = dataRef.current;
      const nextState = latestData
        ? {
            ...latestData,
            roadmapCourse: resolvedRoadmap.roadmapCourse,
            roadmap: resolvedRoadmap.roadmap,
            roadmapPreview: resolvedRoadmap.roadmapPreview,
          }
        : latestData;
      dataRef.current = nextState;
      setData(nextState);
      return nextState;
    } catch (reason) {
      if (selectSequence.current === requestId && !isCanceledRequest(reason)) {
        setError(reason?.message || 'Không thể tải xem trước lộ trình khóa học.');
      }
      throw reason;
    } finally {
      if (selectSequence.current === requestId) {
        setRoadmapLoading(false);
        setSelectingCourseId(null);
      }
    }
  }, []);

  // React passes the click event to an onClick handler. Keep retry parameterless
  // so that event can never be mistaken for an AbortSignal by the HTTP client.
  const reload = useCallback(() => load(), [load]);

  return {
    data,
    loading,
    saving,
    roadmapLoading,
    selectingCourseId,
    error,
    reload,
    updatePath: applyPathState,
    apply: courseId => mutate(() => learningPathService.apply(courseId)),
    applyPath: courseIds => mutate(() => learningPathService.applyPath(courseIds)),
    updatePreferences: preferences => mutate(() => learningPathService.updatePreferences(preferences)),
    selectCourse,
    advance: (revision, courseIds) => mutate(() => learningPathService.advance(revision, courseIds)),
  };
}
