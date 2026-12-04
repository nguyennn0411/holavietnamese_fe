import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '@/shared/api/axiosClient';
import { BilingualText } from '@/shared/components/common/BilingualText';

export function RelatedLessons({ type, id }) {
  const [lessons, setLessons] = useState([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setFailed(false);
    axiosClient.get(`/api/learning-context/${type}/${encodeURIComponent(id)}/lessons`)
      .then(response => active && setLessons(response?.result ?? response ?? []))
      .catch(() => active && setFailed(true));
    return () => { active = false; };
  }, [type, id]);
  if (failed) return <section className="card"><p><BilingualText vi="Không tải được khóa học liên quan." en="Related courses could not be loaded." /></p></section>;
  if (!lessons.length) return null;
  return <section className="card bg-white rounded-3xl border border-[#E8E5DF] p-6 sm:p-8 shadow-xs space-y-4">
    <h2 className="text-lg font-black text-[#253044]"><BilingualText vi="Học nội dung này trong khóa học" en="Learn this in a course" /></h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {lessons.map(item => <Link key={item.lessonId} to={`/courses/${item.courseId}/lessons/${item.lessonId}`} className="rounded-2xl border border-stone-200 p-4 hover:border-orange-300 hover:bg-orange-50/40">
        <small className="font-bold text-orange-600">{item.level}</small>
        <h3 className="font-bold text-[#253044]">{item.lessonTitle}</h3>
        <p className="text-sm text-slate-600">{item.courseTitle}</p>
        <span className="mt-2 inline-block text-sm font-bold text-orange-600"><BilingualText vi="Mở bài học →" en="Open lesson →" /></span>
      </Link>)}
    </div>
  </section>;
}
