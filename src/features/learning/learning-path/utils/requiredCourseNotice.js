/**
 * Popup giải thích vì sao không bỏ được khóa bắt buộc khỏi lộ trình.
 */
import { toast } from 'sonner';
import { bilingualLabel } from '@/shared/components/common/BilingualText';

// Bấm liên tục chỉ cập nhật một popup, không xếp chồng.
const NOTICE = { id: 'path-course-locked', duration: 3000 };

export function notifyPathCourseLocked(message) {
  toast.info(message, NOTICE);
}

export function notifyRequiredCourse(course) {
  const titleVi = course?.titleVi || course?.title || 'Khóa học này';
  const titleEn = course?.titleEn || course?.title || course?.titleVi || 'This course';
  notifyPathCourseLocked(bilingualLabel(
    `“${titleVi}” là khóa học bắt buộc của cấp độ này nên không thể bỏ khỏi lộ trình.`,
    `“${titleEn}” is a required course of this level, so it cannot be removed from your path.`,
  ));
}

export function notifyRequiredCoursesKept() {
  notifyPathCourseLocked(bilingualLabel(
    'Các khóa học bắt buộc của cấp độ này luôn được giữ trong lộ trình.',
    'Required courses of this level always stay in your path.',
  ));
}
