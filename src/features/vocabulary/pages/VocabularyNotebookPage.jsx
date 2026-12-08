import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock3,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useVocabularyOptions, useVocabularyPage } from '@/features/vocabulary/hooks/useVocabulary';
import { vocabularyService, VOCABULARY_NOTEBOOK_CHANGED_EVENT } from '@/features/vocabulary/api/vocabularyService';
import { VocabularyDeleteModal } from '@/features/vocabulary/components/VocabularyDeleteModal';
import { VocabularyCard } from '@/features/vocabulary/components/VocabularyCard';
import { VocabularyForm } from '@/features/vocabulary/components/VocabularyForm';
import { VocabularySearch } from '@/features/vocabulary/components/VocabularySearch';
import { VocabularyFilter } from '@/features/vocabulary/components/VocabularyFilter';
import { ROUTES } from '@/constants/routes';
import '@/features/vocabulary/components/vocabulary.css';

const PAGE_SIZE = 20;
const SCROLL_STORAGE_KEY = 'hola:notebook-scroll';

function readPositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num >= 0 ? num : 0;
}

function saveScrollSnapshot(searchKey) {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(
      SCROLL_STORAGE_KEY,
      JSON.stringify({
        search: searchKey || '',
        windowY: window.scrollY || 0,
        mainY: document.getElementById('main-content')?.scrollTop || 0,
      }),
    );
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function VocabularyNotebookPage() {
  const label = useBilingualLabel();
  const location = useLocation();
  const [params, setParams] = useSearchParams();

  const search = params.get('search') || '';
  const courseId = params.get('courseId') || '';
  const lessonId = params.get('lessonId') || '';
  const page = readPositiveInt(params.get('page'));

  const [searchInput, setSearchInput] = useState(search);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [statusMessage, setStatusMessage] = useState(location.state?.vocabularyMessage || '');

  // Dong bo input tim kiem khi URL thay doi tu Reset/Back ma khong ghi de luc nguoi dung dang go.
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Debounce 250ms tim kiem va reset trang ve 0 chi khi tu khoa thay doi thuc su.
  useEffect(() => {
    const nextSearch = searchInput.trim();
    if (nextSearch === search) return undefined;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params);
      if (nextSearch) next.set('search', nextSearch);
      else next.delete('search');
      next.delete('page');
      setParams(next, { replace: true });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, search, params, setParams]);

  const resource = useVocabularyPage({ search, courseId, lessonId, page, size: PAGE_SIZE, debounceMs: 0 });
  const options = useVocabularyOptions();
  const summaryResource = useAsyncResource(
    useCallback(signal => vocabularyService.summary({ signal }), []),
  );

  const reloadAllRef = useRef(null);
  const pageStateRef = useRef({ page, countOnPage: 0 });
  pageStateRef.current = {
    page,
    countOnPage: resource.data?.content?.length ?? 0,
  };

  const applyFilterUpdates = useCallback((updates, resetPage = true, replace = false) => {
    const next = new URLSearchParams(params);
    for (const [key, val] of Object.entries(updates)) {
      if (val === '' || val == null) next.delete(key);
      else next.set(key, String(val));
    }
    if (resetPage) next.delete('page');
    setParams(next, { replace });
  }, [params, setParams]);

  const setCourseId = (nextCourseId) => {
    applyFilterUpdates({ courseId: nextCourseId, lessonId: '' }, true);
  };

  const setLessonId = (nextLessonId) => {
    applyFilterUpdates({ lessonId: nextLessonId }, true);
  };

  const setPage = (nextPageOrUpdater) => {
    const target = typeof nextPageOrUpdater === 'function' ? nextPageOrUpdater(page) : nextPageOrUpdater;
    const safePage = Math.max(0, Number(target) || 0);
    applyFilterUpdates({ page: safePage > 0 ? String(safePage) : '' }, false);
  };

  const resetFilters = () => {
    setSearchInput('');
    const next = new URLSearchParams();
    setParams(next);
  };

  // Chong trung reload khi su kien va callback cung kich hoat trong mot thao tac.
  const reloadTokenRef = useRef(0);
  const triggerSyncReload = useCallback((action) => {
    const token = ++reloadTokenRef.current;
    queueMicrotask(() => {
      if (token !== reloadTokenRef.current) return;
      summaryResource.reload();
      const { page: currentPage, countOnPage } = pageStateRef.current;
      if (action === 'delete' && countOnPage <= 1 && currentPage > 0) {
        applyFilterUpdates({ page: currentPage - 1 > 0 ? String(currentPage - 1) : '' }, false, true);
      } else {
        resource.reload();
      }
    });
  }, [summaryResource, resource, applyFilterUpdates]);

  reloadAllRef.current = triggerSyncReload;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleChanged = (event) => {
      const action = event?.detail?.action || 'update';
      reloadAllRef.current?.(action);
    };
    window.addEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleChanged);
    return () => window.removeEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleChanged);
  }, []);

  // Tu dong lui ve trang hop le neu muc cuoi cung cua trang hien tai vua bi xoa.
  useEffect(() => {
    const data = resource.data;
    if (!data) return;
    if (data.content?.length === 0 && page > 0 && data.totalPages > 0 && page >= data.totalPages) {
      const targetPage = data.totalPages - 1;
      applyFilterUpdates({ page: targetPage > 0 ? String(targetPage) : '' }, false, true);
    }
  }, [resource.data, page, applyFilterUpdates]);

  // Khoi phuc vi tri cuon sau khi dong modal chi tiet.
  const restoredForSearchRef = useRef(false);
  useLayoutEffect(() => {
    if (restoredForSearchRef.current || !resource.data) return;
    let snapshot = location.state?.restoreScroll || null;
    if (!snapshot && typeof sessionStorage !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(SCROLL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.search === (location.search || '')) {
            snapshot = parsed;
          }
          sessionStorage.removeItem(SCROLL_STORAGE_KEY);
        }
      } catch {
        // Ignore storage read errors cleanly.
      }
    }
    if (!snapshot) return;
    restoredForSearchRef.current = true;
    const windowY = Number(snapshot.windowY) || 0;
    const mainY = Number(snapshot.mainY) || 0;
    requestAnimationFrame(() => {
      window.scrollTo({ top: windowY, left: 0, behavior: 'instant' });
      document.getElementById('main-content')?.scrollTo({ top: mainY, left: 0, behavior: 'instant' });
    });
  }, [resource.data, location.state, location.search]);

  const summary = summaryResource.data;
  const summaryUnavailable = Boolean(summaryResource.error && !summary);
  const summaryLoading = summaryResource.loading && !summary;
  const totalSavedCount = summary
    ? (summary.totalWords != null
      ? Number(summary.totalWords)
      : Number(summary.newWords ?? 0)
        + Number(summary.learningWords ?? 0)
        + Number(summary.reviewingWords ?? 0)
        + Number(summary.masteredWords ?? 0))
    : null;
  const learningCount = summary
    ? Number(summary.learningWords ?? 0) + Number(summary.reviewingWords ?? 0)
    : null;

  const hasActiveFilters = Boolean(searchInput.trim() || search.trim() || courseId || lessonId);

  return (
    <section className="vocabulary-page vocabulary-ui vocabulary-notebook-page">
      {/* 1. Header gon gang, dong nhat */}
      <header className="vn-nb-header">
        <div className="vn-nb-header__nav">
          <Link className="vn-nb-back-link" to={ROUTES.VOCABULARY}>
            <ArrowLeft size={15} aria-hidden="true" />
            <BilingualText vi="Kho từ vựng" en="Vocabulary dictionary" />
          </Link>
          <span className="vn-nb-nav-sep" aria-hidden="true">/</span>
          <Link className="vn-nb-secondary-link" to={`${ROUTES.MY_LEARNING}?tab=vocabulary`}>
            <BilingualText vi="Góc học tập" en="My learning" />
          </Link>
        </div>

        <div className="vn-nb-header__main">
          <div className="vn-nb-header__copy">
            <h1><BilingualText vi="Sổ tay từ vựng" en="Vocabulary notebook" /></h1>
            <p className="vn-nb-subtitle">
              <BilingualText
                vi="Lưu giữ từ mới, ôn tập và ghi nhớ mỗi ngày."
                en="Save new words, review, and remember every day."
              />
            </p>
          </div>
          <div className="actions vn-nb-header__actions">
            <button type="button" className="secondary vn-nb-add-btn" onClick={() => setEditing({})}>
              <Plus size={16} aria-hidden="true" />
              <BilingualText vi="Thêm từ" en="Add word" />
            </button>
            <Link to={ROUTES.VOCABULARY_REVIEW} className="button vn-nb-review-btn">
              <RotateCcw size={15} aria-hidden="true" />
              <BilingualText vi="Ôn tập ngay" en="Review now" />
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Bon card thong ke tong quan SRS */}
      <section className="vn-nb-stats-section" aria-label={label('Thống kê sổ tay từ vựng', 'Vocabulary notebook summary')}>
        {summaryUnavailable ? (
          <div className="vn-nb-stats-error" role="alert">
            <span>
              <BilingualText
                vi="Chưa thể tải thống kê ghi nhớ lúc này. Dữ liệu từ vựng bên dưới vẫn hoạt động bình thường."
                en="Could not load mastery statistics right now. Your saved vocabulary list remains available below."
              />
            </span>
            <button type="button" className="secondary" onClick={summaryResource.reload}>
              <BilingualText vi="Thử lại" en="Try again" />
            </button>
          </div>
        ) : (
          <div className="vn-nb-stats-grid">
            <article className="vn-nb-stat-card">
              <div className="vn-nb-stat-icon is-total">
                <Bookmark size={18} aria-hidden="true" />
              </div>
              <div className="vn-nb-stat-body">
                <span><BilingualText vi="Tổng số từ đã lưu" en="Total saved" /></span>
                <strong>{summaryLoading ? '—' : totalSavedCount}</strong>
                {!summaryLoading && summary && (
                  <small>
                    <BilingualText
                      vi={`${summary.newWords ?? 0} từ mới chưa ôn`}
                      en={`${summary.newWords ?? 0} new words`}
                    />
                  </small>
                )}
              </div>
            </article>

            <article className="vn-nb-stat-card is-due">
              <div className="vn-nb-stat-icon is-due">
                <Clock3 size={18} aria-hidden="true" />
              </div>
              <div className="vn-nb-stat-body">
                <span><BilingualText vi="Cần ôn hôm nay" en="Due today" /></span>
                <strong>{summaryLoading ? '—' : (summary?.dueWords ?? 0)}</strong>
                <small>
                  <BilingualText
                    vi="Bao gồm từ mới & từ đến hạn"
                    en="Includes new & due entries"
                  />
                </small>
              </div>
            </article>

            <article className="vn-nb-stat-card">
              <div className="vn-nb-stat-icon is-learning">
                <BookOpen size={18} aria-hidden="true" />
              </div>
              <div className="vn-nb-stat-body">
                <span><BilingualText vi="Đang học" en="Learning" /></span>
                <strong>{summaryLoading ? '—' : learningCount}</strong>
                {!summaryLoading && summary && (
                  <small>
                    <BilingualText
                      vi={`Đang ôn: ${summary.reviewingWords ?? 0}`}
                      en={`Reviewing: ${summary.reviewingWords ?? 0}`}
                    />
                  </small>
                )}
              </div>
            </article>

            <article className="vn-nb-stat-card">
              <div className="vn-nb-stat-icon is-mastered">
                <Brain size={18} aria-hidden="true" />
              </div>
              <div className="vn-nb-stat-body">
                <span><BilingualText vi="Đã thuộc" en="Mastered" /></span>
                <strong>{summaryLoading ? '—' : (summary?.masteredWords ?? 0)}</strong>
                {!summaryLoading && summary?.masteryRate != null && (
                  <small>
                    <BilingualText
                      vi={`Tỷ lệ ghi nhớ ${summary.masteryRate}%`}
                      en={`${summary.masteryRate}% mastery rate`}
                    />
                  </small>
                )}
              </div>
            </article>
          </div>
        )}
      </section>

      {/* 3. Thanh tim kiem & bo loc: O tim kiem -> Khoa hoc -> Bai hoc -> Dat lai */}
      <div className="filters vn-nb-toolbar" role="search" aria-label={label('Tìm kiếm và lọc sổ tay', 'Search and filter notebook')}>
        <VocabularySearch value={searchInput} onChange={setSearchInput} />
        <VocabularyFilter
          courses={options.data?.courses || []}
          lessons={options.data?.lessons || []}
          courseId={courseId}
          lessonId={lessonId}
          onCourseChange={setCourseId}
          onLessonChange={setLessonId}
        />
        <button
          type="button"
          className="secondary vn-nb-reset-btn"
          disabled={!hasActiveFilters}
          onClick={resetFilters}
        >
          <BilingualText vi="Đặt lại" en="Reset" />
        </button>
      </div>

      {options.error && (
        <div className="vn-nb-inline-error" role="alert">
          <span><BilingualText vi="Không thể tải bộ lọc khóa học và bài học." en="Could not load course and lesson filters." /></span>
          <button type="button" className="secondary" onClick={options.reload}>
            <BilingualText vi="Thử lại" en="Try again" />
          </button>
        </div>
      )}

      {statusMessage && (
        <div className="vn-nb-status-banner" role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span><BilingualText>{statusMessage}</BilingualText></span>
        </div>
      )}

      {/* 4. Danh sach tu vựng 2 cot */}
      <ResourceState resource={resource}>
        {result => result.content.length ? (
          <>
            <div className="vocabulary-results-heading vn-nb-results-heading">
              <strong>
                <BilingualText
                  vi={hasActiveFilters ? 'Kết quả phù hợp' : 'Những từ bạn đã lưu'}
                  en={hasActiveFilters ? 'Matching entries' : 'Your saved words'}
                />
              </strong>
              <span>
                {result.totalElements}{' '}
                <BilingualText vi="từ" en="words" />
              </span>
            </div>

            <div className="card-grid vn-nb-card-grid">
              {result.content.map(entry => (
                <VocabularyCard
                  key={entry.id}
                  entry={entry}
                  onEdit={setEditing}
                  onDelete={setDeleting}
                  onBeforeOpenDetail={() => saveScrollSnapshot(location.search)}
                />
              ))}
            </div>

            <div className="actions vn-nb-pagination">
              <button type="button" className="secondary" disabled={result.first} onClick={() => setPage(v => v - 1)}>
                <BilingualText vi="← Trang trước" en="← Previous" />
              </button>
              <span className="vn-nb-page-indicator">
                <BilingualText
                  vi={`Trang ${result.number + 1} / ${Math.max(result.totalPages, 1)}`}
                  en={`Page ${result.number + 1} / ${Math.max(result.totalPages, 1)}`}
                />
              </span>
              <button type="button" className="secondary" disabled={result.last} onClick={() => setPage(v => v + 1)}>
                <BilingualText vi="Trang sau →" en="Next →" />
              </button>
            </div>
          </>
        ) : (
          <div className="state vn-nb-empty-state">
            <h2>
              <BilingualText
                vi={hasActiveFilters ? 'Không tìm thấy từ phù hợp' : 'Sổ tay của bạn chưa có từ nào'}
                en={hasActiveFilters ? 'No matching words found' : 'Your vocabulary notebook is empty'}
              />
            </h2>
            <p>
              <BilingualText
                vi={hasActiveFilters
                  ? 'Thử thay đổi từ khóa, khóa học hoặc nhấn Đặt lại để xem toàn bộ từ đã lưu.'
                  : 'Hãy thêm từ đầu tiên tại đây hoặc lưu từ mới ngay khi tra từ điển và học bài.'}
                en={hasActiveFilters
                  ? 'Try adjusting your keyword, course filter, or reset filters to see all saved words.'
                  : 'Add your first word here or save new words from the dictionary and lessons.'}
              />
            </p>
            <div className="actions" style={{ marginTop: 14 }}>
              {hasActiveFilters ? (
                <button type="button" className="secondary" onClick={resetFilters}>
                  <BilingualText vi="Đặt lại bộ lọc" en="Reset filters" />
                </button>
              ) : (
                <button type="button" onClick={() => setEditing({})}>
                  <Plus size={15} aria-hidden="true" />
                  <BilingualText vi="Thêm từ đầu tiên" en="Add first word" />
                </button>
              )}
            </div>
          </div>
        )}
      </ResourceState>

      {editing && (
        <VocabularyForm
          entry={editing.id ? editing : null}
          lessons={options.data?.lessons || []}
          lessonOptions={options}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            const msg = label('Đã lưu từ vựng vào sổ tay.', 'Saved vocabulary word to notebook.');
            setStatusMessage(msg);
            toast.success(msg);
            triggerSyncReload('update');
          }}
        />
      )}

      {deleting && (
        <VocabularyDeleteModal
          entry={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            const msg = label('Đã xóa từ vựng khỏi sổ tay.', 'Removed word from notebook.');
            setStatusMessage(msg);
            toast.success(msg);
            triggerSyncReload('delete');
          }}
        />
      )}
    </section>
  );
}
