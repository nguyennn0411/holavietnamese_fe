/**
 * Danh sách từ vựng liên quan tới một bài văn hóa.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosClient from '@/shared/api/axiosClient';
import { BilingualText } from '@/shared/components/common/BilingualText';

export function CultureRelatedVocabulary({ cultureId }) {
  const [words, setWords] = useState([]), [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true; setFailed(false);
    axiosClient.get(`/api/learning-context/culture/${encodeURIComponent(cultureId)}/vocabulary`)
      .then(response => active && setWords(response?.result ?? response ?? []))
      .catch(() => active && setFailed(true));
    return () => { active = false; };
  }, [cultureId]);
  if (failed) return <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"><BilingualText vi="Chưa tải được từ vựng liên quan." en="Related vocabulary could not be loaded." /></section>;
  if (!words.length) return null;
  return <section className="rounded-3xl border border-[#E8E5DF] bg-white p-6 sm:p-8 shadow-xs space-y-4">
    <div><p className="text-xs font-extrabold tracking-wider text-orange-600"><BilingualText vi="HỌC TIẾNG VIỆT QUA VĂN HÓA" en="LEARN VIETNAMESE THROUGH CULTURE" /></p><h2 className="mt-1 text-xl font-black text-[#253044]"><BilingualText vi="Từ vựng trong nội dung này" en="Vocabulary in this content" /></h2></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {words.map(word => <Link key={word.id} to={`/vocabulary/${word.id}`} className="rounded-2xl border border-stone-200 p-4 hover:border-orange-300 hover:bg-orange-50/40">
        <div className="flex items-start justify-between gap-3"><strong className="text-lg text-[#253044]">{word.word}</strong><small className="rounded-full bg-orange-50 px-2 py-1 font-bold text-orange-700">{word.cefrLevel || '—'}</small></div>
        {word.pronunciation && <p className="text-xs text-slate-500">{word.pronunciation}</p>}<p className="mt-2 text-sm text-slate-700">{word.meaning}</p><small className="mt-2 block font-bold text-emerald-700">{word.topic}</small>
      </Link>)}
    </div>
  </section>;
}
