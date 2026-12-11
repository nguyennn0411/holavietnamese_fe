import { useEffect, useMemo, useRef, useState } from 'react';
import { generatePath, Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ArrowLeft, BookOpen, Clock, Compass, Loader2, MapPin, MessageCircle, Play } from 'lucide-react';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { EmptyState, SpeakButton } from '@/shared/components/common/Ui';
import { RichText } from '@/shared/components/common/RichText';
import { cultureService } from '@/features/culture/api/cultureService';
import { destinationService } from '@/features/explore/api/destinationService';
import { destinationExploreService } from '@/features/explore/api/destinationExploreService';
import { openableExploreScenarios } from '@/features/explore/models/DestinationExplore';
import { RelatedCourses } from '@/features/explore/components/RelatedCourses';
import { CultureRelatedVocabulary } from '@/features/culture/components/CultureRelatedVocabulary';
import { SaveVocabularyButton } from '@/features/vocabulary/components/SaveVocabularyButton';
import { vocabularyService } from '@/features/vocabulary/api/vocabularyService';
import { aiTutorService } from '@/features/ai/api/aiTutorService';
import { ROUTES } from '@/constants/routes';
import { cultureScenarioIds } from '@/features/culture/api/cultureScenarioPairs';

const keyOf = value => String(value || '').toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
const savedKey = value => `${keyOf(value?.word)}::${keyOf(value?.meaning)}`;

export function CultureDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('vi');
  const [data, setData] = useState({ article: null, related: [], destination: null, scenarios: [], saved: new Map() });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const askingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setData({ article: null, related: [], destination: null, scenarios: [], saved: new Map() });
    (async () => {
      const article = await cultureService.getArticle(id);
      if (!article || controller.signal.aborted) return setData(previous => ({ ...previous, article }));
      const [related, destinations, notebook] = await Promise.all([
        cultureService.getRelatedArticles(id).catch(() => []),
        destinationService.list({}, { signal: controller.signal }).catch(() => []),
        vocabularyService.list({}, { signal: controller.signal }).catch(() => []),
      ]);
      const destinationKeys = [article.destinationId, article.destination, article.destinationName, article.destinationNameVi, article.destinationNameEn].map(keyOf).filter(Boolean);
      const destination = destinations.find(item => item.status === 'PUBLISHED' && destinationKeys.some(key => [item.slug, item.nameVi, item.nameEn].map(keyOf).includes(key))) || null;
      const explore = destination?.id ? await destinationExploreService.get(destination.id, { signal: controller.signal }).catch(() => null) : null;
      if (!controller.signal.aborted) setData({
        article,
        related: related.filter(item => item?.id !== article.id && !['DRAFT', 'ARCHIVED'].includes(item?.status)).slice(0, 3),
        destination,
        scenarios: openableExploreScenarios(explore?.scenarios || []).filter(item => item.id === cultureScenarioIds[article.id]),
        saved: new Map(notebook.map(item => [savedKey(item), item])),
      });
    })().catch(reason => { if (!controller.signal.aborted) setError(reason?.message || 'LOAD_FAILED'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);

  const { article, related, destination, scenarios, saved } = data;
  const displayContent = useMemo(() => {
    const text = isVi ? article?.contentVi || article?.content : article?.contentEn || article?.content;
    const blocks = String(text || '').split(/\n\s*\n/);
    const headings = new Set(['## Vận dụng vào kịch bản luyện nói AI', '## Practice with the AI Roleplay Scenario']);
    const result = []; let skipDescription = false; let attribution = '';
    for (const block of blocks) {
      if (headings.has(block.trim()) && scenarios.length) { skipDescription = true; continue; }
      if (skipDescription) { skipDescription = false; continue; }
      if (/^\*(Ảnh|Image): /.test(block.trim())) { attribution = block.trim().slice(1, -1); continue; }
      result.push(block);
    }
    while (result.length && (!result.at(-1).trim() || result.at(-1).trim() === '---')) result.pop();
    return { text: result.join('\n\n'), attribution };
  }, [article, isVi, scenarios]);
  const phrases = useMemo(() => (article?.usefulPhrases || []).map((phrase, index) => ({
    ...phrase, id: `culture-${article.id}-${index}`, exampleSentence: phrase.context || '', note: `Từ vựng văn hóa: ${article.titleVi || article.title}`,
  })), [article]);
  const updateSaved = entry => setData(previous => ({ ...previous, saved: new Map(previous.saved).set(savedKey(entry), entry) }));
  const removeSaved = entry => setData(previous => { const next = new Map(previous.saved); next.delete(savedKey(entry)); return { ...previous, saved: next }; });
  const ask = () => {
    if (askingRef.current) return;
    askingRef.current = true; setAsking(true);
    try {
      const session = aiTutorService.createSession('culture_guide', article.titleVi || article.title);
      if (!session?.id) throw new Error();
      navigate(ROUTES.AI_TUTOR);
    } catch {
      askingRef.current = false; setAsking(false);
      toast.error(bilingualLabel('Không thể mở AI Tutor. Vui lòng thử lại.', 'Unable to open AI Tutor. Please try again.'), { duration: 2000 });
    }
  };

  if (loading) return <div className="culture-detail-state"><Loader2 className="animate-spin"/><BilingualText vi="Đang tải bài viết…" en="Loading article…"/></div>;
  if (!article || error) return <EmptyState title={bilingualLabel('Không tìm thấy bài viết văn hóa', 'Cultural article not found')}><Link className="button" to={ROUTES.CULTURE}><BilingualText vi="Về thư viện văn hóa" en="Back to Culture Library"/></Link></EmptyState>;
  const destinationHref = destination ? generatePath(ROUTES.LEARNER_DESTINATION_DETAIL, { id: String(destination.id) }) : ROUTES.EXPLORE;

  return <article className="culture-detail-page">
    <nav className="culture-detail-breadcrumb"><Link to={ROUTES.CULTURE}><ArrowLeft size={15}/><BilingualText vi="Thư viện văn hóa" en="Culture Library"/></Link><span>/</span><span><BilingualText vi={article.categoryNameVi || article.categoryName} en={article.categoryNameEn || article.categoryName}/></span></nav>
    <header className="culture-detail-hero"><div className="culture-detail-meta"><span><BilingualText vi={article.categoryNameVi || article.categoryName} en={article.categoryNameEn || article.categoryName}/></span>{destination && <span><MapPin size={14}/><BilingualText vi={destination.nameVi} en={destination.nameEn}/></span>}<span><Clock size={14}/><BilingualText vi={article.readTimeVi || article.readTime} en={article.readTimeEn || article.readTime}/></span></div><h1><BilingualText vi={article.titleVi || article.title} en={article.titleEn || article.title}/></h1><p><BilingualText vi={article.subtitleVi || article.subtitle} en={article.subtitleEn || article.subtitle}/></p><div className="culture-detail-author"><strong>{article.author}</strong>{article.authorRole && <><span>•</span><BilingualText vi={article.authorRoleVi || article.authorRole} en={article.authorRoleEn || article.authorRole}/></>}</div></header>
    <div className="culture-detail-layout"><main className="culture-detail-primary">
      <div className="culture-detail-cover"><ContentImage src={article.coverImage} alt={isVi ? article.titleVi || article.title : article.titleEn || article.title} loading="eager"/></div>
      {displayContent.attribution && <div className="culture-image-credit"><RichText text={displayContent.attribution}/></div>}
      <section className="culture-detail-prose"><RichText text={displayContent.text} headingPrefix="culture-section"/></section>
      {phrases.length > 0 && <section className="culture-learning-section"><Heading icon={BookOpen} vi="Hiểu từ ngữ trong văn hóa" en="Understanding cultural vocabulary"/><div className="culture-phrase-grid">{phrases.map(entry => <article className="culture-phrase-card" key={entry.id}><div><h3>{entry.word}</h3>{entry.pronunciation && <p className="culture-pronunciation">{entry.pronunciation}</p>}<p className="culture-meaning">{entry.meaning}</p>{entry.context && <p className="culture-context">{entry.context}</p>}</div><div className="culture-phrase-actions"><SpeakButton text={entry.word} audioUrl={entry.audioUrl}/><SaveVocabularyButton compact entry={entry} initialSavedEntry={saved.get(savedKey(entry)) || null} onSaved={updateSaved} onDeleted={removeSaved}/></div></article>)}</div></section>}
      <div className="culture-practice-link">{scenarios.length ? scenarios.map(item => <Link key={item.id} to={generatePath(ROUTES.AI_SCENARIO_DETAIL, { id: item.id })}><Play size={15}/><BilingualText vi={item.titleVi || item.title} en={item.titleEn || item.title}/> →</Link>) : <Link to={ROUTES.AI_SCENARIOS}><BilingualText vi="Khám phá các tình huống luyện nói →" en="Explore speaking scenarios →"/></Link>}</div>
      <CultureRelatedVocabulary cultureId={article.id} /><RelatedCourses type="culture" id={article.id} compact />
      <section className="culture-ai-cta"><MessageCircle/><div><h2><BilingualText vi="Bạn muốn tìm hiểu thêm?" en="Want to learn more?"/></h2><p><BilingualText vi="Trao đổi cùng AI Tutor về phong tục, tập quán và cách giao tiếp." en="Ask AI Tutor about traditions, customs and communication."/></p></div><button onClick={ask} disabled={asking}>{asking && <Loader2 className="animate-spin"/>}<BilingualText vi={asking ? 'Đang mở…' : 'Hỏi AI Tutor'} en={asking ? 'Opening…' : 'Ask AI Tutor'}/></button></section>
    </main><aside className="culture-detail-aside">
      {displayContent.text.split(/\n\s*\n/).some(block => /^#{1,3}\s/.test(block)) && <nav className="culture-side-card culture-toc" aria-label={isVi ? 'Mục lục bài viết' : 'On this page'}><h2><BilingualText vi="Trong bài viết này" en="On this page"/></h2>{displayContent.text.split(/\n\s*\n/).map((block,index) => /^#{1,3}\s/.test(block) ? <a key={index} href={`#culture-section-${index}`}>{block.replace(/^#{1,3}\s+/, '').replaceAll('**','')}</a> : null)}</nav>}
      {destination && <section className="culture-side-card culture-destination-card">{destination.imageUrl && <ContentImage src={destination.imageUrl} alt={isVi ? destination.nameVi : destination.nameEn}/>}<div><small><BilingualText vi="ĐIỂM ĐẾN LIÊN QUAN" en="RELATED DESTINATION"/></small><h2><BilingualText vi={destination.nameVi} en={destination.nameEn}/></h2>{(destination.regionVi || destination.regionEn || destination.region) && <span className="culture-destination-region"><MapPin size={12}/><BilingualText vi={destination.regionVi || destination.region} en={destination.regionEn || destination.region}/></span>}<p><BilingualText vi={destination.shortDescriptionVi || destination.descriptionVi} en={destination.shortDescriptionEn || destination.descriptionEn}/></p><Link to={destinationHref}><BilingualText vi="Khám phá điểm đến →" en="Explore destination →"/></Link></div></section>}
      {related.length > 0 && <section className="culture-side-card"><Heading icon={Compass} vi="Câu chuyện liên quan" en="Related stories" compact/><div className="culture-related-list">{related.map(item => <Link key={item.id} to={generatePath(ROUTES.CULTURE_DETAIL,{id:item.id})}>{item.coverImage && <ContentImage src={item.coverImage} alt={item.title}/>}<div><small><BilingualText vi={item.categoryNameVi || item.categoryName} en={item.categoryNameEn || item.categoryName}/></small><strong><BilingualText vi={item.titleVi || item.title} en={item.titleEn || item.title}/></strong>{(item.summaryVi || item.summaryEn || item.summary) && <p><BilingualText vi={item.summaryVi || item.summary} en={item.summaryEn || item.summary}/></p>}<span><BilingualText vi={item.readTimeVi || item.readTime} en={item.readTimeEn || item.readTime}/></span></div></Link>)}</div></section>}
    </aside></div>
  </article>;
}

function Heading({ icon: Icon, vi, en, compact = false }) { return <div className={`culture-section-heading${compact ? ' compact' : ''}`}><Icon/><div><h2><BilingualText vi={vi} en={en}/></h2></div></div>; }
