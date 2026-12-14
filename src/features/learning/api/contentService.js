/**
 * Gọi API nội dung bài học: liên kết nội dung, tải media (ảnh/audio/video) lên Cloudinary.
 */
import { httpClient } from '@/shared/api/httpClient';
import axiosClient from '@/shared/api/axiosClient';
import { managementApiPath, managementResourcePath } from '@/shared/api/managementApiPath';

// Reuse the project's existing JWT client and legacy session client as appropriate.
const request = (path, method = 'GET', body, signal) => localStorage.getItem('token')
  ? axiosClient.request({ url: `/api${path}`, method, data: body, signal })
  : httpClient(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }), ...(signal ? { signal } : {}) });

// Tải file lên Cloudinary bằng chữ ký do BE cấp.
async function uploadSignedMedia(file, endpoint, expectedType) {
  const signed = await axiosClient.post(endpoint);
  const signature = signed?.result ?? signed;
  if (!signature?.uploadUrl || !signature?.apiKey || !signature?.timestamp || !signature?.signature || !signature?.folder || !signature?.publicId) {
    throw new Error('Không nhận được thông tin tải tệp từ máy chủ.');
  }
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', signature.apiKey);
  form.append('timestamp', String(signature.timestamp));
  form.append('signature', signature.signature);
  form.append('folder', signature.folder);
  form.append('public_id', signature.publicId);
  const response = await fetch(signature.uploadUrl, { method: 'POST', body: form });
  const uploaded = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(uploaded?.error?.message || 'Tải tệp lên Cloudinary thất bại.');
  if (uploaded.resource_type !== expectedType || !uploaded.secure_url ||
      !uploaded.public_id?.startsWith(`${signature.folder}/`)) {
    throw new Error('Cloudinary không trả về tệp hợp lệ.');
  }
  return uploaded.secure_url;
}

// Dịch vụ nội dung.
export const contentService = {
  async lessonLearningLinks(lessonId, signal) {
    const response = await axiosClient.get(managementApiPath(`/learning-content-links/lessons/${lessonId}`), { signal });
    return response?.result ?? response;
  },
  async saveLessonLearningLinks(lessonId, body) {
    const response = await axiosClient.put(managementApiPath(`/learning-content-links/lessons/${lessonId}`), body);
    return response?.result ?? response;
  },
  async courseContentLinks(courseId, signal) {
    const response = await axiosClient.get(managementApiPath(`/learning-content-links/courses/${courseId}`), { signal });
    return response?.result ?? response;
  },
  async saveCourseContentLinks(courseId, body) {
    const response = await axiosClient.put(managementApiPath(`/learning-content-links/courses/${courseId}`), body);
    return response?.result ?? response;
  },
  async relatedDestinations(filters = {}, signal) {
    const response = await axiosClient.get(managementApiPath('/destinations'), { params: { page: 0, size: 100, ...filters }, signal });
    return response?.result ?? response;
  },
  async relatedCultureArticles(filters = {}, signal) {
    const response = await axiosClient.get(managementApiPath('/culture/articles'), { params: filters, signal });
    return response?.result ?? response;
  },
  async courseWorkbookTemplate() { return axiosClient.get(managementApiPath('/courses/workbook/template'), { responseType: 'blob' }); },
  async courseWorkbookValidate(file) { const form = new FormData(); form.append('file', file); return axiosClient.post(managementApiPath('/courses/workbook/validate'), form); },
  async courseWorkbookImport(file) { const form = new FormData(); form.append('file', file); return axiosClient.post(managementApiPath('/courses/workbook/import'), form); },
  uploadCourseCover(file) { return uploadSignedMedia(file, '/api/media/courses/cover/signature', 'image'); },
  uploadLessonMedia(file, type) {
    if (!['image', 'video', 'audio'].includes(type)) throw new Error('Loại tệp bài học không hợp lệ.');
    return uploadSignedMedia(file, type === 'audio' ? '/api/media/audio/signature?prefix=lesson' : `/api/media/lessons/signature?type=${type}`, type === 'audio' ? 'video' : type);
  },
  uploadQuestionMedia(file, type) {
    if (!['image', 'audio'].includes(type)) throw new Error('Loại tệp câu hỏi không hợp lệ.');
    return uploadSignedMedia(file, `/api/media/questions/signature?type=${type}`, type === 'audio' ? 'video' : 'image');
  },
  list(kind, filters = {}, signal) { const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '' && value != null)); return request(`${managementResourcePath(`/${kind}`)}?${query}`, 'GET', undefined, signal); },
  get(kind, id, signal) { return request(managementResourcePath(`/${kind}/${id}`), 'GET', undefined, signal); },
  create(kind, body) { return request(managementResourcePath(`/${kind}`), 'POST', body); },
  update(kind, id, body) { return request(managementResourcePath(`/${kind}/${id}`), 'PUT', body); },
  status(kind, id, status) { return request(managementResourcePath(`/${kind}/${id}/status`), 'PATCH', { status }); },
  submitCourse(id) { return request(managementResourcePath(`/courses/${id}/submit`), 'POST'); },
  requestCourseEdit(id, reason) { return request(managementResourcePath(`/courses/${id}/edit-request`), 'POST', { reason }); },
  reviewCourseEditRequest(id, decision, note) { return request(managementResourcePath(`/courses/${id}/edit-request/review`), 'POST', { decision, note }); },
  courseReadiness(id, signal) { return request(managementResourcePath(`/courses/${id}/readiness`), 'GET', undefined, signal); },
  setFinalAssessment(id, quizId) { return request(managementResourcePath(`/courses/${id}/final-assessment`), 'PATCH', { quizId }); },
  reviewCourse(id, decision, note) { return request(managementResourcePath(`/courses/${id}/review`), 'POST', { decision, note }); },
  deleteCourse(id) { return request(managementResourcePath(`/courses/${id}`), 'DELETE'); },
  deleteQuiz(id) { return request(managementResourcePath(`/quizzes/${id}`), 'DELETE'); },
  addModule(courseId, body) { return request(managementResourcePath(`/courses/${courseId}/modules`), 'POST', body); },
  updateModule(id, body) { return request(managementResourcePath(`/modules/${id}`), 'PUT', body); },
  addLesson(moduleId, body) { return request(managementResourcePath(`/modules/${moduleId}/lessons`), 'POST', body); },
  addActivity(lessonId, body) { return request(managementResourcePath(`/lessons/${lessonId}/activities`), 'POST', body); },
  updateActivity(id, body) { return request(managementResourcePath(`/activities/${id}`), 'PUT', body); },
  reorder(path, ids) { return request(managementResourcePath(`/${path}/reorder`), 'PUT', { ids }); },
  addQuestion(quizId, questionId, points) { return request(managementResourcePath(`/quizzes/${quizId}/questions`), 'POST', { questionId, points }); },
  removeQuestion(quizId, questionId) { return request(managementResourcePath(`/quizzes/${quizId}/questions/${questionId}`), 'DELETE'); },
  preview(kind, id, signal) { return request(managementResourcePath(`/${kind}/${id}/preview`), 'GET', undefined, signal); },
  lesson(id, signal) { return request(`/lessons/${id}`, 'GET', undefined, signal); },
  completeActivity(id, answer) { return request(`/activities/${id}/complete`, 'POST', answer === undefined ? {} : { answer }); },
  quiz(id, signal) { return request(`/quizzes/${id}`, 'GET', undefined, signal); },
  startQuiz(id, restart = false) { return request(restart ? `/quizzes/${id}/restart` : `/quizzes/${id}/start`, 'POST'); },
  restartQuiz(id) { return request(`/quizzes/${id}/restart`, 'POST'); },
  restartAttempt(attemptId) { return request(`/quiz-attempts/${attemptId}/restart`, 'POST'); },
  forfeitAttempt(attemptId) { return request(`/quiz-attempts/${attemptId}/forfeit`, 'POST'); },
  forfeitActiveAttempts() { return request('/quiz-attempts/forfeit-active', 'POST'); },
  attempt(id, signal) { return request(`/quiz-attempts/${id}`, 'GET', undefined, signal); },
  answer(attemptId, questionId, answer) { return request(`/quiz-attempts/${attemptId}/answers/${questionId}`, 'PUT', { answer }); },
  submit(id) { return request(`/quiz-attempts/${id}/submit`, 'POST'); },
  result(id, signal) { return request(`/quiz-attempts/${id}/result`, 'GET', undefined, signal); },
};
