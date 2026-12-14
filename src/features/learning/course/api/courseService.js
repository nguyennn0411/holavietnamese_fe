/**
 * Gọi API khóa học (danh sách, chi tiết, trạng thái đăng ký).
 */
import { Course } from '@/features/learning/course/models/Course'
import { Enrollment } from '@/features/learning/course/models/Enrollment'
import { httpClient } from '@/shared/api/httpClient'
import axiosClient from '@/shared/api/axiosClient'
export const courseService = {
  myCourses() { return axiosClient.get('/api/me/courses') },
  async list() { return (await httpClient('/courses')).map(c => new Course(c)) },
  async detail(id) { return new Course(await httpClient(`/courses/${id}`)) },
  async enrollmentStatus(id) {
    const data = await httpClient(`/courses/${id}/enrollment-status`)
    return data ? new Enrollment(data) : null
  },
  async enroll(id) { return new Enrollment(await httpClient(`/courses/${id}/enroll`, { method: 'POST' })) }
}
