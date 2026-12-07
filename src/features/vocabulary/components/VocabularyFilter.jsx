import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
export function VocabularyFilter({ courses, lessons, courseId, lessonId, onCourseChange, onLessonChange }) {
  return <><label><BilingualText>{"Khóa học"}</BilingualText><HolaNativeSelect value={courseId} onChange={e => onCourseChange(e.target.value)}><option value="">{bilingualLabel("Tất cả khóa học")}</option>{courses.map(c => <option key={c.courseId} value={c.courseId}>{c.title}</option>)}</HolaNativeSelect></label>
    <label><BilingualText>{"Bài học"}</BilingualText><HolaNativeSelect value={lessonId} onChange={e => onLessonChange(e.target.value)}><option value="">{bilingualLabel("Tất cả bài học")}</option>{lessons.filter(l => !courseId || String(l.courseId) === courseId).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</HolaNativeSelect></label></>
}
