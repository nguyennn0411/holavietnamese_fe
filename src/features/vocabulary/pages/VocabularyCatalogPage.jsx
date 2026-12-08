
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { generatePath, Link, useSearchParams } from 'react-router-dom';
import { Search, ArrowUpRight, BookOpen, Brain, Clock3, Layers3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { ROUTES } from '@/constants/routes';
import { Pagination, EmptyState } from '@/shared/components/common/Ui';
import { DictionaryAudio, DictionaryAttribution } from '@/features/vocabulary/components/DictionaryElements';
import { SaveVocabularyButton } from '@/features/vocabulary/components/SaveVocabularyButton';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useAuth } from '@/features/auth/context/AuthContext';
import { vocabularyCatalogService } from '@/features/vocabulary/api/vocabularyCatalogService';
import { vocabularyService, VOCABULARY_NOTEBOOK_CHANGED_EVENT } from '@/features/vocabulary/api/vocabularyService';
import { courseService } from '@/features/learning/course/api/courseService';
import { learningService } from '@/features/learning/api/learningService';
import { learnerService } from '@/features/learning/api/learnerService';
import { dictionaryQuery, definitionOf, matchingMeaning, PART_OF_SPEECH_CODES, partOfSpeechLabel } from '@/features/vocabulary/models/Dictionary';
import '@/features/vocabulary/components/vocabulary.css';
import '@/features/vocabulary/components/dictionary.css';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const TOPICS = [
  ['FOOD', 'Ẩm thực', 'Food'], ['TRAVEL', 'Du lịch', 'Travel'],
  ['DAILY_LIFE', 'Đời sống', 'Daily life'], ['WORK', 'Công việc', 'Work'],
  ['FAMILY', 'Gia đình', 'Family'], ['CULTURE', 'Văn hóa', 'Culture'],
  ['HISTORY', 'Lịch sử', 'History'], ['EDUCATION', 'Giáo dục', 'Education'],
  ['TRANSPORTATION', 'Giao thông', 'Transportation'], ['SHOPPING', 'Mua sắm', 'Shopping'],
];
const topicLabel = (value, isVi) => {
  const topic = TOPICS.find(([key]) => key === value);
  return topic ? (isVi ? topic[1] : topic[2]) : value;
};

export function VocabularyCatalogPage() {
  // 1. Quản lý ngôn ngữ và từ khóa tìm kiếm
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language).startsWith('vi');
  const { isAuthenticated, user } = useAuth();
  const authUserKey = isAuthenticated ? String(user?.userId ?? user?.id ?? user?.username ?? 'auth') : '';
  const [params, setParams] = useSearchParams();
  const query = dictionaryQuery(params);
  const [keyword, setKeyword] = useState(query.keyword);
  const appliedDefaultLevel = useRef(false);

  useEffect(() => setKeyword(query.keyword), [query.keyword]);

  const hasSearchCriteria = Boolean(
    query.keyword.trim() || query.level || query.topic || query.partOfSpeech
  );

  // 2. Gọi API tìm kiếm từ vựng
  const resource = useAsyncResource(
    useCallback(
      signal => hasSearchCriteria
        ? vocabularyCatalogService.search(query, { signal })
        : Promise.resolve({ content: [], totalElements: 0, number: 0, totalPages: 0 }),
      [hasSearchCriteria, query.keyword, query.level, query.topic, query.partOfSpeech, query.page]
    )
  );

  // Tai thong ke tu vung rieng de cap nhat nhanh sau moi thao tac luu/bo luu.
  const summaryResource = useAsyncResource(
    useCallback(
      signal => isAuthenticated ? vocabularyService.summary({ signal }) : Promise.resolve(null),
      [isAuthenticated, authUserKey]
    )
  );

  // Tai batch danh sach tu da luu theo tai khoan dang dang nhap, tranh N+1 request.
  const [savedEntries, setSavedEntries] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState(null);
  const [savedReloadTick, setSavedReloadTick] = useState(0);
  const savedEntriesRef = useRef([]);
  const reloadSummaryRef = useRef(summaryResource.reload);
  reloadSummaryRef.current = summaryResource.reload;

  useEffect(() => {
    if (!isAuthenticated) {
      savedEntriesRef.current = [];
      setSavedEntries([]);
      setSavedLoading(false);
      setSavedError(null);
      return undefined;
    }
    const controller = new AbortController();
    setSavedLoading(true);
    setSavedError(null);
    vocabularyService.list({}, { signal: controller.signal })
      .then(entries => {
        if (!controller.signal.aborted) {
          const list = Array.isArray(entries) ? entries : [];
          savedEntriesRef.current = list;
          setSavedEntries(list);
          setSavedLoading(false);
        }
      })
      .catch(error => {
        if (!controller.signal.aborted && error?.name !== 'CanceledError' && error?.code !== 'ERR_CANCELED') {
          setSavedError(error);
          setSavedLoading(false);
        }
      });
    return () => controller.abort();
  }, [isAuthenticated, authUserKey, savedReloadTick]);

  const savedByMasterId = useMemo(() => {
    const map = new Map();
    for (const entry of savedEntries) {
      if (entry?.masterVocabularyId != null) {
        map.set(Number(entry.masterVocabularyId), entry);
      }
    }
    return map;
  }, [savedEntries]);

  const syncSavedEntry = useCallback((entry) => {
    if (!entry || entry.masterVocabularyId == null) return;
    const masterId = Number(entry.masterVocabularyId);
    const current = savedEntriesRef.current;
    const alreadySynced = current.some(
      item => item.id === entry.id && Number(item.masterVocabularyId) === masterId && item.meaning === entry.meaning
    );
    if (alreadySynced) return;
    const next = [
      entry,
      ...current.filter(item => item.id !== entry.id && Number(item.masterVocabularyId) !== masterId),
    ];
    savedEntriesRef.current = next;
    setSavedEntries(next);
    reloadSummaryRef.current();
  }, []);

  const removeSavedEntry = useCallback((removed) => {
    if (!removed) return;
    const current = savedEntriesRef.current;
    const next = current.filter(item => {
      if (removed.id != null && item.id === removed.id) return false;
      if (removed.masterVocabularyId != null && Number(item.masterVocabularyId) === Number(removed.masterVocabularyId)) return false;
      return true;
    });
    if (next.length === current.length) return;
    savedEntriesRef.current = next;
    setSavedEntries(next);
    reloadSummaryRef.current();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleNotebookChanged = (event) => {
      const detail = event?.detail;
      if (!detail) return;
      if ((detail.action === 'add' || detail.action === 'update') && detail.entry) {
        syncSavedEntry(detail.entry);
      } else if (detail.action === 'delete' && detail.id != null) {
        removeSavedEntry({ id: detail.id });
      }
    };
    window.addEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleNotebookChanged);
    return () => window.removeEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleNotebookChanged);
  }, [syncSavedEntry, removeSavedEntry]);

  // Dữ liệu cá nhân hóa chỉ dùng để tóm tắt việc học từ, không thay đổi CEFR.
  const learningHub = useAsyncResource(useCallback(async signal => {
    if (!isAuthenticated) {
      return {
        activeCourse: null,
        lessonVocabulary: [],
        learnerLevel: '',
        coursesUnavailable: false,
      };
    }
    const [coursesResult, profileResult, progressResult] = await Promise.allSettled([
      courseService.myCourses(),
      learnerService.getProfile(),
      learnerService.getProgressData(),
    ]);
    if (signal?.aborted) return null;
    const courses = coursesResult.status === 'fulfilled' ? coursesResult.value : [];
    const profile = profileResult.status === 'fulfilled' ? profileResult.value : null;
    const progress = progressResult.status === 'fulfilled' ? progressResult.value : null;
    const list = Array.isArray(courses) ? courses : (courses?.content || []);
    const activeCourse = list.find(item => item.lastAccessedLessonId)
      || list.find(item => Number(item.progressPercentage) > 0 && Number(item.progressPercentage) < 100)
      || list[0]
      || null;
    let lessonVocabulary = [];
    if (activeCourse?.lastAccessedLessonId) {
      const related = await learningService.relatedContent(activeCourse.lastAccessedLessonId).catch(() => null);
      lessonVocabulary = related?.vocabulary || related?.vocabularies || [];
    }
    // currentLevel trong progress là cấp XP (Lv.1, Lv.2...), không phải CEFR.
    const learnerLevel = progress?.cefrLevel || progress?.assessedLevel
      || activeCourse?.level || profile?.cefrLevel || profile?.targetLevel || '';
    return {
      activeCourse,
      lessonVocabulary,
      learnerLevel,
      coursesUnavailable: coursesResult.status === 'rejected',
    };
  }, [isAuthenticated, authUserKey]));

  useEffect(() => {
    if (query.level || query.topic || query.partOfSpeech || query.keyword.trim()) {
      appliedDefaultLevel.current = true;
      return;
    }
    const level = learningHub.data?.learnerLevel;
    if (appliedDefaultLevel.current || !LEVELS.includes(level)) return;
    appliedDefaultLevel.current = true;
    const next = new URLSearchParams(params);
    next.set('level', level);
    next.delete('page');
    setParams(next, { replace: true });
  }, [learningHub.data?.learnerLevel, params, query.keyword, query.level, query.topic, query.partOfSpeech, setParams]);

  // 3. Cập nhật từ khóa và phân trang trên URL
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value === '' || value == null) next.delete(key);
    else next.set(key, String(value));
    if (key !== 'page') next.delete('page');
    setParams(next);
  }

  const summary = summaryResource.data;
  const summaryUnavailable = !isAuthenticated || Boolean(summaryResource.error && !summaryResource.data);

  return (
    <section className="vocabulary-ui dictionary-page">
      {/* 4. Header giới thiệu từ điển */}
      <header className="dictionary-intro dictionary-intro-framed">
        <div>
          <p className="eyebrow">
            <BilingualText vi="TỪ ĐIỂN TIẾNG VIỆT" en="VIETNAMESE DICTIONARY" />
          </p>
          <h1>
            <BilingualText
              vi={<>Mỗi từ, <em>một cách hiểu.</em></>}
              en={<>Every word, <em>a new understanding.</em></>}
            />
          </h1>
          <p>
            <BilingualText
              vi="Tra từ tiếng Việt hoặc nghĩa tiếng Anh để tìm hiểu nghĩa và cách dùng."
              en="Search a Vietnamese word or its English meaning to discover definitions and usage."
            />
          </p>
          <div className="dictionary-intro-actions"></div>
        </div>

        <div className="dictionary-letter-art" aria-hidden="true">
          <span>ă â ê</span>
          <strong>Tiếng<br />Việt.</strong>
          <span>ô ơ ư đ</span>
        </div>
      </header>

      {/* 5. Form tìm kiếm từ vựng */}
      <form
        className="dictionary-lookup"
        onSubmit={event => {
          event.preventDefault();
          filter('keyword', keyword.trim());
        }}
      >
        <label htmlFor="dictionary-search">
          <BilingualText vi="Bạn muốn tra từ nào?" en="Which word would you like to look up?" />
        </label>

        <div className="dictionary-search-tools">
          <div className="dictionary-search-box">
            <Search size={22} aria-hidden="true" />
            <input
              id="dictionary-search"
              type="search"
              maxLength={200}
              value={keyword}
              onChange={event => setKeyword(event.target.value)}
              placeholder={isVi ? 'Nhập từ tiếng Việt hoặc nghĩa tiếng Anh…' : 'Enter a Vietnamese word or English meaning…'}
              style={{
                border: 'none',
                outline: 'none',
                boxShadow: 'none',
                background: 'transparent',
              }}
            />
            <button>
              <BilingualText vi="Tìm từ" en="Look up" /> <ArrowUpRight size={17} />
            </button>
          </div>

          <div className="dictionary-learning-filters">
            <label>
              <span><BilingualText vi="Trình độ" en="Level" /></span>
              <HolaNativeSelect
                value={query.level}
                aria-label={isVi ? 'Trình độ' : 'Level'}
                onChange={event => filter('level', event.target.value)}
              >
                <option value="">{isVi ? 'Tất cả trình độ' : 'All levels'}</option>
                {LEVELS.map(level => <option key={level} value={level}>{level}</option>)}
              </HolaNativeSelect>
            </label>
            <label>
              <span><BilingualText vi="Chủ đề" en="Topic" /></span>
              <HolaNativeSelect
                value={query.topic}
                aria-label={isVi ? 'Chủ đề' : 'Topic'}
                onChange={event => filter('topic', event.target.value)}
              >
                <option value="">{isVi ? 'Tất cả chủ đề' : 'All topics'}</option>
                {TOPICS.map(([value, vi, en]) => <option key={value} value={value}>{isVi ? vi : en}</option>)}
              </HolaNativeSelect>
            </label>
            <label>
              <span><BilingualText vi="Từ loại" en="Part of speech" /></span>
              <HolaNativeSelect
                value={query.partOfSpeech}
                aria-label={isVi ? 'Từ loại' : 'Part of speech'}
                onChange={event => filter('partOfSpeech', event.target.value)}
              >
                <option value="">{isVi ? 'Tất cả từ loại' : 'All parts of speech'}</option>
                {PART_OF_SPEECH_CODES.map(code => (
                  <option key={code} value={code}>
                    {partOfSpeechLabel(code, isVi ? 'vi' : 'en')}
                  </option>
                ))}
              </HolaNativeSelect>
            </label>
          </div>
        </div>

        <p className="dictionary-lookup-hint">
          <BilingualText
            vi="Tra theo từ tiếng Việt hoặc nghĩa tiếng Anh đã có trong dữ liệu. Kết quả khớp tên từ được ưu tiên."
            en="Search the Vietnamese words and English meanings in the dictionary. Exact word matches appear first."
          />
        </p>
      </form>

      <ResourceState resource={learningHub}>
        {data => (
          <section className="dictionary-learning-hub">
            <div className="dictionary-hub-heading">
              <div>
                <p className="eyebrow"><BilingualText vi="HỌC THEO LỘ TRÌNH" en="LEARN WITH YOUR PATH" /></p>
                <h2><BilingualText vi="Từ vựng dành cho bạn" en="Vocabulary for you" /></h2>
                <p>
                  <BilingualText vi="Theo dõi từ đang học và ôn lại đúng lúc." en="Follow the words you are learning and review them at the right time." />
                  {data.learnerLevel && <span className="dictionary-personalized-reason">{isVi ? ` Đang ưu tiên trình độ ${data.learnerLevel} của bạn.` : ` Prioritizing your ${data.learnerLevel} level.`}</span>}
                </p>
              </div>
              <div className="dictionary-hub-actions">
                <Link className="button secondary" to={ROUTES.VOCABULARY_NOTEBOOK}><BilingualText vi="Sổ tay" en="Notebook" /></Link>
                <Link className="button" to={ROUTES.VOCABULARY_REVIEW}><BilingualText vi="Ôn tập ngay" en="Review now" /> <ArrowUpRight size={16} /></Link>
              </div>
            </div>

            {summaryUnavailable ? (
              <div className="dictionary-hub-warning" role="status">
                <BilingualText vi="Chưa tải được tiến độ ôn từ. Bạn vẫn có thể tra cứu và học từ vựng." en="Review progress is temporarily unavailable. You can still search and learn vocabulary." />
              </div>
            ) : <div className="dictionary-mastery-grid">
              {[
                [Layers3, summary?.newWords ?? 0, 'Từ mới', 'New'],
                [BookOpen, (summary?.learningWords ?? 0) + (summary?.reviewingWords ?? 0), 'Đang học', 'Learning'],
                [Clock3, summary?.dueWords ?? 0, 'Cần ôn', 'Due'],
                [Brain, summary?.masteredWords ?? 0, 'Đã thuộc', 'Mastered'],
              ].map(([Icon, value, vi, en]) => (
                <article key={en}>
                  <Icon size={20} /><strong>{value}</strong><span><BilingualText vi={vi} en={en} /></span>
                </article>
              ))}
              <article className="dictionary-mastery-rate">
                <strong>{summary?.masteryRate ?? 0}%</strong>
                <span><BilingualText vi="Tỷ lệ ghi nhớ" en="Mastery rate" /></span>
              </article>
            </div>}

            {data.activeCourse ? (
              <div className="dictionary-current-course">
                <div>
                  <span><BilingualText vi="TỪ TRONG KHÓA ĐANG HỌC" en="WORDS FROM YOUR CURRENT COURSE" /></span>
                  <h3>{isVi ? (data.activeCourse.titleVi || data.activeCourse.title) : data.activeCourse.title}</h3>
                  <p>{data.activeCourse.level || query.level || 'A1'} · {Number(data.activeCourse.progressPercentage) || 0}% <BilingualText vi="hoàn thành" en="complete" /></p>
                  <small className="dictionary-recommendation-reason"><BilingualText vi="Đề xuất vì đây là khóa học bạn đang theo học." en="Suggested because this is your current course." /></small>
                </div>
                <div className="dictionary-course-words">
                  {data.lessonVocabulary.length ? data.lessonVocabulary.slice(0, 6).map(word => (
                    <Link key={word.id} to={generatePath(ROUTES.VOCABULARY_CATALOG_DETAIL, { id: String(word.id) })}>
                      <strong lang="vi">{word.word}</strong>
                      <small>{word.cefrLevel || data.activeCourse.level}</small>
                    </Link>
                  )) : <p><BilingualText vi="Hãy mở một bài học để xem các từ được biên soạn cho bài đó." en="Open a lesson to see its curated vocabulary." /></p>}
                </div>
                <Link className="dictionary-course-link" to={data.activeCourse.lastAccessedLessonId
                  ? `/courses/${data.activeCourse.courseId || data.activeCourse.id}/lessons/${data.activeCourse.lastAccessedLessonId}`
                  : `/courses/${data.activeCourse.courseId || data.activeCourse.id}`}>
                  <BilingualText vi="Tiếp tục khóa học" en="Continue course" /> <ArrowUpRight size={15} />
                </Link>
              </div>
            ) : data.coursesUnavailable ? (
              <div className="dictionary-current-course dictionary-current-course--empty">
                <BookOpen size={22} /><div><h3><BilingualText vi="Chưa tải được khóa học hiện tại" en="Current course unavailable" /></h3><p><BilingualText vi="Hãy thử tải lại trang sau ít phút." en="Please reload the page in a moment." /></p></div>
              </div>
            ) : (
              <div className="dictionary-current-course dictionary-current-course--empty">
                <BookOpen size={22} />
                <div><h3><BilingualText vi="Chưa có khóa học đang học" en="No active course yet" /></h3><p><BilingualText vi="Chọn một khóa học để nhận danh sách từ phù hợp trình độ." en="Choose a course to receive level-appropriate vocabulary." /></p></div>
                <Link className="button secondary" to={ROUTES.COURSES}><BilingualText vi="Chọn khóa học" en="Choose a course" /></Link>
              </div>
            )}

            {summary?.weakTopics?.length > 0 && (
              <div className="dictionary-weak-topics">
                <strong><BilingualText vi="Chủ đề nên ôn thêm:" en="Topics to review:" /></strong>
                {summary.weakTopics.map(topic => <button key={topic} type="button" onClick={() => filter('topic', topic)}>{topicLabel(topic, isVi)}</button>)}
              </div>
            )}
          </section>
        )}
      </ResourceState>

      {/* 6. Hiển thị kết quả tìm kiếm */}
      {hasSearchCriteria && (
        <ResourceState resource={resource}>
          {data => data.content.length ? (
            <>
              <div className="dictionary-results-heading">
                <div>
                  <h2>
                    <BilingualText
                      vi={query.keyword ? `Kết quả cho “${query.keyword}”` : 'Từ vựng theo bộ lọc'}
                      en={query.keyword ? `Results for “${query.keyword}”` : 'Filtered vocabulary'}
                    />
                  </h2>
                  <p>
                    <BilingualText
                      vi={`${data.totalElements.toLocaleString('vi-VN')} mục từ · Trang ${data.number + 1}/${data.totalPages}`}
                      en={`${data.totalElements.toLocaleString('en-US')} entries · Page ${data.number + 1}/${data.totalPages}`}
                    />
                  </p>
                </div>
              </div>

              {isAuthenticated && savedError && (
                <div className="dictionary-hub-warning dictionary-saved-warning" role="alert">
                  <span>
                    <BilingualText
                      vi="Chưa tải được trạng thái từ đã lưu. Vui lòng thử lại để lưu hoặc bỏ lưu từ."
                      en="Could not load saved word status. Please try again to save or remove words."
                    />
                  </span>
                  <button type="button" className="secondary" onClick={() => setSavedReloadTick(value => value + 1)}>
                    <BilingualText vi="Thử lại" en="Try again" />
                  </button>
                </div>
              )}

              {/* 7. Danh sách từ vựng */}
              <div className="dictionary-entry-grid-container">
                <div className="dictionary-entry-grid">
                  {data.content.map(item => {
                    const meaning = matchingMeaning(item, query.keyword);
                    const href = generatePath(ROUTES.VOCABULARY_CATALOG_DETAIL, { id: String(item.id) });
                    const selectedEntry = { ...item, meanings: meaning ? [meaning] : (item.meanings || []) };
                    const savedEntry = savedByMasterId.get(Number(item.id)) ?? null;

                    return (
                      <article className="dictionary-entry" key={item.id}>
                        <div className="dictionary-entry-top">
                          <div className="dictionary-entry-badges">
                            <span className="dictionary-pos">
                              {partOfSpeechLabel(item.partOfSpeech, isVi ? 'vi' : 'en')}
                            </span>
                            {item.cefrLevel && <span className="dictionary-level-badge">{item.cefrLevel}</span>}
                            {item.topic && <span className="dictionary-topic-badge">{topicLabel(item.topic, isVi)}</span>}
                          </div>
                          <SaveVocabularyButton
                            compact
                            entry={selectedEntry}
                            initialSavedEntry={savedEntry}
                            checking={isAuthenticated && savedLoading}
                            checkError={isAuthenticated ? savedError : null}
                            onSaved={syncSavedEntry}
                            onDeleted={removeSavedEntry}
                          />
                        </div>

                        <h3 lang="vi">
                          <Link to={href} state={{ dictionarySearch: params.toString() }}>
                            {item.word}
                          </Link>
                        </h3>

                        {item.pronunciation && <p className="dictionary-ipa">{item.pronunciation}</p>}

                        <p className="dictionary-definition-preview" lang={isVi ? 'vi' : 'en'}>
                          {definitionOf(meaning, isVi ? 'vi' : 'en')}
                        </p>

                        {(item.cefrLevel === learningHub.data?.learnerLevel || item.cefrLevel === query.level) && (
                          <p className="dictionary-match-reason">
                            <BilingualText vi={`Phù hợp trình độ ${item.cefrLevel}.`} en={`Matches level ${item.cefrLevel}.`} />
                          </p>
                        )}

                        {isVi && meaning?.definitionVi && meaning.translationEn && (
                          <p className="dictionary-english" lang="en">{meaning.translationEn}</p>
                        )}
                        {!isVi && meaning?.definitionVi && (
                          <p className="dictionary-english" lang="vi"><span>VI</span> {meaning.definitionVi}</p>
                        )}

                        <DictionaryAudio entry={item} />

                        <div className="dictionary-entry-bottom">
                          <span>
                            <BilingualText
                              vi={`${item.meanings?.length || 0} nghĩa`}
                              en={`${item.meanings?.length || 0} meanings`}
                            />
                          </span>
                          <Link to={href} state={{ dictionarySearch: params.toString() }}>
                            <BilingualText vi="Tra chi tiết" en="View entry" /> <ArrowUpRight size={15} />
                          </Link>
                        </div>

                        <DictionaryAttribution source={item.source} compact />
                      </article>
                    );
                  })}
                </div>
              </div>

              {/* 8. Phân trang */}
              <Pagination page={data.number} totalPages={data.totalPages} onChange={page => filter('page', page)} />
            </>
          ) : (
            /* 9. Không tìm thấy từ vựng */
            <EmptyState
              title={<BilingualText vi="Chưa có mục từ phù hợp" en="No matching entries" />}
              description={<BilingualText vi="Thử từ tiếng Việt hoặc nghĩa tiếng Anh khác." en="Try another Vietnamese word or English meaning." />}
            />
          )}
        </ResourceState>
      )}
    </section>
  );
}
