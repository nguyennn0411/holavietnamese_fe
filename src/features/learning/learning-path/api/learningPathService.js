/**
 * Gọi API lộ trình học: xem lộ trình, gợi ý, áp dụng khóa học, bài kiểm tra cuối cấp, lên cấp.
 */
import axiosClient from '@/shared/api/axiosClient';

const resultOf = response => response?.result ?? response;

export const learningPathService = {
  async me(options = {}) {
    return resultOf(await axiosClient.get('/api/learning-path/me', options));
  },
  async recommendation(options = {}) {
    return resultOf(await axiosClient.get('/api/learning-path/recommendation', options));
  },
  async nextRecommendation(options = {}) {
    return resultOf(await axiosClient.get('/api/learning-path/next-recommendation', options));
  },
  async apply(courseId) {
    return resultOf(await axiosClient.post('/api/learning-path/apply', { courseId }));
  },
  async applyPath(courseIds) {
    return resultOf(await axiosClient.post('/api/learning-path/apply', { courseIds }));
  },
  async updatePreferences(preferences) {
    return resultOf(await axiosClient.patch('/api/learning-path/preferences', preferences));
  },
  async startAssessment(revision) {
    return resultOf(await axiosClient.post('/api/learning-path/assessment/start', { revision }));
  },
  async submitAssessment(submission) {
    return resultOf(await axiosClient.post('/api/learning-path/assessment/submit', submission));
  },
  async forfeitAssessment() {
    return resultOf(await axiosClient.post('/api/learning-path/assessment/forfeit'));
  },
  async advance(revision, courseIds) {
    const payload = Array.isArray(courseIds) && courseIds.length > 0
      ? { revision, courseIds }
      : { revision };
    return resultOf(await axiosClient.post('/api/learning-path/next', payload));
  },
};
