/**
 * Gọi API từ vựng vùng miền (Bắc/Trung/Nam): phía học viên và phía quản trị.
 */
import axiosClient from '@/shared/api/axiosClient';
import { managementApiPath } from '@/shared/api/managementApiPath';

function resultOf(response) {
  if (response?.success === false || (response?.code != null && response.code !== 1000)) throw new Error(response.message || 'Không tải được từ ngữ vùng miền.');
  return response?.result ?? response;
}
const paramsOf = filters => Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '' && value != null));
const pathId = id => {
  if (!/^\d+$/.test(String(id)) || Number(id) < 1) throw new Error('ID từ vựng không hợp lệ.');
  return encodeURIComponent(String(id));
};
const managementPath = (suffix = '') => managementApiPath(`/regional-language${suffix}`);
export const regionalVocabularyService = {
  async list(filters = {}, options = {}) { return resultOf(await axiosClient.get('/api/regional-vietnamese', { ...options, params: paramsOf(filters) })); },
  async page(filters = {}, options = {}) { return resultOf(await axiosClient.get('/api/regional-vietnamese/search', { ...options, params: paramsOf(filters) })); },
  async get(id, options = {}) { return resultOf(await axiosClient.get(`/api/regional-vietnamese/${pathId(id)}`, options)); },
};
export const regionalVocabularyManagementService = {
  async list(filters = {}, options = {}) { return resultOf(await axiosClient.get(managementPath(), { ...options, params: paramsOf(filters) })); },
  async get(id, options = {}) { return resultOf(await axiosClient.get(managementPath(`/${pathId(id)}`), options)); },
  async create(payload) { return resultOf(await axiosClient.post(managementPath(), payload)); },
  async update(id, payload) { return resultOf(await axiosClient.put(managementPath(`/${pathId(id)}`), payload)); },
  async submitReview(id) { return resultOf(await axiosClient.post(managementPath(`/${pathId(id)}/submit-review`))); },
  async submitAllDrafts() { return resultOf(await axiosClient.post(managementPath('/review/submit-all'))); },
  async review(id, decision) { return resultOf(await axiosClient.post(managementPath(`/${pathId(id)}/review`), { decision })); },
  async approveAllPending() { return resultOf(await axiosClient.post(managementPath('/review/approve-all'))); },
  async archive(id) { return resultOf(await axiosClient.post(managementPath(`/${pathId(id)}/archive`))); },
  async restore(id) { return resultOf(await axiosClient.post(managementPath(`/${pathId(id)}/restore`))); },
  async revise(id) { return resultOf(await axiosClient.post(managementPath(`/${pathId(id)}/revise`))); },
  async requestEdit(id, reason) { return resultOf(await axiosClient.post(managementPath(`/${pathId(id)}/edit-request`), { reason })); },
  async reviewEditRequest(id, decision, note) { return resultOf(await axiosClient.post(managementPath(`/${pathId(id)}/edit-request/review`), { decision, note })); },
};
