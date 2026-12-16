/**
 * Trang kho từ vựng (từ điển): tìm kiếm, lọc theo chủ đề/cấp độ/từ loại, lưu vào sổ tay.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { generatePath, Link, useSearchParams } from 'react-router-dom';
import { Search, ArrowUpRight, BookOpen, Brain, Clock3, Layers3, RotateCcw } from 'lucide-react';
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
import { learningPathService } from '@/features/learning/learning-path/api/learningPathService';
import { useLearnerLevel } from '@/shared/context/LearnerLevelContext';
import {
  extractLearningPathLevel,
  nextAutoVocabularyLevel,
  normalizeCefrLevel,
  USER_LEVEL_CHANGED_EVENT,
} from '@/shared/utils/userLevel';
import { dictionaryQuery, definitionOf, matchingMeaning, PART_OF_SPEECH_CODES, partOfSpeechLabel } from '@/features/vocabulary/models/Dictionary';
import '@/features/vocabulary/components/vocabulary.css';
import '@/features/vocabulary/components/dictionary.css';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
// Danh sách chủ đề.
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

const FILTER_STATE_PREFIX = 'hola_vocab_catalog_filter_state:';

function readFilterState(accountKey) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`${FILTER_STATE_PREFIX}${accountKey || 'guest'}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      autoAppliedLevel: normalizeCefrLevel(parsed?.autoAppliedLevel),
      manuallyOverridden: Boolean(parsed?.manuallyOverridden),
    };
  } catch {
    return null;
  }
}

function writeFilterState(accountKey, state) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      `${FILTER_STATE_PREFIX}${accountKey || 'guest'}`,
      JSON.stringify({
        autoAppliedLevel: normalizeCefrLevel(state?.autoAppliedLevel),
        manuallyOverridden: Boolean(state?.manuallyOverridden),
      })
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

// Trang kho từ vựng.
export function VocabularyCatalogPage() {
  // 1. Quản lý ngôn ngữ và từ khóa tìm kiếm
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language).startsWith('vi');
  const { isAuthenticated, user } = useAuth();
  const authUserKey = isAuthenticated ? String(user?.userId ?? user?.id ?? user?.username ?? 'auth') : '';
  const [params, setParams] = useSearchParams();
  const query = dictionaryQuery(params);
  const [keyword, setKeyword] = useState(query.keyword);
  const sharedLevel = useLearnerLevel();
  const [fallbackLevelState, setFallbackLevelState] = useState({
    learnerLevel: null,
    levelLoaded: false,
  });
  const prevAccountRef = useRef(authUserKey || 'guest');
  const initialStored = readFilterState(authUserKey || 'guest');
  const autoAppliedLevelRef = useRef(initialStored?.autoAppliedLevel ?? null);
  const manualFilterRef = useRef(
    initialStored
      ? initialStored.manuallyOverridden
      : Boolean(query.level || query.topic || query.partOfSpeech || query.keyword.trim())
  );

  // Reset per-account filter tracking on login/logout/account switch so previous learner's level never leaks.
  useEffect(() => {
    const nextAccountKey = authUserKey || 'guest';
    const prevAccountKey = prevAccountRef.current;
    const accountChanged = prevAccountKey !== nextAccountKey;
    prevAccountRef.current = nextAccountKey;

    if (accountChanged) {
      const prevAutoLevel = autoAppliedLevelRef.current;
      const wasAutoOnly = Boolean(prevAutoLevel) && !manualFilterRef.current;
      if (wasAutoOnly && query.level === prevAutoLevel) {
        const next = new URLSearchParams(params);
        next.delete('level');
        next.delete('page');
        setParams(next, { replace: true });
      }
      const stored = readFilterState(nextAccountKey);
      autoAppliedLevelRef.current = stored?.autoAppliedLevel ?? null;
      manualFilterRef.current = stored
        ? stored.manuallyOverridden
        : Boolean(
          (!wasAutoOnly && query.level)
          || query.topic
          || query.partOfSpeech
          || query.keyword.trim()
        );
    }
    setFallbackLevelState({ learnerLevel: null, levelLoaded: !isAuthenticated });
  }, [isAuthenticated, authUserKey]);

  // Fallback to learningPathService.me() only when rendered outside MainLayout's LearnerLevelContext.
  useEffect(() => {
    if (sharedLevel.provided) return undefined;
    if (!isAuthenticated) {
      setFallbackLevelState({ learnerLevel: null, levelLoaded: true });
      return undefined;
    }
    let active = true;
    const controller = new AbortController();
    setFallbackLevelState({ learnerLevel: null, levelLoaded: false });
    learningPathService.me({ signal: controller.signal })
      .then((pathData) => {
        if (!active) return;
        setFallbackLevelState({
          learnerLevel: extractLearningPathLevel(pathData),
          levelLoaded: true,
        });
      })
      .catch(() => {
        if (!active) return;
        setFallbackLevelState({
          learnerLevel: normalizeCefrLevel(user?.targetLevel) || normalizeCefrLevel(user?.level) || null,
          levelLoaded: true,
        });
      });
    const handleLevelChanged = (event) => {
      setFallbackLevelState({
        learnerLevel: normalizeCefrLevel(event?.detail?.level),
        levelLoaded: true,
      });
    };
    window.addEventListener(USER_LEVEL_CHANGED_EVENT, handleLevelChanged);
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener(USER_LEVEL_CHANGED_EVENT, handleLevelChanged);
    };
  }, [sharedLevel.provided, isAuthenticated, authUserKey, user?.targetLevel, user?.level]);

  const learnerLevel = isAuthenticated
    ? (sharedLevel.provided ? sharedLevel.learnerLevel : fallbackLevelState.learnerLevel)
    : null;
  const levelReady = !isAuthenticated
    || (sharedLevel.provided ? sharedLevel.levelLoaded : fallbackLevelState.levelLoaded);

  useEffect(() => setKeyword(query.keyword), [query.keyword]);

  const hasActiveFilters = Boolean(query.level || query.topic || query.partOfSpeech);
  const hasAnyFilter = Boolean(query.keyword.trim() || hasActiveFilters);

  // 2. Gọi API tìm kiếm từ vựng (cho phép duyệt toàn bộ từ vựng đã xuất bản khi chưa chọn bộ lọc)
  const resource = useAsyncResource(
    useCallback(
      signal => vocabularyCatalogService.search(query, { signal }),
      [query.keyword, query.level, query.topic, query.partOfSpeech, query.page]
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

  useEffect(() => {
    const hasOtherSearchCriteria = Boolean(query.topic || query.partOfSpeech || query.keyword.trim());
    const decision = nextAutoVocabularyLevel({
      queryLevel: query.level,
      hasOtherSearchCriteria,
      learnerLevel,
      levelReady,
      autoAppliedLevel: autoAppliedLevelRef.current,
      manuallyOverridden: manualFilterRef.current,
    });
    if (!decision.shouldUpdate) return;
    autoAppliedLevelRef.current = decision.nextLevel || null;
    manualFilterRef.current = false;
    writeFilterState(authUserKey || 'guest', {
      autoAppliedLevel: autoAppliedLevelRef.current,
      manuallyOverridden: false,
    });
    const next = new URLSearchParams(params);
    if (decision.nextLevel) next.set('level', decision.nextLevel);
    else next.delete('level');
    next.delete('page');
    setParams(next, { replace: true });
  }, [authUserKey, learnerLevel, levelReady, params, query.keyword, query.level, query.topic, query.partOfSpeech, setParams]);

  // 3. Cập nhật từ khóa và phân trang trên URL
  function filter(key, value) {
    if (key !== 'page') {
      manualFilterRef.current = true;
      autoAppliedLevelRef.current = null;
      writeFilterState(authUserKey || 'guest', {
        autoAppliedLevel: null,
        manuallyOverridden: true,
      });
    }
    const next = new URLSearchParams(params);
    if (value === '' || value == null) next.delete(key);
    else next.set(key, String(value));
    if (key !== 'page') next.delete('page');
    setParams(next);
  }

  function clearFilters() {
    manualFilterRef.current = true;
    autoAppliedLevelRef.current = null;
    writeFilterState(authUserKey || 'guest', {
      autoAppliedLevel: null,
      manuallyOverridden: true,
    });
    setKeyword('');
    const next = new URLSearchParams(params);
    next.delete('keyword');
    next.delete('level');
    next.delete('topic');
    next.delete('partOfSpeech');
    next.delete('page');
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
            {hasAnyFilter && (
              <button
                type="button"
                className="dictionary-reset-filter"
                style={{ gridColumn: '1 / -1', justifySelf: 'start' }}
                onClick={clearFilters}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <BilingualText vi="Xóa bộ lọc" en="Clear filters" />
              </button>
            )}
          </div>
        </div>

        <p className="dictionary-lookup-hint">
          <BilingualText
            vi="Tra theo từ tiếng Việt hoặc nghĩa tiếng Anh đã có trong dữ liệu. Kết quả khớp tên từ được ưu tiên."
            en="Search the Vietnamese words and English meanings in the dictionary. Exact word matches appear first."
          />
        </p>
      </form>

      <section className="dictionary-learning-hub">
        <div className="dictionary-hub-heading">
          <div>
            <p className="eyebrow"><BilingualText vi="HỌC THEO LỘ TRÌNH" en="LEARN WITH YOUR PATH" /></p>
            <h2><BilingualText vi="Từ vựng dành cho bạn" en="Vocabulary for you" /></h2>
            <p>
              <BilingualText vi="Theo dõi từ đang học và ôn lại đúng lúc." en="Follow the words you are learning and review them at the right time." />
              {levelReady && learnerLevel && (!query.level || query.level === learnerLevel) && (
                <span className="dictionary-personalized-reason">
                  {isVi ? ` Đang ưu tiên trình độ ${learnerLevel} của bạn.` : ` Prioritizing your ${learnerLevel} level.`}
                </span>
              )}
              {levelReady && learnerLevel && query.level && query.level !== learnerLevel && (
                <span className="dictionary-personalized-reason">
                  {isVi
                    ? ` Trình độ hiện tại của bạn là ${learnerLevel}. Bạn đang lọc từ vựng trình độ ${query.level}.`
                    : ` Your current level is ${learnerLevel}. You are filtering ${query.level} vocabulary.`}
                </span>
              )}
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

        {summary?.weakTopics?.length > 0 && (
          <div className="dictionary-weak-topics">
            <strong><BilingualText vi="Chủ đề nên ôn thêm:" en="Topics to review:" /></strong>
            {summary.weakTopics.map(topic => <button key={topic} type="button" onClick={() => filter('topic', topic)}>{topicLabel(topic, isVi)}</button>)}
          </div>
        )}
      </section>

      {/* 6. Hiển thị kết quả tìm kiếm */}
      <ResourceState resource={resource}>
        {data => data.content.length ? (
          <>
            <div className="dictionary-results-heading">
              <div>
                <h2>
                  <BilingualText
                    vi={query.keyword ? `Kết quả cho “${query.keyword}”` : hasActiveFilters ? 'Từ vựng theo bộ lọc' : 'Tất cả từ vựng'}
                    en={query.keyword ? `Results for “${query.keyword}”` : hasActiveFilters ? 'Filtered vocabulary' : 'All vocabulary'}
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

                        {levelReady && learnerLevel && item.cefrLevel === learnerLevel && (
                          <p className="dictionary-match-reason">
                            <BilingualText
                              vi={`Phù hợp trình độ ${item.cefrLevel} của bạn.`}
                              en={`Matches your ${item.cefrLevel} level.`}
                            />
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
              description={
                <BilingualText
                  vi="Thử đổi từ khóa tìm kiếm hoặc điều chỉnh bộ lọc trình độ, chủ đề, từ loại."
                  en="Try a different keyword or adjust the level, topic, and part-of-speech filters."
                />
              }
              action={hasAnyFilter ? (
                <button type="button" className="dictionary-reset-filter" onClick={clearFilters}>
                  <RotateCcw size={14} aria-hidden="true" />
                  <BilingualText vi="Xóa bộ lọc" en="Clear filters" />
                </button>
              ) : null}
            />
          )}
        </ResourceState>
    </section>
  );
}
