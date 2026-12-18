/**
 * Nhãn "Bắt buộc" / "Tự chọn" của khóa học trong cấp độ.
 */
import { BilingualText } from './BilingualText';

/** Khóa bắt buộc của cấp độ: học viên áp dụng lộ trình cấp này luôn phải có khóa đó. */
export const isRequiredCourse = (course) => Boolean(course?.isRequired);

export function CourseTypeBadge({ course, required = isRequiredCourse(course), showElective = true, className = '' }) {
  if (!required && !showElective) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold leading-4 ${required
        ? 'bg-orange-100 text-orange-700'
        : 'bg-slate-100 text-slate-600'} ${className}`}
    >
      {required
        ? <BilingualText vi="Bắt buộc" en="Required" />
        : <BilingualText vi="Tự chọn" en="Elective" />}
    </span>
  );
}

export default CourseTypeBadge;
