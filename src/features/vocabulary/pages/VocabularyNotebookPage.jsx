/**
 * Trang sổ tay từ vựng: tìm kiếm, lọc, phân trang, thêm/sửa/xóa, vào ôn tập.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock3,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { BilingualText, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { EmptyState, Pagination } from '@/shared/components/common/Ui';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useVocabularyOptions, useVocabularyPage } from '@/features/vocabulary/hooks/useVocabulary';
import { vocabularyService, VOCABULARY_NOTEBOOK_CHANGED_EVENT } from '@/features/vocabulary/api/vocabularyService';
import { VocabularyDeleteModal } from '@/features/vocabulary/components/VocabularyDeleteModal';
import { VocabularyCard } from '@/features/vocabulary/components/VocabularyCard';
import { VocabularyForm } from '@/features/vocabulary/components/VocabularyForm';
import { VocabularySearch } from '@/features/vocabulary/components/VocabularySearch';
import { VocabularyFilter } from '@/features/vocabulary/components/VocabularyFilter';
import { VocabularyNotebookDetailModal } from '@/features/vocabulary/pages/VocabularyNotebookDetailPage';
import { ROUTES } from '@/constants/routes';
import '@/features/vocabulary/components/dictionary.css';
import '@/features/vocabulary/components/vocabulary-notebook.css';

const PAGE_SIZE = 20;

// Đọc số nguyên dương từ URL.
function readPositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num >= 0 ? num : 0;
}

// Trang sổ tay.
export function VocabularyNotebookPage() {
  const label = useBilingualLabel();
  const textLanguage = useTextLanguage();
  const isVi = textLanguage === 'vi';
  const { id: routeId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const search = params.get('search') || '';
  const courseId = params.get('courseId') || '';
  const lessonId = params.get('lessonId') || '';
  const page = readPositiveInt(params.get('page'));

  const [searchInput, setSearchInput] = useState(search);
  // Single active modal state machine: 'ADD' | 'EDIT' | 'DELETE' | null (when null & routeId -> 'DETAIL')
  const [modalState, setModalState] = useState(null);
  const [entryOverrides, setEntryOverrides] = useState({});
  const [statusMessage, setStatusMessage] = useState(location.state?.vocabularyMessage || '');

  // Dong bo input tim kiem khi URL thay doi tu Reset/Back ma khong ghi de luc nguoi dung dang go.
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Huy modal con neu nguoi dung bam Back thoat khoi URL chi tiet.
  useEffect(() => {
    if (!routeId) {
      setModalState(prev => (prev?.returnToDetailId ? null : prev));
    }
  }, [routeId]);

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
    setParams(new URLSearchParams());
  };

  // Chong trung reload khi thao tac them/sua/xoa phat su kien dong bo VOCABULARY_NOTEBOOK_CHANGED_EVENT.
  const reloadRef = useRef(null);
  const lastSyncRef = useRef({ key: '', ts: 0 });
  const syncAfterChange = useCallback((detail) => {
    const action = detail?.action || 'update';
    const targetId = detail?.entry?.id ?? detail?.id ?? '';
    const key = `${action}:${targetId}`;
    const now = Date.now();
    if (lastSyncRef.current.key === key && now - lastSyncRef.current.ts < 200) {
      return;
    }
    lastSyncRef.current = { key, ts: now };

    if ((action === 'update' || action === 'add') && detail?.entry?.id != null) {
      setEntryOverrides(prev => ({ ...prev, [detail.entry.id]: detail.entry }));
    } else if (action === 'delete' && detail?.id != null) {
      setEntryOverrides(prev => {
        if (!(detail.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[detail.id];
        return copy;
      });
    }

    summaryResource.reload();
    const { page: currentPage, countOnPage } = pageStateRef.current;
    if (action === 'delete' && countOnPage <= 1 && currentPage > 0) {
      applyFilterUpdates({ page: currentPage - 1 > 0 ? String(currentPage - 1) : '' }, false, true);
    } else {
      resource.reload();
    }
  }, [summaryResource, resource, applyFilterUpdates]);

  reloadRef.current = syncAfterChange;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleChanged = (event) => {
      reloadRef.current?.(event?.detail);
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

  const closeDetailRoute = useCallback((replace = false) => {
    navigate(`${ROUTES.VOCABULARY_NOTEBOOK}${location.search || ''}`, { replace });
  }, [navigate, location.search]);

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

  const visibleEntries = (resource.data?.content || []).map(item => entryOverrides[item.id] ?? item);
  const cachedDetailEntry = routeId
    ? (entryOverrides[routeId]
      || visibleEntries.find(item => String(item.id) === String(routeId))
      || (location.state?.entry && String(location.state.entry.id) === String(routeId) ? location.state.entry : null))
    : null;

  // Quan ly duy nhat 1 modal dang hoat dong tai mot thoi diem: DETAIL | ADD | EDIT | DELETE
  const activeModalType = modalState?.type || (routeId ? 'DETAIL' : null);

  return (
    <section className="vocabulary-ui dictionary-page vocabulary-notebook-page">
      {/* 1. Header ke thua .dictionary-intro .dictionary-intro-framed cua Catalog */}
      <header className="dictionary-intro dictionary-intro-framed dictionary-intro--notebook">
        <div>
          <p className="eyebrow">
            <BilingualText vi="SỔ TAY TỪ VỰNG" en="VOCABULARY NOTEBOOK" />
          </p>
          <h1>
            <BilingualText
              vi={<>Sổ tay <em>từ vựng.</em></>}
              en={<>Vocabulary <em>notebook.</em></>}
            />
          </h1>
          <p>
            <BilingualText
              vi="Lưu giữ từ mới, ôn tập ngắt quãng và ghi nhớ từ vựng mỗi ngày."
              en="Save new words, review with spaced repetition, and remember vocabulary every day."
            />
          </p>
          <div className="dictionary-intro-actions">
            <Link className="button secondary" to={ROUTES.VOCABULARY}>
              <ArrowLeft size={15} aria-hidden="true" />
              <BilingualText vi="Kho từ vựng" en="Dictionary" />
            </Link>
            <button type="button" className="secondary vocab-action-btn" onClick={() => setModalState({ type: 'ADD' })}>
              <Plus size={15} aria-hidden="true" />
              <BilingualText vi="Thêm từ" en="Add word" />
            </button>
            <Link className="button" to={ROUTES.VOCABULARY_REVIEW}>
              <BilingualText vi="Ôn tập ngay" en="Review now" />
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Thong ke tu vung dong bo .dictionary-learning-hub & .dictionary-mastery-grid */}
      <section className="dictionary-learning-hub" aria-label={label('Thống kê sổ tay từ vựng', 'Vocabulary notebook summary')}>
        <div className="dictionary-hub-heading">
          <div>
            <p className="eyebrow"><BilingualText vi="TIẾN ĐỘ GHI NHỚ" en="MEMORY PROGRESS" /></p>
            <h2><BilingualText vi="Từ vựng trong sổ tay" en="Vocabulary in your notebook" /></h2>
            <p>
              <BilingualText
                vi="Theo dõi số từ đã lưu và ôn lại đúng lúc theo lịch nhắc SRS."
                en="Track your saved words and review them at the right time."
              />
            </p>
          </div>
        </div>

        {summaryUnavailable ? (
          <div className="dictionary-hub-warning dictionary-saved-warning" role="alert">
            <span>
              <BilingualText
                vi="Chưa thể tải thống kê ghi nhớ lúc này. Dữ liệu từ vựng bên dưới vẫn hoạt động bình thường."
                en="Could not load mastery statistics right now. Your saved vocabulary list remains available below."
              />
            </span>
            <button type="button" className="secondary vocab-action-btn" onClick={summaryResource.reload}>
              <BilingualText vi="Thử lại" en="Try again" />
            </button>
          </div>
        ) : (
          <div className="dictionary-mastery-grid">
            <article>
              <Bookmark size={20} aria-hidden="true" />
              <strong>{summaryLoading ? '—' : totalSavedCount}</strong>
              <span><BilingualText vi="Tổng số từ đã lưu" en="Saved words" /></span>
            </article>
            <article>
              <Clock3 size={20} aria-hidden="true" />
              <strong>{summaryLoading ? '—' : (summary?.dueWords ?? 0)}</strong>
              <span><BilingualText vi="Cần ôn hôm nay" en="Due today" /></span>
            </article>
            <article>
              <BookOpen size={20} aria-hidden="true" />
              <strong>{summaryLoading ? '—' : learningCount}</strong>
              <span><BilingualText vi="Đang học" en="Learning" /></span>
            </article>
            <article>
              <Brain size={20} aria-hidden="true" />
              <strong>{summaryLoading ? '—' : (summary?.masteredWords ?? 0)}</strong>
              <span><BilingualText vi="Đã thuộc" en="Mastered" /></span>
            </article>
            <article className="dictionary-mastery-rate">
              <strong>{summaryLoading ? '—' : `${summary?.masteryRate ?? 0}%`}</strong>
              <span><BilingualText vi="Tỷ lệ ghi nhớ" en="Mastery rate" /></span>
            </article>
          </div>
        )}
      </section>

      {/* 3. Thanh tim kiem & bo loc ke thua .dictionary-lookup cua Catalog */}
      <div className="dictionary-lookup" role="search" aria-label={label('Tìm kiếm và lọc sổ tay', 'Search and filter notebook')}>
        <label htmlFor="vn-nb-search-input">
          <BilingualText vi="Bạn muốn tìm từ nào trong sổ tay?" en="Which saved word are you looking for?" />
        </label>
        <div className="dictionary-search-tools">
          <VocabularySearch value={searchInput} onChange={setSearchInput} />
          <div className="dictionary-learning-filters dictionary-learning-filters--notebook">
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
              className="secondary vocab-action-btn dictionary-reset-filter"
              disabled={!hasActiveFilters}
              onClick={resetFilters}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <BilingualText vi="Đặt lại" en="Reset" />
            </button>
          </div>
        </div>
      </div>

      {options.error && (
        <div className="dictionary-hub-warning dictionary-saved-warning" role="alert">
          <span><BilingualText vi="Không thể tải bộ lọc khóa học và bài học." en="Could not load course and lesson filters." /></span>
          <button type="button" className="secondary vocab-action-btn" onClick={options.reload}>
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

      {/* 4. Danh sach tu vung dùng chung .dictionary-entry-grid-container & .dictionary-entry-grid */}
      <ResourceState resource={resource}>
        {result => visibleEntries.length ? (
          <>
            <div className="dictionary-results-heading">
              <div>
                <h2>
                  <BilingualText
                    vi={hasActiveFilters ? 'Kết quả phù hợp' : 'Những từ bạn đã lưu'}
                    en={hasActiveFilters ? 'Matching entries' : 'Your saved words'}
                  />
                </h2>
                <p>
                  <BilingualText
                    vi={`${result.totalElements.toLocaleString('vi-VN')} mục từ · Trang ${result.number + 1}/${Math.max(result.totalPages, 1)}`}
                    en={`${result.totalElements.toLocaleString('en-US')} ${isVi ? 'entries' : 'words'} · Page ${result.number + 1}/${Math.max(result.totalPages, 1)}`}
                  />
                </p>
              </div>
            </div>

            <div className="dictionary-entry-grid-container">
              <div className="dictionary-entry-grid">
                {visibleEntries.map(entry => (
                  <VocabularyCard
                    key={entry.id}
                    entry={entry}
                    onEdit={target => setModalState({ type: 'EDIT', entry: target, returnToDetailId: null })}
                    onDelete={target => setModalState({ type: 'DELETE', entry: target, returnToDetailId: null })}
                  />
                ))}
              </div>
            </div>

            {/* 5. Phan trang dong bo Catalog */}
            <Pagination
              page={result.number}
              totalPages={result.totalPages}
              onChange={nextPage => setPage(nextPage)}
            />
          </>
        ) : (
          <EmptyState
            title={
              <BilingualText
                vi={hasActiveFilters ? 'Không tìm thấy từ phù hợp' : 'Sổ tay của bạn chưa có từ nào'}
                en={hasActiveFilters ? 'No matching words found' : 'Your vocabulary notebook is empty'}
              />
            }
            description={
              <BilingualText
                vi={hasActiveFilters
                  ? 'Thử thay đổi từ khóa, khóa học hoặc nhấn Đặt lại để xem toàn bộ từ đã lưu.'
                  : 'Hãy thêm từ đầu tiên tại đây hoặc lưu từ mới ngay khi tra từ điển và học bài.'}
                en={hasActiveFilters
                  ? 'Try adjusting your keyword, course filter, or reset filters to see all saved words.'
                  : 'Add your first word here or save new words from the dictionary and lessons.'}
              />
            }
          >
            {hasActiveFilters ? (
              <button type="button" className="secondary vocab-action-btn" onClick={resetFilters}>
                <BilingualText vi="Đặt lại bộ lọc" en="Reset filters" />
              </button>
            ) : (
              <button type="button" className="vocab-action-btn notebook-empty-cta" onClick={() => setModalState({ type: 'ADD' })}>
                <Plus size={15} aria-hidden="true" />
                <BilingualText vi="Thêm từ đầu tiên" en="Add first word" />
              </button>
            )}
          </EmptyState>
        )}
      </ResourceState>

      {/* Chi hien thi DUY NHAT mot modal hoat dong tai mot thoi diem */}
      {activeModalType === 'DETAIL' && routeId && (
        <VocabularyNotebookDetailModal
          key={`detail-${routeId}`}
          entryId={routeId}
          initialEntry={cachedDetailEntry}
          entryOverride={entryOverrides[routeId] || null}
          onClose={() => closeDetailRoute(false)}
          onEdit={target => setModalState({ type: 'EDIT', entry: target, returnToDetailId: routeId })}
          onDelete={target => setModalState({ type: 'DELETE', entry: target, returnToDetailId: routeId })}
        />
      )}

      {(activeModalType === 'ADD' || activeModalType === 'EDIT') && (
        <VocabularyForm
          key={modalState.type === 'EDIT' ? `edit-${modalState.entry?.id}` : 'add-new'}
          entry={modalState.type === 'EDIT' ? modalState.entry : null}
          lessons={options.data?.lessons || []}
          lessonOptions={options}
          onClose={() => setModalState(null)}
          onSaved={(saved) => {
            if (saved?.id != null) {
              setEntryOverrides(prev => ({ ...prev, [saved.id]: saved }));
            }
            setModalState(null);
            const msg = label(
              modalState.type === 'EDIT' ? 'Đã cập nhật từ vựng trong sổ tay.' : 'Đã lưu từ vựng vào sổ tay.',
              modalState.type === 'EDIT' ? 'Updated vocabulary word.' : 'Saved vocabulary word to notebook.',
            );
            setStatusMessage(msg);
            toast.success(msg);
          }}
        />
      )}

      {activeModalType === 'DELETE' && modalState?.entry && (
        <VocabularyDeleteModal
          key={`delete-${modalState.entry.id}`}
          entry={modalState.entry}
          onClose={() => setModalState(null)}
          onDeleted={() => {
            const openedFromDetail = Boolean(modalState.returnToDetailId || routeId);
            setModalState(null);
            const msg = label('Đã xóa từ vựng khỏi sổ tay.', 'Removed word from notebook.');
            setStatusMessage(msg);
            toast.success(msg);
            if (openedFromDetail) {
              closeDetailRoute(true);
            }
          }}
        />
      )}

      <Outlet />
    </section>
  );
}
