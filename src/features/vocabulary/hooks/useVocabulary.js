/**
 * Các hook tải dữ liệu sổ tay: danh sách, phân trang, chi tiết, lựa chọn khóa/bài học.
 */
import { useCallback, useEffect, useState } from 'react'
import { vocabularyService } from '@/features/vocabulary/api/vocabularyService'
import { courseService } from '@/features/learning/course/api/courseService'
import { learningService } from '@/features/learning/api/learningService'
import { useAsyncResource } from '@/shared/hooks/useAsyncResource'
export function useVocabulary({ search, courseId, lessonId }) {
  const [debounced, setDebounced] = useState(search)
  useEffect(() => { const timer = setTimeout(() => setDebounced(search), 250); return () => clearTimeout(timer) }, [search])
  return useAsyncResource(useCallback(signal => vocabularyService.list({ search: debounced, courseId, lessonId }, { signal }), [debounced, courseId, lessonId]))
}
export function useVocabularyPage({ search, courseId, lessonId, page, size = 20, debounceMs = 250 }) {
  const [debounced, setDebounced] = useState(search)
  useEffect(() => {
    if (debounceMs <= 0) {
      setDebounced(search)
      return undefined
    }
    const timer = setTimeout(() => setDebounced(search), debounceMs)
    return () => clearTimeout(timer)
  }, [search, debounceMs])
  return useAsyncResource(useCallback(
    signal => vocabularyService.page({ search: debounced, courseId, lessonId, page, size }, { signal }),
    [debounced, courseId, lessonId, page, size]
  ))
}
export function useVocabularyEntry(id) {
  return useAsyncResource(useCallback(signal => vocabularyService.get(id, { signal }), [id]))
}
export function useVocabularyOptions() {
  return useAsyncResource(useCallback(async () => {
    const courses = await courseService.myCourses()
    const all = await Promise.all(courses.map(async course => {
      try { return await learningService.lessons(course.courseId) }
      catch (error) { if (error.status === 404 || error.status === 403) return []; throw error }
    }))
    return { courses, lessons: all.flat() }
  }, []))
}
