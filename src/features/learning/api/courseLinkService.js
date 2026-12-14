/**
 * Gọi API liên kết khóa học với điểm đến, bài văn hóa, từ vựng.
 */
import axiosClient from '@/shared/api/axiosClient';
import { managementApiPath } from '@/shared/api/managementApiPath';

const resultOf = (response) => {
  if (response?.success === false || (response?.code != null && response.code !== 1000)) {
    throw new Error(response?.message || 'Không thể tải dữ liệu liên kết khóa học.');
  }
  return response?.result ?? response;
};

const linkPath = (suffix) => managementApiPath(`/learning-content-links${suffix}`);

export const courseLinkService = {
  async getDestinationCourses(destinationId, options = {}) {
    return resultOf(await axiosClient.get(linkPath(`/destinations/${destinationId}/courses`), options));
  },
  async saveDestinationCourses(destinationId, courseIds = []) {
    return resultOf(await axiosClient.put(linkPath(`/destinations/${destinationId}/courses`), { courseIds }));
  },

  async getCultureCourses(cultureId, options = {}) {
    return resultOf(
      await axiosClient.get(linkPath(`/culture/${encodeURIComponent(String(cultureId))}/courses`), options),
    );
  },
  async saveCultureCourses(cultureId, courseIds = []) {
    return resultOf(
      await axiosClient.put(linkPath(`/culture/${encodeURIComponent(String(cultureId))}/courses`), { courseIds }),
    );
  },

  async getVocabularyCourses(vocabularyId, options = {}) {
    return resultOf(await axiosClient.get(linkPath(`/vocabulary/${vocabularyId}/courses`), options));
  },
  async saveVocabularyCourses(vocabularyId, courseIds = []) {
    return resultOf(await axiosClient.put(linkPath(`/vocabulary/${vocabularyId}/courses`), { courseIds }));
  },

  async getCourseContentLinks(courseId, options = {}) {
    return resultOf(await axiosClient.get(linkPath(`/courses/${courseId}`), options));
  },
  async saveCourseContentLinks(courseId, { vocabularyIds = [], destinationIds = [], cultureArticleIds = [] }) {
    return resultOf(
      await axiosClient.put(linkPath(`/courses/${courseId}`), {
        vocabularyIds,
        destinationIds,
        cultureArticleIds,
      }),
    );
  },
};
