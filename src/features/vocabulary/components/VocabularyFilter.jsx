/**
 * Bộ lọc sổ tay theo khóa học và bài học.
 */
import { useBilingualLabel, BilingualText } from '@/shared/components/common/BilingualText';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';

export function VocabularyFilter({ courses = [], lessons = [], courseId, lessonId, onCourseChange, onLessonChange }) {
  const label = useBilingualLabel();
  const filteredLessons = lessons.filter(l => !courseId || String(l.courseId) === String(courseId));

  return (
    <>
      <label>
        <span><BilingualText vi="Khóa học" en="Course" /></span>
        <HolaNativeSelect
          value={courseId}
          minWidth="0"
          aria-label={label('Khóa học', 'Course')}
          onChange={e => onCourseChange(e.target.value)}
        >
          <option value="">{label('Tất cả khóa học', 'All courses')}</option>
          {courses.map(c => (
            <option key={c.courseId} value={c.courseId}>{c.title}</option>
          ))}
        </HolaNativeSelect>
      </label>

      <label>
        <span><BilingualText vi="Bài học" en="Lesson" /></span>
        <HolaNativeSelect
          value={lessonId}
          minWidth="0"
          aria-label={label('Bài học', 'Lesson')}
          onChange={e => onLessonChange(e.target.value)}
        >
          <option value="">{label('Tất cả bài học', 'All lessons')}</option>
          {filteredLessons.map(l => (
            <option key={l.id} value={l.id}>{l.title}</option>
          ))}
        </HolaNativeSelect>
      </label>
    </>
  );
}
