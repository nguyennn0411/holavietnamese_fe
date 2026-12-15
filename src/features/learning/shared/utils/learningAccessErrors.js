import { bilingualLabel } from '@/shared/components/common/BilingualText';

export const LEARNING_ACCESS_CODES = new Set([
  'ENROLLMENT_REQUIRED',
  'PATH_COURSE_LOCKED',
  'LESSON_LOCKED',
  'FINAL_ASSESSMENT_LOCKED',
  'PATH_ASSESSMENT_LOCKED',
  'PATH_ASSESSMENT_REQUIRED',
]);

export const isLearningAccessError = (error) =>
  error?.status === 403 && LEARNING_ACCESS_CODES.has(String(error?.code));

export function learningAccessMessage(code) {
  switch (code) {
    case 'ENROLLMENT_REQUIRED':
      return bilingualLabel(
        'Bạn chưa đăng ký khóa học này. Hãy áp dụng lộ trình hoặc đăng ký khóa học để bắt đầu học.',
        'You have not enrolled in this course yet. Apply the learning path or enroll in the course to start learning.'
      );
    case 'PATH_COURSE_LOCKED':
      return bilingualLabel('Hãy hoàn thành khóa học trước trong lộ trình để tiếp tục.',
        'Complete the previous course in your learning path to continue.');
    case 'FINAL_ASSESSMENT_LOCKED':
    case 'PATH_ASSESSMENT_LOCKED':
    case 'PATH_ASSESSMENT_REQUIRED':
      return bilingualLabel('Hãy hoàn thành các bài học và bài kiểm tra cần thiết trước.',
        'Complete the required lessons and assessments first.');
    default:
      return bilingualLabel('Hãy hoàn thành các bài học trước để mở khóa bài này.',
        'Complete the preceding lessons to unlock this lesson.');
  }
}
