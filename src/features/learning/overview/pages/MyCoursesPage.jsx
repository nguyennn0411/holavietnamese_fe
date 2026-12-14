/**
 * Trang "Khóa học của tôi" (mở tab khóa học của trang Góc học tập).
 */
import { MyLearningPage } from '@/features/learning/overview/pages/MyLearningPage';

export function MyCoursesPage() {
  return <MyLearningPage initialTab="courses" />;
}
