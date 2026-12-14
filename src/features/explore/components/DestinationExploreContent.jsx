/**
 * Hiển thị nội dung liên kết của một điểm đến cho học viên (từ vựng, văn hóa, kịch bản…).
 */
import { useCallback, useEffect, useState } from 'react';
import { generatePath, Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { EmptyState } from '@/shared/components/common/Ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { useAuth } from '@/features/auth/context/AuthContext';
import { destinationExploreService } from '@/features/explore/api/destinationExploreService';
import { openableExploreScenarios, resolveExploreCultures } from '@/features/explore/models/DestinationExplore';
import { ROUTES } from '@/constants/routes';
import { VocabularyEntryModal } from '@/features/vocabulary/components/VocabularyEntryModal';
import { RelatedCourses } from '@/features/explore/components/RelatedCourses';
import { RegionalVocabularyComparisonCards } from '@/features/explore/regional/components/RegionalVocabularyComparisonCards';
import { vocabularyService, VOCABULARY_NOTEBOOK_CHANGED_EVENT } from '@/features/vocabulary/api/vocabularyService';

// Chuẩn hóa từ để so khớp.
function normalizeWord(value) {
  return String(value || '').trim().toLocaleLowerCase('vi');
}

// Tạo bảng tra các từ đã lưu trong sổ tay.
function buildSavedMaps(entries = []) {
  const byMasterId = new Map();
  const byWord = new Map();
  for (const item of entries || []) {
    if (item?.masterVocabularyId != null) {
      byMasterId.set(String(item.masterVocabularyId), item);
    }
    const key = normalizeWord(item?.word);
    if (key && !byWord.has(key)) {
      byWord.set(key, item);
    }
  }
  return { byMasterId, byWord };
}

const REGIONAL_GROUP_PAGE_SIZE = 10;

// Khối nội dung khám phá.
export function DestinationExploreContent({ destinationId, destinationRegion = null }) {
  const { isAuthenticated } = useAuth();
  const [selectedVocabularyId, setSelectedVocabularyId] = useState(null);

  const [regionalState, setRegionalState] = useState({
    page: 0,
    totalPages: 0,
    totalGroups: 0,
    variants: [],
    vocabulary: [],
    loading: false,
    error: '',
    initialized: false,
  });

  const [savedState, setSavedState] = useState({
    byMasterId: new Map(),
    byWord: new Map(),
    checking: false,
  });

  // Load initial destination explore content (cultures, scenarios, and page 0 of 6 regional vocabulary groups)
  const resource = useAsyncResource(useCallback(async (signal) => {
    const data = await destinationExploreService.get(destinationId, { signal, page: 0, size: REGIONAL_GROUP_PAGE_SIZE });
    const cultures = await resolveExploreCultures(data.cultureIds || [], { signal });
    return { ...data, cultures };
  }, [destinationId]));

  // Sync page 0 regional vocabulary from initial resource without duplicate request
  useEffect(() => {
    if (!resource.data) return;
    setRegionalState({
      page: resource.data.regionalPage ?? 0,
      totalPages: resource.data.regionalTotalPages ?? 0,
      totalGroups: resource.data.regionalTotalElements ?? 0,
      variants: resource.data.regionalVariants || [],
      vocabulary: resource.data.vocabulary || [],
      loading: false,
      error: '',
      initialized: true,
    });
  }, [resource.data]);

  // Fetch only the regional vocabulary slice when paginating so cultures/courses/scenarios stay untouched
  const loadRegionalPage = useCallback(async (nextPage) => {
    setRegionalState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const data = await destinationExploreService.get(destinationId, { page: nextPage, size: REGIONAL_GROUP_PAGE_SIZE });
      setRegionalState({
        page: data.regionalPage ?? nextPage,
        totalPages: data.regionalTotalPages ?? 0,
        totalGroups: data.regionalTotalElements ?? 0,
        variants: data.regionalVariants || [],
        vocabulary: data.vocabulary || [],
        loading: false,
        error: '',
        initialized: true,
      });
    } catch (failure) {
      setRegionalState((prev) => ({
        ...prev,
        loading: false,
        error: failure?.message || 'LOAD_FAILED',
      }));
    }
  }, [destinationId]);

  // Load authenticated user's saved notebook entries to reflect real saved state across reloads
  const refreshNotebook = useCallback(async (signal) => {
    if (!isAuthenticated) {
      setSavedState({ byMasterId: new Map(), byWord: new Map(), checking: false });
      return;
    }
    setSavedState((prev) => ({ ...prev, checking: true }));
    try {
      const entries = await vocabularyService.list({}, { signal });
      if (!signal?.aborted) {
        const maps = buildSavedMaps(entries);
        setSavedState({ ...maps, checking: false });
      }
    } catch {
      if (!signal?.aborted) {
        setSavedState((prev) => ({ ...prev, checking: false }));
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const controller = new AbortController();
    refreshNotebook(controller.signal);
    return () => controller.abort();
  }, [refreshNotebook]);

  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return undefined;
    const handleNotebookChange = () => { refreshNotebook(); };
    window.addEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleNotebookChange);
    return () => window.removeEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleNotebookChange);
  }, [isAuthenticated, refreshNotebook]);

  const handleSavedEntry = useCallback((saved) => {
    if (!saved) return;
    setSavedState((prev) => {
      const byMasterId = new Map(prev.byMasterId);
      const byWord = new Map(prev.byWord);
      if (saved.masterVocabularyId != null) {
        byMasterId.set(String(saved.masterVocabularyId), saved);
      }
      const wKey = normalizeWord(saved.word);
      if (wKey) byWord.set(wKey, saved);
      return { ...prev, byMasterId, byWord };
    });
  }, []);

  const handleDeletedEntry = useCallback((removed) => {
    if (!removed) return;
    setSavedState((prev) => {
      const byMasterId = new Map(prev.byMasterId);
      const byWord = new Map(prev.byWord);
      if (removed.masterVocabularyId != null) {
        byMasterId.delete(String(removed.masterVocabularyId));
      }
      const wKey = normalizeWord(removed.word);
      if (wKey && byWord.get(wKey)?.id === removed.id) {
        byWord.delete(wKey);
      }
      return { ...prev, byMasterId, byWord };
    });
  }, []);

  return (
    <>
      <div className="destination-explore-content space-y-8">
        <ResourceState resource={resource}>
          {data => {
            const cultures = data.cultures || [];
            const scenarios = openableExploreScenarios(data.scenarios || []);
            const regionalVariants = regionalState.initialized
              ? regionalState.variants
              : (data.regionalVariants || []);
            const vocabulary = regionalState.initialized
              ? regionalState.vocabulary
              : (data.vocabulary || []);
            const regionalPage = regionalState.initialized
              ? regionalState.page
              : (data.regionalPage ?? 0);
            const regionalTotalPages = regionalState.initialized
              ? regionalState.totalPages
              : (data.regionalTotalPages ?? 0);
            const regionalTotalGroups = regionalState.initialized
              ? regionalState.totalGroups
              : (data.regionalTotalElements ?? 0);

            return (
              <>
                {/* 3. Local & Regional Vocabulary Comparison Cards */}
                <RegionalVocabularyComparisonCards
                  regionalVariants={regionalVariants}
                  vocabulary={vocabulary}
                  destinationRegion={destinationRegion}
                  page={regionalPage}
                  totalPages={regionalTotalPages}
                  totalGroups={regionalTotalGroups}
                  pageSize={REGIONAL_GROUP_PAGE_SIZE}
                  loading={regionalState.loading}
                  error={regionalState.error}
                  onRetry={() => loadRegionalPage(regionalPage)}
                  onPageChange={loadRegionalPage}
                  onOpenDetail={setSelectedVocabularyId}
                  savedByMasterId={savedState.byMasterId}
                  savedByWord={savedState.byWord}
                  checkingSaved={savedState.checking}
                  onSaved={handleSavedEntry}
                  onDeleted={handleDeletedEntry}
                />

                {/* 4. Prepare for your trip (Related Courses - rendered only when valid courses exist) */}
                <RelatedCourses
                  type="destinations"
                  id={destinationId}
                  horizontal
                  title={<BilingualText vi="Chuẩn bị cho chuyến đi" en="Prepare for your trip" />}
                />

                {/* 5. Practice Speaking (Compact horizontal cards) */}
                <section className="space-y-3">
                  <h2 className="destination-section-title">
                    <BilingualText vi="Thực hành giao tiếp" en="Practice speaking" />
                  </h2>
                  {scenarios.length > 0 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                      {scenarios.map(scenario => (
                        <article
                          key={scenario.id}
                          className="flex flex-col sm:flex-row gap-3.5 p-3.5 rounded-2xl border border-[#E8E5DF] bg-white hover:border-[#FDBA74] transition-colors items-start sm:items-center"
                        >
                          {(scenario.thumbnail || scenario.coverImage) && (
                            <div className="w-full sm:w-28 h-32 sm:h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                              <ContentImage
                                src={scenario.thumbnail || scenario.coverImage}
                                alt={scenario.titleVi || scenario.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              {scenario.level && (
                                <span className="px-2 py-0.5 rounded bg-[#FFF0DC] text-[#EA580C] font-bold">
                                  {scenario.level}
                                </span>
                              )}
                              {(scenario.durationVi || scenario.duration) && (
                                <span className="text-[#64748B]">
                                  <BilingualText vi={scenario.durationVi || scenario.duration} en={scenario.durationEn || scenario.duration} />
                                </span>
                              )}
                            </div>
                            <h3 className="text-[15px] font-bold text-[#253044] m-0 leading-snug line-clamp-1">
                              <BilingualText vi={scenario.titleVi || scenario.title} en={scenario.titleEn || scenario.title} />
                            </h3>
                            {(scenario.overviewVi || scenario.overview) && (
                              <p className="text-xs text-[#64748B] m-0 line-clamp-2 leading-relaxed">
                                <BilingualText vi={scenario.overviewVi || scenario.overview} en={scenario.overviewEn || scenario.overview} />
                              </p>
                            )}
                            <div className="pt-0.5">
                              <Link
                                className="destination-scenario-link"
                                to={generatePath(ROUTES.AI_SCENARIO_DETAIL, { id: scenario.id })}
                              >
                                <BilingualText vi="Luyện nói ngay" en="Practice speaking now" />
                                <ArrowRight size={13} aria-hidden="true" />
                              </Link>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <EmptyState title={<BilingualText vi="Chưa có kịch bản thực hành khả dụng" en="No practice scenarios available yet" />} />
                  )}
                </section>

                {/* 6. Learn more about culture (Simple link list rows) */}
                <section className="space-y-3">
                  <h2 className="destination-section-title">
                    <BilingualText vi="Tìm hiểu thêm về văn hóa" en="Learn more about local culture" />
                  </h2>
                  {cultures.length > 0 ? (
                    <ul className="destination-culture-links">
                      {cultures.map(article => (
                        <li key={article.id}>
                          <Link to={generatePath(ROUTES.CULTURE_DETAIL, { id: article.id })}>
                            <span className="destination-culture-links__title">
                              <BookOpen size={15} aria-hidden="true" />
                              <span><BilingualText vi={article.titleVi || article.title} en={article.titleEn || article.title} /></span>
                            </span>
                            <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState title={<BilingualText vi="Chưa có bài văn hóa liên kết" en="No linked culture articles yet" />} />
                  )}
                </section>
              </>
            );
          }}
        </ResourceState>
      </div>
      {selectedVocabularyId != null && (
        <VocabularyEntryModal
          key={selectedVocabularyId}
          vocabularyId={selectedVocabularyId}
          onClose={() => setSelectedVocabularyId(null)}
        />
      )}
    </>
  );
}
