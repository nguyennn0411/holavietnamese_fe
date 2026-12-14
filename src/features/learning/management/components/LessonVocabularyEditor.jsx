/**
 * Gắn từ vựng và nội dung liên quan cho bài học.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpenText, LibraryBig, MapPinned, Plus, Save, Search, Trash2 } from 'lucide-react';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { Notice } from '@/shared/components/common/Ui';
import { contentService } from '@/features/learning/api/contentService';
import { vocabularyManagementService } from '@/features/vocabulary/api/vocabularyManagementService';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';

const LEVELS = ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const TOPICS = ['', 'FOOD', 'TRAVEL', 'DAILY_LIFE', 'WORK', 'FAMILY', 'CULTURE', 'HISTORY', 'EDUCATION', 'TRANSPORTATION', 'SHOPPING'];
const ROLES = ['NEW_WORD', 'REVIEW_WORD', 'CULTURE_TERM', 'OPTIONAL'];

export function LessonVocabularyEditor({ lessonId, editable }) {
  const [items, setItems] = useState([]), [results, setResults] = useState([]);
  const [cultureIds, setCultureIds] = useState([]);
  const [destinationIds, setDestinationIds] = useState([]);
  const [cultures, setCultures] = useState([]), [destinations, setDestinations] = useState([]);
  const [cultureQuery, setCultureQuery] = useState(''), [destinationQuery, setDestinationQuery] = useState('');
  const [filters, setFilters] = useState({ keyword: '', level: '', topic: '' });
  const [busy, setBusy] = useState(true), [searching, setSearching] = useState(false);
  const [message, setMessage] = useState(''), [error, setError] = useState('');

  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const data = await contentService.lessonLearningLinks(lessonId);
      setCultureIds(data.cultureArticleIds || []);
      setDestinationIds(data.destinationIds || []);
      setItems((data.vocabularyLinks || []).map((item, index) => ({ ...item,
        displayOrder: item.displayOrder ?? index,
        learningRole: ROLES.includes(item.learningRole) ? item.learningRole : 'OPTIONAL',
        required: Boolean(item.required),
      })));
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }, [lessonId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!editable) return undefined;
    const controller = new AbortController();
    Promise.all([
      contentService.relatedCultureArticles({}, controller.signal),
      contentService.relatedDestinations({}, controller.signal),
    ]).then(([cultureData, destinationData]) => {
      setCultures(Array.isArray(cultureData) ? cultureData : cultureData?.content || []);
      setDestinations(Array.isArray(destinationData) ? destinationData : destinationData?.content || []);
    }).catch(failure => { if (failure.name !== 'CanceledError' && failure.name !== 'AbortError') setError(failure.message); });
    return () => controller.abort();
  }, [editable]);
  const selectedIds = useMemo(() => new Set(items.map(item => item.vocabularyId)), [items]);

  async function search(event) {
    event.preventDefault(); setSearching(true); setError('');
    try {
      const page = await vocabularyManagementService.search({ ...filters, page: 0, size: 20 });
      setResults((page.content || []).filter(item => item.status !== 'ARCHIVED'));
    } catch (failure) { setError(failure.message); }
    finally { setSearching(false); }
  }
  function add(word) {
    if (selectedIds.has(word.id)) return;
    setItems(current => [...current, { vocabularyId: word.id, word: word.word, cefrLevel: word.cefrLevel,
      topic: word.topic, displayOrder: current.length, learningRole: 'NEW_WORD', required: false }]);
  }
  function update(index, patch) { setItems(current => current.map((item, i) => i === index ? { ...item, ...patch } : item)); }
  function move(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setItems(current => { const next = [...current]; [next[index], next[target]] = [next[target], next[index]]; return next.map((item, displayOrder) => ({ ...item, displayOrder })); });
  }
  async function save() {
    setBusy(true); setError(''); setMessage('');
    try {
      const vocabularyLinks = items.map((item, displayOrder) => ({ vocabularyId: item.vocabularyId, displayOrder, learningRole: item.learningRole, required: Boolean(item.required) }));
      await contentService.saveLessonLearningLinks(lessonId, { lessonIds: [], vocabularyIds: items.map(item => item.vocabularyId), cultureArticleIds: cultureIds, vocabularyLinks, destinationIds });
      setMessage(bilingualLabel('Đã lưu từ vựng và ngữ cảnh văn hóa của bài học.', 'Lesson vocabulary and cultural context saved.')); await load();
    } catch (failure) { setError(failure.message); setBusy(false); }
  }

  return <section className="admin-card lesson-vocabulary-editor">
    <div className="lesson-vocabulary-heading"><div className="lesson-vocabulary-title"><span className="lesson-vocabulary-title-icon"><BookOpenText size={18}/></span><div><h2><BilingualText vi="Từ vựng và ngữ cảnh bài học" en="Lesson vocabulary and context" /></h2><p><BilingualText vi="Liên kết từ vựng, địa điểm và nội dung văn hóa phù hợp với bài học." en="Link vocabulary, destinations, and cultural content relevant to this lesson." /></p></div></div>
      {editable && <button className="admin-btn admin-btn-primary" type="button" disabled={busy} onClick={save}><Save size={15}/><BilingualText vi="Lưu liên kết" en="Save links" /></button>}</div>
    {error && <Notice kind="error"><BilingualText>{error}</BilingualText></Notice>}{message && <Notice kind="success"><BilingualText>{message}</BilingualText></Notice>}
    {editable && <form className="lesson-vocabulary-search" onSubmit={search}>
      <label><span><BilingualText vi="Tìm từ" en="Search" /></span><input value={filters.keyword} onChange={e => setFilters({ ...filters, keyword: e.target.value })} placeholder={bilingualLabel('Nhập từ...', 'Enter a word...')} /></label>
      <label><span>CEFR</span><HolaNativeSelect value={filters.level} onChange={e => setFilters({ ...filters, level: e.target.value })}>{LEVELS.map(value => <option key={value} value={value}>{value || bilingualLabel('Tất cả', 'All')}</option>)}</HolaNativeSelect></label>
      <label><span><BilingualText vi="Chủ đề" en="Topic" /></span><HolaNativeSelect value={filters.topic} onChange={e => setFilters({ ...filters, topic: e.target.value })}>{TOPICS.map(value => <option key={value} value={value}>{value || bilingualLabel('Tất cả', 'All')}</option>)}</HolaNativeSelect></label>
      <div className="lesson-vocabulary-search-action">
        <span aria-hidden="true">&nbsp;</span>
        <button className="admin-btn lesson-vocabulary-search-button" disabled={searching}><Search size={17}/><BilingualText vi="Tìm" en="Search" /></button>
      </div>
    </form>}
    {editable && results.length > 0 && <div className="lesson-vocabulary-results">{results.map(word => <button className="secondary" type="button" key={word.id} disabled={selectedIds.has(word.id)} onClick={() => add(word)}><Plus size={14}/><strong>{word.word}</strong><small>{[word.cefrLevel, word.topic].filter(Boolean).join(' · ')}</small></button>)}</div>}
    <section className="lesson-vocabulary-linked-section">
      <div className="lesson-vocabulary-section-heading"><div><h3><BilingualText vi="Từ vựng đã liên kết" en="Linked vocabulary" /></h3><p><BilingualText vi="Đặt vai trò, mức bắt buộc và thứ tự xuất hiện trong bài." en="Set learning roles, requirements, and display order." /></p></div><span>{items.length}</span></div>
      <div className="lesson-vocabulary-selected">{items.map((item, index) => <article key={item.vocabularyId}>
      <div><strong>{item.word || `#${item.vocabularyId}`}</strong><small>{[item.cefrLevel, item.topic].filter(Boolean).join(' · ')}</small></div>
      <HolaNativeSelect minWidth="170px" disabled={!editable || busy} value={item.learningRole} onChange={e => update(index, { learningRole: e.target.value })}>{ROLES.map(role => <option key={role}>{role}</option>)}</HolaNativeSelect>
      <label><input type="checkbox" disabled={!editable || busy} checked={item.required} onChange={e => update(index, { required: e.target.checked })}/><BilingualText vi="Bắt buộc" en="Required" /></label>
      {editable && <div className="lesson-vocabulary-actions"><button type="button" disabled={busy || index === 0} onClick={() => move(index, -1)}><ArrowUp size={14}/></button><button type="button" disabled={busy || index === items.length - 1} onClick={() => move(index, 1)}><ArrowDown size={14}/></button><button type="button" disabled={busy} onClick={() => setItems(current => current.filter((_, i) => i !== index))}><Trash2 size={14}/></button></div>}
      </article>)}{!busy && !items.length && <p className="muted lesson-vocabulary-empty"><BilingualText vi="Chưa có từ vựng được liên kết. Hãy tìm và thêm từ phù hợp ở phía trên." en="No vocabulary is linked yet. Search and add suitable words above." /></p>}</div>
    </section>
    <div className="lesson-context-heading"><div><h3><BilingualText vi="Ngữ cảnh văn hóa liên quan" en="Related cultural context" /></h3><p><BilingualText vi="Chọn nội dung người học sẽ thấy cùng bài học này." en="Choose content learners will see with this lesson." /></p></div></div>
    <div className="lesson-context-grid">
      <RelatedSelector
        icon={MapPinned}
        titleVi="Địa điểm liên quan"
        titleEn="Related destinations"
        query={destinationQuery}
        setQuery={setDestinationQuery}
        items={destinations}
        selectedIds={destinationIds}
        setSelectedIds={setDestinationIds}
        editable={editable && !busy}
        idOf={item => item.id}
        labelOf={item => item.nameVi || item.nameEn || `#${item.id}`}
        metaOf={item => [item.region, item.status].filter(Boolean).join(' · ')}
      />
      <RelatedSelector
        icon={LibraryBig}
        titleVi="Nội dung văn hóa liên quan"
        titleEn="Related culture content"
        query={cultureQuery}
        setQuery={setCultureQuery}
        items={cultures}
        selectedIds={cultureIds}
        setSelectedIds={setCultureIds}
        editable={editable && !busy}
        idOf={item => item.id}
        labelOf={item => item.titleVi || item.title || item.titleEn || item.id}
        metaOf={item => [item.recommendedLevel, item.topic, item.status].filter(Boolean).join(' · ')}
      />
    </div>
  </section>;
}

// Bộ chọn mục liên quan.
function RelatedSelector({ icon: Icon, titleVi, titleEn, query, setQuery, items, selectedIds, setSelectedIds, editable, idOf, labelOf, metaOf }) {
  const selectedSet = useMemo(() => new Set(selectedIds.map(String)), [selectedIds]);
  const normalized = query.trim().toLocaleLowerCase('vi');
  const visible = items.filter(item => !normalized || `${labelOf(item)} ${metaOf(item)}`.toLocaleLowerCase('vi').includes(normalized)).slice(0, 20);
  const byId = useMemo(() => new Map(items.map(item => [String(idOf(item)), item])), [items, idOf]);
  const toggle = id => setSelectedIds(current => current.some(value => String(value) === String(id))
    ? current.filter(value => String(value) !== String(id)) : [...current, id]);
  return <section className="lesson-context-selector">
    <div className="lesson-context-selector-heading"><span><Icon size={17}/></span><div><h4><BilingualText vi={titleVi} en={titleEn}/></h4><small><BilingualText vi={`${selectedIds.length} nội dung đã chọn`} en={`${selectedIds.length} selected`} /></small></div></div>
    {editable && <label className="lesson-context-search"><Search size={15}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder={bilingualLabel('Tìm nội dung...', 'Search content...')}/></label>}
    {editable && <div className="lesson-context-options">{visible.map(item => {
      const id = idOf(item), selected = selectedSet.has(String(id));
      return <button type="button" key={id} className={`secondary lesson-context-option${selected ? ' is-selected' : ''}`} onClick={() => toggle(id)} aria-pressed={selected}><span>{selected ? '✓' : '+'}</span><div><strong>{labelOf(item)}</strong><small>{metaOf(item)}</small></div></button>;
    })}</div>}
    <div className="lesson-context-selected"><strong className="lesson-context-selected-label"><BilingualText vi="Đã liên kết" en="Linked" /></strong>{selectedIds.map(id => {
      const item = byId.get(String(id));
      return <span key={id}>{item ? labelOf(item) : `#${id}`}{editable && <button type="button" onClick={() => toggle(id)} aria-label={bilingualLabel('Xóa liên kết', 'Remove link')}>×</button>}</span>;
    })}{!selectedIds.length && <p className="muted"><BilingualText vi="Chưa có nội dung liên kết." en="No linked content." /></p>}</div>
  </section>;
}
