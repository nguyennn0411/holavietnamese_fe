/**
 * Gọi API học tập chung (nội dung liên quan của bài học).
 */
import { Lesson } from '@/features/learning/lesson/models/Lesson'
import { LearningProgress } from '@/features/learning/progress/models/LearningProgress'
import { httpClient } from '@/shared/api/httpClient'
import axiosClient from '@/shared/api/axiosClient'
export const learningService = {
  async progress(id) { return new LearningProgress(await axiosClient.get(`/api/me/courses/${id}/progress`)) },
  async lessons(id) { return (await axiosClient.get(`/api/courses/${id}/lessons`)).map(l => new Lesson(l)) },
  async lesson(id) { return new Lesson(await httpClient(`/lessons/${id}`)) },
  async start(id) { return new Lesson(await httpClient(`/lessons/${id}/start`, { method: 'POST' })) },
  async complete(id) { return new Lesson(await httpClient(`/lessons/${id}/complete`, { method: 'POST' })) },
  async relatedContent(id) {
    const response = await axiosClient.get(`/api/learning-context/lessons/${id}`)
    return response?.result ?? response
  }
}
