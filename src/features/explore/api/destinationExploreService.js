/**
 * Gọi API nội dung liên kết của điểm đến (từ vựng, văn hóa, kịch bản, khóa học, bài học).
 */
import axiosClient from '@/shared/api/axiosClient';
import { managementApiPath } from '@/shared/api/managementApiPath';

const resultOf = response => {
  if (response?.success === false || (response?.code != null && response.code !== 1000)) throw new Error(response.message || 'Không tải được nội dung điểm đến.');
  return response?.result ?? response;
};
const path = id => managementApiPath(`/destinations/${encodeURIComponent(String(id))}/explore-content`);
export const destinationExploreService = {
  // Lấy nội dung liên kết.
  async get(id, options = {}) {
    const { page = 0, size, ...requestOptions } = options;
    const params = { ...(requestOptions.params || {}), page };
    if (size != null) params.size = size;
    return resultOf(await axiosClient.get(`/api/destinations/${encodeURIComponent(String(id))}/content`, { ...requestOptions, params }));
  },
  async management(id, options = {}) { return resultOf(await axiosClient.get(path(id), options)); },
  // Lưu nội dung liên kết.
  async save(id, { vocabularyIds, cultureIds, scenarioIds, courseIds, lessonIds }) {
    const payload = { vocabularyIds, cultureIds, scenarioIds };
    if (courseIds !== undefined) payload.courseIds = courseIds;
    if (lessonIds !== undefined) payload.lessonIds = lessonIds;
    return resultOf(await axiosClient.put(path(id), payload));
  },
  async vocabulary(keyword, options = {}) { return resultOf(await axiosClient.get('/api/vocabulary', { ...options, params: keyword ? { keyword } : {} })); },
  // Tìm từ vựng có thể gắn (lọc theo vùng miền).
  async vocabularyCandidates({ keyword = '', region = '', regionalOnly = false } = {}, options = {}) {
    const params = { regionalOnly: Boolean(regionalOnly) };
    if (keyword && keyword.trim()) params.keyword = keyword.trim();
    if (region) params.region = region;
    return resultOf(await axiosClient.get(managementApiPath('/destinations/vocabulary-candidates'), { ...options, params }));
  },
  // Lấy biến thể vùng miền của các từ.
  async vocabularyVariants(vocabularyIds = [], region = '', options = {}) {
    const cleanIds = [...new Set((vocabularyIds || []).map(Number).filter(id => Number.isInteger(id) && id > 0))];
    if (!region || cleanIds.length === 0) return [];
    return resultOf(await axiosClient.get(managementApiPath('/destinations/vocabulary-variants'), {
      ...options,
      params: { region, vocabularyIds: cleanIds.join(',') },
    }));
  },
  async scenarios(options = {}) { return resultOf(await axiosClient.get('/api/ai/scenarios', options)); },
};
