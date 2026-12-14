/**
 * Trang đọc bài văn hóa: nội dung, ảnh, từ vựng (lưu vào sổ tay), bài liên quan.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { generatePath, Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ArrowLeft, BookOpen, Clock, Compass, Globe, Loader2, MapPin, MessageCircle, Play } from 'lucide-react';
import axiosClient from '@/shared/api/axiosClient';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { EmptyState, Pagination, SpeakButton } from '@/shared/components/common/Ui';
import { RichText } from '@/shared/components/common/RichText';
import { cultureService } from '@/features/culture/api/cultureService';
import { RelatedCourses } from '@/features/explore/components/RelatedCourses';
import { SaveVocabularyButton } from '@/features/vocabulary/components/SaveVocabularyButton';
import { vocabularyService, VOCABULARY_NOTEBOOK_CHANGED_EVENT } from '@/features/vocabulary/api/vocabularyService';
import { aiTutorService } from '@/features/ai/api/aiTutorService';
import { ROUTES } from '@/constants/routes';

const CULTURE_VOCAB_PAGE_SIZE = 6;
// Chuẩn hóa chuỗi để so khớp (bỏ dấu, chữ thường).
const keyOf = value => String(value || '').toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
const savedKey = value => `${keyOf(value?.word)}::${keyOf(value?.meaning)}`;
const positiveMasterId = value => (value != null && /^\d+$/.test(String(value)) && Number(value) > 0 ? Number(value) : null);

// Tạo bảng tra nhanh các từ đã lưu trong sổ tay.
function buildSavedLookups(notebook = []) {
  const byKey = new Map();
  const byMasterId = new Map();
  for (const item of notebook || []) {
    byKey.set(savedKey(item), item);
    if (item?.masterVocabularyId != null) {
      byMasterId.set(String(item.masterVocabularyId), item);
    }
  }
  return { byKey, byMasterId };
}

// Trang chi tiết bài viết.
export function CultureDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('vi');
  const [data, setData] = useState({
    article: null,
    related: [],
    destination: null,
    primaryScenario: null,
    linkedVocab: [],
    saved: new Map(),
    savedByMasterId: new Map(),
  });
  const [vocabPage, setVocabPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const askingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setVocabPage(0);
    setData({
      article: null,
      related: [],
      destination: null,
      primaryScenario: null,
      linkedVocab: [],
      saved: new Map(),
      savedByMasterId: new Map(),
    });
    (async () => {
      const article = await cultureService.getArticle(id);
      if (controller.signal.aborted) return;
      if (!article) {
        setData(previous => ({ ...previous, article: null }));
        return;
      }
      const [notebook, vocabResponse] = await Promise.all([
        vocabularyService.list({}, { signal: controller.signal }).catch(() => []),
        axiosClient.get(`/api/learning-context/culture/${encodeURIComponent(article.id)}/vocabulary`, { signal: controller.signal })
          .then(res => res?.result ?? res ?? [])
          .catch(() => []),
      ]);
      const destination = article.linkedDestinations?.[0] || null;
      const uniqueRelated = new Map(
        (article.relatedArticles || [])
          .filter(item => item?.id && item.id !== article.id && item.status === 'PUBLISHED')
          .map(item => [item.id, item]),
      );
      const { byKey, byMasterId } = buildSavedLookups(notebook);
      if (!controller.signal.aborted) {
        setData({
          article,
          related: [...uniqueRelated.values()].slice(0, 3),
          destination,
          primaryScenario: article.primaryScenario?.status === 'ACTIVE' ? article.primaryScenario : null,
          linkedVocab: Array.isArray(vocabResponse) ? vocabResponse : [],
          saved: byKey,
          savedByMasterId: byMasterId,
        });
      }
    })().catch(reason => {
      if (!controller.signal.aborted) setError(reason?.message || 'LOAD_FAILED');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleNotebookChange = () => {
      vocabularyService.list().then(notebook => {
        const { byKey, byMasterId } = buildSavedLookups(notebook);
        setData(previous => ({ ...previous, saved: byKey, savedByMasterId: byMasterId }));
      }).catch(() => {});
    };
    window.addEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleNotebookChange);
    return () => window.removeEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleNotebookChange);
  }, []);

  const { article, related, destination, primaryScenario, linkedVocab, saved, savedByMasterId } = data;

  const displayContent = useMemo(() => {
    const text = isVi ? article?.contentVi || article?.content : article?.contentEn || article?.content;
    const blocks = String(text || '').split(/\n\s*\n/);
    const headings = new Set(['## Vận dụng vào kịch bản luyện nói AI', '## Practice with the AI Roleplay Scenario']);
    const result = [];
    let skipDescription = false;
    let attribution = (isVi ? article?.coverImageAttributionVi : article?.coverImageAttributionEn) || '';
    for (const block of blocks) {
      if (headings.has(block.trim()) && primaryScenario) {
        skipDescription = true;
        continue;
      }
      if (skipDescription) {
        skipDescription = false;
        continue;
      }
      if (/^\*(Ảnh|Image): /.test(block.trim())) {
        attribution = block.trim().slice(1, -1);
        continue;
      }
      result.push(block);
    }
    while (result.length && (!result.at(-1).trim() || result.at(-1).trim() === '---')) result.pop();
    return { text: result.join('\n\n'), attribution };
  }, [article, isVi, primaryScenario]);

  const tocHeadings = useMemo(() => {
    return displayContent.text
      .split(/\n\s*\n/)
      .map((block, index) => ({ block: block.trim(), index }))
      .filter(({ block }) => /^#{1,3}\s/.test(block))
      .map(({ block, index }) => ({
        id: `culture-section-${index}`,
        text: block.replace(/^#{1,3}\s+/, '').replaceAll('**', ''),
      }));
  }, [displayContent.text]);

  // Unified cultural vocabulary: merge usefulPhrases + linked vocabulary, deduped by master ID or normalized word+meaning.
  const unifiedVocabulary = useMemo(() => {
    const seenMaster = new Set();
    const seenKey = new Set();
    const list = [];
    const articleTitle = article?.titleVi || article?.title || '';

    for (const [index, phrase] of (article?.usefulPhrases || []).entries()) {
      const word = String(phrase?.word || '').trim();
      if (!word) continue;
      const masterId = positiveMasterId(phrase.masterVocabularyId ?? phrase.vocabularyId);
      const dedupeKey = savedKey({ word, meaning: phrase.meaning || '' });
      if (masterId != null && seenMaster.has(masterId)) continue;
      if (seenKey.has(dedupeKey)) continue;
      if (masterId != null) seenMaster.add(masterId);
      seenKey.add(dedupeKey);

      const culturalNote = [
        articleTitle ? `Từ vựng văn hóa: ${articleTitle}` : '',
        phrase.context || '',
      ].filter(Boolean).join(' — ');

      list.push({
        ...phrase,
        id: masterId != null ? `vocab-${masterId}` : `culture-${article.id}-${index}`,
        ...(masterId != null ? { vocabularyId: masterId, masterVocabularyId: masterId } : {}),
        word,
        exampleSentence: phrase.context || '',
        note: culturalNote,
      });
    }

    for (const item of linkedVocab || []) {
      const word = String(item?.word || '').trim();
      if (!word) continue;
      const masterId = positiveMasterId(item.id);
      const dedupeKey = savedKey({ word, meaning: item.meaning || '' });
      if (masterId != null && seenMaster.has(masterId)) continue;
      if (seenKey.has(dedupeKey)) continue;
      if (masterId != null) seenMaster.add(masterId);
      seenKey.add(dedupeKey);

      list.push({
        id: masterId != null ? `vocab-${masterId}` : `linked-${word}`,
        ...(masterId != null ? { vocabularyId: masterId, masterVocabularyId: masterId } : {}),
        word,
        pronunciation: item.pronunciation || '',
        meaning: item.meaning || '',
        context: item.exampleSentence || '',
        audioUrl: item.audioUrl || '',
        cefrLevel: item.cefrLevel || '',
        note: articleTitle ? `Từ vựng văn hóa: ${articleTitle}` : '',
      });
    }
    return list;
  }, [article, linkedVocab]);

  const vocabTotalPages = Math.ceil(unifiedVocabulary.length / CULTURE_VOCAB_PAGE_SIZE);
  const safeVocabPage = vocabTotalPages > 0 ? Math.min(vocabPage, vocabTotalPages - 1) : 0;
  const pagedVocabulary = useMemo(() => {
    const start = safeVocabPage * CULTURE_VOCAB_PAGE_SIZE;
    return unifiedVocabulary.slice(start, start + CULTURE_VOCAB_PAGE_SIZE);
  }, [unifiedVocabulary, safeVocabPage]);

  const comparisons = useMemo(() => {
    if (!Array.isArray(article?.culturalComparisons)) return [];
    return [...article.culturalComparisons]
      .filter(item => item?.articleId)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }, [article]);

  const updateSaved = entry => setData(previous => {
    const nextSaved = new Map(previous.saved);
    const nextByMaster = new Map(previous.savedByMasterId);
    nextSaved.set(savedKey(entry), entry);
    if (entry?.masterVocabularyId != null) {
      nextByMaster.set(String(entry.masterVocabularyId), entry);
    }
    return { ...previous, saved: nextSaved, savedByMasterId: nextByMaster };
  });

  const removeSaved = entry => setData(previous => {
    const nextSaved = new Map(previous.saved);
    const nextByMaster = new Map(previous.savedByMasterId);
    nextSaved.delete(savedKey(entry));
    if (entry?.masterVocabularyId != null) {
      nextByMaster.delete(String(entry.masterVocabularyId));
    }
    return { ...previous, saved: nextSaved, savedByMasterId: nextByMaster };
  });

  const ask = () => {
    if (askingRef.current) return;
    askingRef.current = true;
    setAsking(true);
    try {
      const session = aiTutorService.createSession('culture_guide', article.titleVi || article.title);
      if (!session?.id) throw new Error();
      navigate(ROUTES.AI_TUTOR);
    } catch {
      askingRef.current = false;
      setAsking(false);
      toast.error(bilingualLabel('Không thể mở AI Tutor. Vui lòng thử lại.', 'Unable to open AI Tutor. Please try again.'), { duration: 2000 });
    }
  };

  if (loading) return <div className="culture-detail-state"><Loader2 className="animate-spin"/><BilingualText vi="Đang tải bài viết…" en="Loading article…"/></div>;
  if (!article || error) return <EmptyState title={bilingualLabel('Không tìm thấy bài viết văn hóa', 'Cultural article not found')}><Link className="button" to={ROUTES.CULTURE}><BilingualText vi="Về thư viện văn hóa" en="Back to Culture Library"/></Link></EmptyState>;

  const destinationHref = destination ? generatePath(ROUTES.LEARNER_DESTINATION_DETAIL, { id: String(destination.id) }) : ROUTES.EXPLORE;

  return (
    <article className="culture-detail-page">
      <nav className="culture-detail-breadcrumb">
        <Link to={ROUTES.CULTURE}><ArrowLeft size={15}/><BilingualText vi="Thư viện văn hóa" en="Culture Library"/></Link>
        <span>/</span>
        <span><BilingualText vi={article.categoryNameVi || article.categoryName} en={article.categoryNameEn || article.categoryName}/></span>
      </nav>

      <div className="culture-detail-layout">
        <main className="culture-detail-primary">
          <header className="culture-detail-hero">
            <div className="culture-detail-meta">
              <span className="culture-detail-category"><BilingualText vi={article.categoryNameVi || article.categoryName} en={article.categoryNameEn || article.categoryName}/></span>
              {destination && <span><MapPin size={13}/><BilingualText vi={destination.nameVi} en={destination.nameEn}/></span>}
              <span><Clock size={13}/><BilingualText vi={article.readTimeVi || article.readTime} en={article.readTimeEn || article.readTime}/></span>
            </div>
            <h1><BilingualText vi={article.titleVi || article.title} en={article.titleEn || article.title}/></h1>
            {(article.subtitleVi || article.subtitleEn || article.subtitle) && (
              <p><BilingualText vi={article.subtitleVi || article.subtitle} en={article.subtitleEn || article.subtitle}/></p>
            )}
            <div className="culture-detail-author">
              <strong>{article.author}</strong>
              {article.authorRole && <><span>•</span><BilingualText vi={article.authorRoleVi || article.authorRole} en={article.authorRoleEn || article.authorRole}/></>}
            </div>
          </header>

          <div className="culture-detail-cover">
            <ContentImage src={article.coverImage} alt={isVi ? article.titleVi || article.title : article.titleEn || article.title} loading="eager"/>
          </div>
          {displayContent.attribution && <div className="culture-image-credit"><RichText text={displayContent.attribution}/></div>}

          <section className="culture-detail-prose">
            <RichText text={displayContent.text} headingPrefix="culture-section"/>
          </section>

          {unifiedVocabulary.length > 0 && (
            <section className="culture-learning-section culture-vocabulary-section">
              <Heading icon={BookOpen} vi="Hiểu từ ngữ trong văn hóa" en="Understanding cultural vocabulary"/>
              <div className="culture-phrase-list">
                {pagedVocabulary.map(entry => {
                  const initialSaved =
                    (entry.masterVocabularyId != null && savedByMasterId.get(String(entry.masterVocabularyId))) ||
                    saved.get(savedKey(entry)) ||
                    null;
                  return (
                    <article className="culture-phrase-row" key={entry.id}>
                      <div className="culture-phrase-row__body">
                        <div className="culture-phrase-row__head">
                          <h3>
                            {entry.vocabularyId ? (
                              <Link to={`/vocabulary/${entry.vocabularyId}`} className="hover:text-[#EA580C] transition-colors">
                                {entry.word}
                              </Link>
                            ) : entry.word}
                          </h3>
                          {entry.pronunciation && <span className="culture-pronunciation">{entry.pronunciation}</span>}
                          {entry.meaning && <span className="culture-meaning">— {entry.meaning}</span>}
                        </div>
                        {entry.context && <p className="culture-context">{entry.context}</p>}
                      </div>
                      <div className="culture-phrase-actions">
                        <SpeakButton text={entry.word} audioUrl={entry.audioUrl} fallbackToSpeech className="culture-phrase-audio vocab-action-btn"/>
                        <SaveVocabularyButton
                          compact
                          entry={entry}
                          initialSavedEntry={initialSaved}
                          onSaved={updateSaved}
                          onDeleted={removeSaved}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
              {vocabTotalPages > 1 && (
                <div className="vocab-section-pagination">
                  <p className="vocab-section-pagination__summary">
                    <BilingualText
                      vi={`Hiển thị ${safeVocabPage * CULTURE_VOCAB_PAGE_SIZE + 1}–${Math.min((safeVocabPage + 1) * CULTURE_VOCAB_PAGE_SIZE, unifiedVocabulary.length)} trong ${unifiedVocabulary.length} từ`}
                      en={`Showing ${safeVocabPage * CULTURE_VOCAB_PAGE_SIZE + 1}–${Math.min((safeVocabPage + 1) * CULTURE_VOCAB_PAGE_SIZE, unifiedVocabulary.length)} of ${unifiedVocabulary.length} words`}
                    />
                  </p>
                  <Pagination
                    page={safeVocabPage}
                    totalPages={vocabTotalPages}
                    onChange={setVocabPage}
                    buttonClassName="vocab-action-btn"
                  />
                </div>
              )}
            </section>
          )}

          {comparisons.length > 0 && (
            <section className="culture-learning-section culture-comparisons-section">
              <Heading icon={Globe} vi="Khác biệt văn hóa vùng miền" en="Regional cultural differences"/>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {comparisons.length === 1 && (
                  <article className="rounded-2xl border border-[#E8E5DF] bg-[#FFFDF9] overflow-hidden flex flex-col">
                    {article.coverImage && (
                      <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                        <ContentImage
                          src={article.coverImage}
                          alt={isVi ? (article.titleVi || article.title) : (article.titleEn || article.title)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4 space-y-1.5 flex-1">
                      <small className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] block">
                        <BilingualText vi="Bài đang đọc" en="Currently reading"/>
                      </small>
                      <h3 className="text-base font-bold text-[#253044] m-0 leading-snug">
                        <BilingualText vi={article.titleVi || article.title} en={article.titleEn || article.title}/>
                      </h3>
                      {(article.subtitleVi || article.subtitleEn || article.subtitle) && (
                        <p className="text-sm text-[#64748B] m-0 leading-relaxed line-clamp-3">
                          <BilingualText vi={article.subtitleVi || article.subtitle} en={article.subtitleEn || article.subtitle}/>
                        </p>
                      )}
                    </div>
                  </article>
                )}
                {comparisons.map((item, idx) => (
                  <Link
                    key={item.articleId ?? idx}
                    to={generatePath(ROUTES.CULTURE_DETAIL, { id: item.articleId })}
                    className="group rounded-2xl border border-[#E8E5DF] bg-white overflow-hidden hover:border-[#EA580C] transition-all flex flex-col no-underline"
                  >
                    {item.coverImage && (
                      <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                        <ContentImage
                          src={item.coverImage}
                          alt={isVi ? (item.titleVi || item.titleEn) : (item.titleEn || item.titleVi)}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    )}
                    <div className="p-4 space-y-1.5 flex-1 flex flex-col">
                      {(item.topicVi || item.topicEn) && (
                        <small className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C] block">
                          <BilingualText vi={item.topicVi || item.topicEn} en={item.topicEn || item.topicVi}/>
                        </small>
                      )}
                      <h3 className="text-base font-bold text-[#253044] group-hover:text-[#EA580C] m-0 leading-snug">
                        <BilingualText vi={item.titleVi || item.titleEn} en={item.titleEn || item.titleVi}/>
                      </h3>
                      {(item.noteVi || item.noteEn) && (
                        <p className="text-sm text-[#64748B] m-0 leading-relaxed line-clamp-3">
                          <BilingualText vi={item.noteVi || item.noteEn} en={item.noteEn || item.noteVi}/>
                        </p>
                      )}
                      <span className="mt-auto pt-2 text-xs font-bold text-[#EA580C] group-hover:underline">
                        <BilingualText vi="Đọc thêm →" en="Read more →"/>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <RelatedCourses type="culture" id={article.id} compact />

          <section className="culture-ai-cta">
            <MessageCircle/>
            <div>
              <h2><BilingualText vi="Bạn muốn tìm hiểu thêm?" en="Want to learn more?"/></h2>
              <p><BilingualText vi="Trao đổi cùng AI Tutor về phong tục, tập quán và cách giao tiếp." en="Ask AI Tutor about traditions, customs and communication."/></p>
            </div>
            <button onClick={ask} disabled={asking}>
              {asking && <Loader2 className="animate-spin"/>}
              <BilingualText vi={asking ? 'Đang mở…' : 'Hỏi AI Tutor'} en={asking ? 'Opening…' : 'Ask AI Tutor'}/>
            </button>
          </section>

          {primaryScenario && (
            <div className="culture-practice-link">
              <Link to={generatePath(ROUTES.AI_SCENARIO_DETAIL, { id: primaryScenario.id })}>
                <Play size={15}/>
                <BilingualText
                  vi={`Thực hành: ${primaryScenario.titleVi || primaryScenario.title} →`}
                  en={`Practice: ${primaryScenario.titleEn || primaryScenario.title} →`}
                />
              </Link>
            </div>
          )}
        </main>

        <aside className="culture-detail-aside">
          {tocHeadings.length > 0 && (
            <nav className="culture-side-card culture-toc" aria-label={isVi ? 'Mục lục bài viết' : 'On this page'}>
              <h2><BilingualText vi="Mục lục" en="Table of contents"/></h2>
              {tocHeadings.map(item => (
                <a key={item.id} href={`#${item.id}`}>{item.text}</a>
              ))}
            </nav>
          )}

          {related.length > 0 && (
            <section className="culture-side-card">
              <Heading icon={Compass} vi="Bài viết liên quan" en="Related articles" compact/>
              <div className="culture-related-list">
                {related.map(item => (
                  <Link key={item.id} to={generatePath(ROUTES.CULTURE_DETAIL, { id: item.id })}>
                    {item.coverImage && <ContentImage src={item.coverImage} alt={item.title}/>}
                    <div>
                      <small><BilingualText vi={item.categoryNameVi || item.categoryName} en={item.categoryNameEn || item.categoryName}/></small>
                      <strong><BilingualText vi={item.titleVi || item.title} en={item.titleEn || item.title}/></strong>
                      <span><BilingualText vi={item.readTimeVi || item.readTime} en={item.readTimeEn || item.readTime}/></span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {destination && (
            <div className="culture-side-card culture-destination-link-card">
              <Link to={destinationHref} className="inline-flex items-center gap-2 text-sm font-bold text-[#EA580C] hover:underline">
                <MapPin size={15}/>
                <BilingualText
                  vi={`Khám phá ${destination.nameVi || destination.nameEn} →`}
                  en={`Explore ${destination.nameEn || destination.nameVi} →`}
                />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}

// Tiêu đề mục có icon.
function Heading({ icon: Icon, vi, en, compact = false }) {
  return (
    <div className={`culture-section-heading${compact ? ' compact' : ''}`}>
      <Icon/>
      <div><h2><BilingualText vi={vi} en={en}/></h2></div>
    </div>
  );
}
