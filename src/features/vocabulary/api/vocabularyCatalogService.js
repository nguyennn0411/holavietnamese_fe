/**
 * Gọi API kho từ vựng (từ điển) cho học viên: tìm kiếm, danh sách, chi tiết.
 */
import axiosClient from '@/shared/api/axiosClient';

const resultOf = (response) => response?.result ?? response;
const paramsOf = filters => Object.fromEntries(['keyword', 'level', 'topic', 'partOfSpeech', 'page', 'size', 'exact']
  .filter(key => filters[key] !== '' && filters[key] != null).map(key => [key, filters[key]]));

export const vocabularyCatalogService = {
  async search(filters = {}, options = {}) {
    return resultOf(await axiosClient.get('/api/vocabulary/search', { ...options, params: paramsOf(filters) }));
  },
  async links(id, options = {}) { return resultOf(await axiosClient.get(`/api/vocabulary/${id}/links`, options)); },
  async list(filters = {}, options = {}) {
    return resultOf(
      await axiosClient.get('/api/vocabulary', {
        ...options,
        params: paramsOf(filters),
      })
    );
  },

  async get(id, options = {}) {
    return resultOf(
      await axiosClient.get(`/api/vocabulary/${id}`, {
        ...options,
      })
    );
  },
};
