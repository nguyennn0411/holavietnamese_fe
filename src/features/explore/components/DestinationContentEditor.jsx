import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { Notice } from '@/shared/components/common/Ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { destinationExploreService } from '@/features/explore/api/destinationExploreService';
import { exploreCultures, openableExploreScenarios } from '@/features/explore/models/DestinationExplore';
import { cultureService } from '@/features/culture/api/cultureService';
import { contentService } from '@/features/learning/api/contentService';

export function DestinationContentEditor({ destinationId, editable = false, embedded = false, onChange }) {
  const resource = useAsyncResource(useCallback(async signal => {
    const content = await destinationExploreService.management(destinationId, { signal });
    const cultureItems = await cultureService.getArticlesByIds(content.cultureIds || [], { signal });
    const byId = new Map(cultureItems.map(item => [item.id, item]));
    const lessonItems = await Promise.all((content.lessonIds || []).map(async id => {
      try { return await contentService.get('lessons', id, signal); }
      catch { return { id, title: `${bilingualLabel('Bài học', 'Lesson')} #${id}`, unavailable: true }; }
    }));
    return {
      ...content,
      cultures: (content.cultureIds || []).map(id => byId.get(id) || { id, title: `${id} — ${bilingualLabel('không còn trong thư viện', 'no longer in library')}` }),
      lessons: lessonItems,
    };
  }, [destinationId]));
  return <section className={`${embedded ? '' : 'admin-card '}destination-content-editor${embedded ? ' destination-content-editor--embedded' : ''}`}><h2><BilingualText vi="Nội dung Khám phá và liên kết" en="Explore Content and Links" /></h2>
    <ResourceState resource={resource}>{data => <Editor key={destinationId} destinationId={destinationId} initial={data} editable={editable} embedded={embedded} onChange={onChange} />}</ResourceState>
  </section>;
}
function Editor({ destinationId, initial, editable, embedded, onChange }) {
  useTextLanguage();
  const [words, setWords] = useState(initial.vocabulary);
  const [cultures, setCultures] = useState(initial.cultures || []);
  const [scenarios, setScenarios] = useState(initial.scenarios);
  const [lessons, setLessons] = useState(initial.lessons || []);
  const lessonIds = useMemo(() => lessons.map(item => Number(item.id)).filter(id => Number.isInteger(id) && id > 0), [lessons]);
  const [pending, setPending] = useState(false), [error, setError] = useState(null), [message, setMessage] = useState('');
  useEffect(() => {
    onChange?.({ vocabularyIds: words.map(word => word.id), cultureIds: cultures.map(culture => culture.id), scenarioIds: scenarios.map(scenario => scenario.id), lessonIds });
  }, [words, cultures, scenarios, lessonIds, onChange]);
  async function save(event) {
    event.preventDefault(); if (pending) return;
    setPending(true); setError(null); setMessage('');
    try {
      const result = await destinationExploreService.save(destinationId, { vocabularyIds: words.map(w => w.id), cultureIds: cultures.map(c => c.id), scenarioIds: scenarios.map(s => s.id), lessonIds });
      setWords(result.vocabulary); setScenarios(result.scenarios); setMessage(bilingualLabel('Đã lưu nội dung Khám phá.', 'Explore content saved.'));
    } catch (failure) { setError(failure); }
    finally { setPending(false); }
  }
  const fields = <fieldset className="destination-content-editor-fields" disabled={pending}>
    <Selector kind="vocabulary" selected={words} onChange={setWords} editable={editable} />
    <Selector kind="culture" selected={cultures} onChange={setCultures} editable={editable} />
    <Selector kind="scenario" selected={scenarios} onChange={setScenarios} editable={editable} />
    <LessonSelector selected={lessons} onChange={setLessons} editable={editable} />
    <p className="muted destination-content-editor__hint"><BilingualText vi="Biến thể ngôn ngữ đã xuất bản được hiển thị theo vùng của điểm đến và các từ chuẩn đã liên kết." en="Published regional variations are displayed based on the destination region and linked standard words." /></p>
    {editable && !embedded && <button type="submit">{pending ? <BilingualText vi="Đang lưu…" en="Saving…" /> : <BilingualText vi="Lưu nội dung liên kết" en="Save linked content" />}</button>}
  </fieldset>;
  if (embedded) return fields;
  return <form onSubmit={save}>{fields}{error && <Notice kind="error"><BilingualText>{error.message}</BilingualText></Notice>}{message && <Notice kind="success"><BilingualText>{message}</BilingualText></Notice>}</form>;
}

function LessonSelector({ selected, onChange, editable }) {
  useTextLanguage();
  const [search, setSearch] = useState(''), [query, setQuery] = useState('');
  const resource = useAsyncResource(useCallback(async signal => {
    if (!editable) return [];
    return contentService.list('lessons', { q: query, page: 0, size: 30 }, signal);
  }, [editable, query]));
  const titleOf = item => item.titleVi || item.title || `${bilingualLabel('Bài học', 'Lesson')} #${item.id}`;
  const metaOf = item => [item.code, item.courseTitle, item.status || item.publicationStatus].filter(Boolean).join(' · ');
  return <section className="destination-content-selector destination-content-selector--lessons">
    <div className="destination-content-selector__heading">
      <div><h3><BilingualText vi="Bài học liên kết" en="Linked lessons" /></h3><small><BilingualText vi="Chọn bài học phù hợp với địa điểm thay vì nhập ID thủ công." en="Choose lessons relevant to this destination instead of entering IDs manually." /></small></div>
      <span className="destination-content-selector__count">{selected.length}</span>
    </div>
    {editable && <>
      <div className="actions destination-content-selector__search"><input aria-label={bilingualLabel('Tìm bài học', 'Search lessons')} value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setQuery(search.trim()); } }} placeholder={bilingualLabel('Tìm theo tên hoặc mã bài học...', 'Search by lesson name or code...')} /><button type="button" className="secondary" onClick={() => setQuery(search.trim())}><BilingualText vi="Tìm" en="Search" /></button></div>
      <ResourceState resource={resource}>{data => {
        const items = (Array.isArray(data) ? data : data?.content || []).filter(item => !selected.some(value => Number(value.id) === Number(item.id)));
        return items.length ? <ul className="destination-content-selector__results">{items.map(item => <li key={item.id}>
          <span><strong>{titleOf(item)}</strong>{metaOf(item) && <small>{metaOf(item)}</small>}</span>
          <button type="button" className="secondary" onClick={() => onChange([...selected, item])}><BilingualText vi="Thêm" en="Add" /></button>
        </li>)}</ul> : <p className="muted destination-content-selector__empty"><BilingualText vi="Không tìm thấy bài học phù hợp." en="No matching lessons found." /></p>;
      }}</ResourceState>
    </>}
    <div className="destination-content-selector__linked">
      <div className="destination-content-selector__linked-title"><BilingualText vi="Đã liên kết" en="Linked" /><span>{selected.length}</span></div>
      <ul className="destination-content-selector__selected">{selected.map(item => <li key={item.id}>
        <span><strong>{titleOf(item)}</strong>{metaOf(item) && <small>{metaOf(item)}</small>}</span>
        {editable && <button type="button" className="secondary" aria-label={bilingualLabel(`Bỏ liên kết ${titleOf(item)}`, `Unlink ${titleOf(item)}`)} onClick={() => onChange(selected.filter(value => value.id !== item.id))}>×</button>}
      </li>)}</ul>
      {!selected.length && <p className="muted destination-content-selector__selection-empty"><BilingualText vi="Chưa có bài học được chọn." en="No lessons selected." /></p>}
    </div>
  </section>;
}
function Selector({ kind, selected, onChange, editable }) {
  useTextLanguage();
  const [search, setSearch] = useState(''), [query, setQuery] = useState('');
  const title = { vocabulary: 'Từ vựng hữu ích', culture: 'Bài văn hóa', scenario: 'Kịch bản thực hành' }[kind];
  const resource = useAsyncResource(useCallback(async signal => {
    if (!editable) return [];
    if (kind === 'vocabulary') return destinationExploreService.vocabulary(query, { signal });
    const items = kind === 'culture' ? await exploreCultures({ signal }) : openableExploreScenarios(await destinationExploreService.scenarios({ signal }));
    return items.filter(item => `${item.title} ${item.destinationName || ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  }, [editable, kind, query]));
  const label = item => item.word || item.title;
  return <section className={`destination-content-selector destination-content-selector--${kind}`}><div className="destination-content-selector__heading"><h3><BilingualText>{title}</BilingualText></h3><span className="destination-content-selector__count">{selected.length}</span></div>
    {editable && <>
    <div className="actions destination-content-selector__search"><input aria-label={bilingualLabel(`Tìm ${title}`)} value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setQuery(search.trim()); } }} /><button type="button" className="secondary" onClick={() => setQuery(search.trim())}><BilingualText vi="Tìm kiếm" en="Search" /></button></div>
    <ResourceState resource={resource}>{data => { const items = Array.isArray(data) ? data : data.content || []; const available = items.filter(item => !selected.some(s => s.id === item.id));
      return available.length ? <ul className="destination-content-selector__results">{available.map(item => <li key={item.id}><span>{label(item)}{item.status && item.status !== 'PUBLISHED' && item.status !== 'ACTIVE' && ` · ${item.status}`}</span><button type="button" className="secondary" onClick={() => onChange([...selected,item])}><BilingualText vi="Liên kết" en="Link" /></button></li>)}</ul> : <p className="muted destination-content-selector__empty"><BilingualText vi="Không có nội dung khả dụng để liên kết." en="No available content to link." /></p>;
    }}</ResourceState></>}
    <div className="destination-content-selector__linked">
      <div className="destination-content-selector__linked-title"><BilingualText vi="Đã liên kết" en="Linked" /><span>{selected.length}</span></div>
      <ul className="destination-content-selector__selected">{selected.map(item => <li key={item.id}><span>{label(item)}</span>{editable && <button type="button" className="secondary" aria-label={bilingualLabel(`Bỏ liên kết ${label(item)}`)} onClick={() => onChange(selected.filter(s => s.id !== item.id))}>×</button>}</li>)}</ul>
      {!selected.length && <p className="muted destination-content-selector__selection-empty"><BilingualText vi="Chưa có nội dung được liên kết." en="No linked content yet." /></p>}
    </div>
  </section>;
}
