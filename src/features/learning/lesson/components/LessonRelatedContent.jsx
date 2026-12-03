import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { learningService } from '@/features/learning/api/learningService';

export function LessonRelatedContent({ lessonId }) {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  useEffect(() => {
    let active = true;
    setState({ loading: true, data: null, error: '' });
    learningService.relatedContent(lessonId)
      .then(data => active && setState({ loading: false, data, error: '' }))
      .catch(error => active && setState({ loading: false, data: null, error: error.message }));
    return () => { active = false; };
  }, [lessonId]);
  if (state.loading) return <section className="card"><p><BilingualText vi="Đang tải học liệu liên quan…" en="Loading related learning content…" /></p></section>;
  if (state.error) return <section className="card"><p className="text-red-700"><BilingualText vi="Không tải được học liệu liên quan." en="Related learning content could not be loaded." /></p></section>;
  const { vocabulary = [], destinations = [], culture = [] } = state.data || {};
  if (!vocabulary.length && !destinations.length && !culture.length) return null;
  return <section className="card space-y-5" aria-labelledby="lesson-related-content-title">
    <header><h2 id="lesson-related-content-title" className="text-xl font-bold"><BilingualText vi="Học tiếng Việt qua văn hóa" en="Learn Vietnamese through culture" /></h2></header>
    {!!vocabulary.length && <div><h3 className="font-bold mb-2"><BilingualText vi="Từ vựng trong bài học" en="Lesson vocabulary" /></h3><div className="grid gap-3 sm:grid-cols-2">
      {vocabulary.map(item => <Link key={item.id} to={`/vocabulary/${item.id}`} className="rounded-xl border border-stone-200 p-3 hover:border-orange-300"><strong>{item.word}</strong>{item.pronunciation && <span className="ml-2 text-slate-500">{item.pronunciation}</span>}<p className="text-sm text-slate-600">{item.meaning || '—'}</p><small>{[item.cefrLevel, item.topic].filter(Boolean).join(' · ')}</small></Link>)}
    </div></div>}
    {!!destinations.length && <div><h3 className="font-bold mb-2"><BilingualText vi="Khám phá địa điểm liên quan" en="Related destinations" /></h3><div className="grid gap-3 sm:grid-cols-2">
      {destinations.map(item => <Link key={item.id} to={`/explore/${item.slug}`} className="rounded-xl border border-stone-200 p-3 hover:border-orange-300"><strong>{item.nameVi || item.nameEn}</strong><p className="text-sm text-slate-600">{item.shortDescriptionVi || item.shortDescriptionEn}</p><small>{[item.recommendedLevel, item.topic].filter(Boolean).join(' · ')}</small></Link>)}
    </div></div>}
    {!!culture.length && <div><h3 className="font-bold mb-2"><BilingualText vi="Tìm hiểu văn hóa liên quan" en="Related culture" /></h3><div className="grid gap-3 sm:grid-cols-2">
      {culture.map(item => <Link key={item.id} to={`/culture/${item.id}`} className="rounded-xl border border-stone-200 p-3 hover:border-orange-300"><strong>{item.titleVi || item.title}</strong><p className="text-sm text-slate-600">{item.summaryVi || item.summary}</p><small>{[item.recommendedLevel, item.topic].filter(Boolean).join(' · ')}</small></Link>)}
    </div></div>}
  </section>;
}
