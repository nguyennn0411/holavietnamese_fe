/**
 * Panel gắn nội dung liên quan cho khóa học.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, CheckCircle2, Compass, FileText, Info, Plus, Save, Search, X } from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { AdminStatusBadge } from '@/shared/components/common/AdminStatusBadge';
import { Notice } from '@/shared/components/common/Ui';
import { courseLinkService } from '@/features/learning/api/courseLinkService';
import { contentService } from '@/features/learning/api/contentService';
import { vocabularyManagementService } from '@/features/vocabulary/api/vocabularyManagementService';

const CONTENT_TABS = [
  { id: 'vocabulary', vi: 'Từ vựng liên quan', en: 'Related Vocabulary', icon: BookOpen },
  { id: 'destinations', vi: 'Điểm đến liên quan', en: 'Related Destinations', icon: Compass },
  { id: 'culture', vi: 'Bài văn hóa liên quan', en: 'Related Culture Articles', icon: FileText },
];

// Chuẩn hóa kết quả tìm kiếm.
function normalizeSearchItem(kind, item) {
  if (kind === 'vocabulary') {
    return {
      id: String(item.id),
      title: item.word || '',
      titleVi: item.word || '',
      level: item.cefrLevel || '',
      topic: item.topic || '',
      status: item.status || 'DRAFT',
    };
  }
  if (kind === 'destinations') {
    return {
      id: String(item.id),
      title: item.nameEn || item.nameVi || '',
      titleVi: item.nameVi || item.nameEn || '',
      level: '',
      topic: '',
      status: item.status || 'DRAFT',
    };
  }
  return {
    id: String(item.id),
    title: item.titleEn || item.title || item.titleVi || '',
    titleVi: item.titleVi || item.title || '',
    level: item.recommendedLevel || '',
    topic: item.topic || '',
    status: item.status || 'DRAFT',
  };
}

/**
 * Quan ly noi dung gioi thieu lien ket truc tiep o cap Course (Tu vung, Dia diem, Van hoa)
 * ben trong Course Studio, tach biet voi noi dung hoc tap o cap Lesson.
 */
export function CourseRelatedContentPanel({ courseId, canEdit = false, isAdmin = false }) {
  const label = useBilingualLabel();
  const [activeTab, setActiveTab] = useState('vocabulary');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [dirty, setDirty] = useState(false);

  const [vocabularies, setVocabularies] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [cultureArticles, setCultureArticles] = useState([]);
  const [inferred, setInferred] = useState({
    vocabulary: [],
    destinations: [],
    culture: [],
  });

  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [searching, setSearching] = useState(false);

  const applyResponse = useCallback((data) => {
    setVocabularies(data?.vocabularies || []);
    setDestinations(data?.destinations || []);
    setCultureArticles(data?.cultureArticles || []);
    setInferred({
      vocabulary: data?.inferredVocabularies || [],
      destinations: data?.inferredDestinations || [],
      culture: data?.inferredCultureArticles || [],
    });
    setDirty(false);
  }, []);

  const loadLinks = useCallback(async (signal) => {
    if (!courseId) return;
    setLoading(true);
    setLoadError('');
    try {
      const data = await courseLinkService.getCourseContentLinks(courseId, { signal });
      if (!signal?.aborted) {
        applyResponse(data);
        setLoading(false);
      }
    } catch (err) {
      if (signal?.aborted || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      setLoadError(err?.message || label('Không tải được nội dung liên kết của khóa học.', 'Failed to load course related content.'));
      setLoading(false);
    }
  }, [courseId, applyResponse, label]);

  useEffect(() => {
    const controller = new AbortController();
    loadLinks(controller.signal);
    return () => controller.abort();
  }, [loadLinks]);

  useEffect(() => {
    setSearchInput('');
    setQuery('');
  }, [activeTab]);

  useEffect(() => {
    if (!canEdit) {
      setCandidates([]);
      return undefined;
    }
    const controller = new AbortController();
    setSearching(true);
    const runSearch = async () => {
      try {
        let rows = [];
        if (activeTab === 'vocabulary') {
          const res = await vocabularyManagementService.search(
            { keyword: query || undefined, page: 0, size: 25 },
            { signal: controller.signal },
          );
          rows = res?.content || [];
        } else if (activeTab === 'destinations') {
          const res = await contentService.relatedDestinations(
            { keyword: query || undefined, page: 0, size: 30 },
            controller.signal,
          );
          rows = Array.isArray(res) ? res : res?.content || [];
        } else {
          const res = await contentService.relatedCultureArticles(
            { search: query || undefined },
            controller.signal,
          );
          rows = Array.isArray(res) ? res : [];
        }
        if (!controller.signal.aborted) {
          setCandidates(
            rows
              .map((row) => normalizeSearchItem(activeTab, row))
              .filter((row) => row.status !== 'ARCHIVED'),
          );
          setSearching(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setCandidates([]);
          setSearching(false);
        }
      }
    };
    runSearch();
    return () => controller.abort();
  }, [activeTab, query, canEdit]);

  const currentList = activeTab === 'vocabulary'
    ? vocabularies
    : activeTab === 'destinations'
    ? destinations
    : cultureArticles;

  const setCurrentList = (updater) => {
    setDirty(true);
    setSaveMessage('');
    setSaveError('');
    if (activeTab === 'vocabulary') setVocabularies(updater);
    else if (activeTab === 'destinations') setDestinations(updater);
    else setCultureArticles(updater);
  };

  const currentInferred = inferred[activeTab] || [];
  const linkedIdSet = useMemo(() => new Set(currentList.map((item) => String(item.id))), [currentList]);
  const availableCandidates = useMemo(
    () => candidates.filter((item) => !linkedIdSet.has(String(item.id))),
    [candidates, linkedIdSet],
  );

  const addItem = (item) => {
    if (!canEdit || saving || linkedIdSet.has(String(item.id))) return;
    setCurrentList((prev) => [...prev, { ...item, displayOrder: prev.length }]);
  };

  const removeItem = (id) => {
    if (!canEdit || saving) return;
    setCurrentList((prev) => prev.filter((item) => String(item.id) !== String(id)));
  };

  const moveItemOrder = (index, delta) => {
    if (!canEdit || saving) return;
    const target = index + delta;
    if (target < 0 || target >= currentList.length) return;
    setCurrentList((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleSave = async () => {
    if (!canEdit || saving) return;
    setSaving(true);
    setSaveError('');
    setSaveMessage('');
    try {
      const updated = await courseLinkService.saveCourseContentLinks(courseId, {
        vocabularyIds: vocabularies.map((item) => Number(item.id)),
        destinationIds: destinations.map((item) => Number(item.id)),
        cultureArticleIds: cultureArticles.map((item) => String(item.id)),
      });
      applyResponse(updated);
      setSaveMessage(label('Đã lưu nội dung liên quan ở cấp khóa học.', 'Course related content saved.'));
    } catch (err) {
      setSaveError(err?.message || label('Không lưu được nội dung liên quan.', 'Failed to save related content.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="studio-panel space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="studio-eyebrow">
            <BilingualText vi="QUẢNG BÁ KHÓA HỌC" en="COURSE DISCOVERY LINKS" />
          </p>
          <h2 className="m-0 text-lg font-extrabold text-[#0F172A]">
            <BilingualText vi="Nội dung liên quan của khóa học" en="Course related content" />
          </h2>
          <p className="m-0 mt-1 text-xs text-slate-600 leading-relaxed">
            <BilingualText
              vi="Gắn từ vựng, điểm đến và bài văn hóa phù hợp để khóa học này hiển thị ở mục Khóa học liên quan. Không tự động thay đổi từ vựng hay nội dung từng bài học."
              en="Link relevant vocabulary, destinations, and culture articles so this course appears in their Related courses section. Does not modify individual lesson materials."
            />
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            disabled={saving || loading || !dirty}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5"
          >
            <Save size={15} />
            <BilingualText
              vi={saving ? 'Đang lưu...' : dirty ? 'Lưu nội dung liên quan' : 'Đã đồng bộ'}
              en={saving ? 'Saving...' : dirty ? 'Save related content' : 'Saved'}
            />
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
          <Info size={14} className="mt-0.5 shrink-0 text-slate-500" />
          <span>
            <BilingualText
              vi={isAdmin
                ? 'Chế độ xem dành cho Admin kiểm duyệt. Chỉ tác giả khóa học ở trạng thái Nháp hoặc Cần chỉnh sửa mới được cập nhật liên kết.'
                : 'Chỉ khóa học ở trạng thái Bản nháp (DRAFT) hoặc Cần chỉnh sửa (REJECTED) mới được chỉnh sửa nội dung liên quan.'}
              en={isAdmin
                ? 'Admin review read-only view. Only the course creator in Draft or Needs Revision status may edit links.'
                : 'Only Draft or Needs Revision courses can edit related content links.'}
            />
          </span>
        </div>
      )}

      {saveError && <Notice kind="error"><BilingualText>{saveError}</BilingualText></Notice>}
      {saveMessage && <Notice kind="success"><BilingualText>{saveMessage}</BilingualText></Notice>}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3" role="tablist">
        {CONTENT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const count = tab.id === 'vocabulary'
            ? vocabularies.length
            : tab.id === 'destinations'
            ? destinations.length
            : cultureArticles.length;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`!min-h-0 h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                active
                  ? '!bg-[#EA580C] !text-white !border-[#EA580C]'
                  : 'secondary !bg-white !text-slate-700'
              }`}
            >
              <Icon size={14} />
              <BilingualText vi={tab.vi} en={tab.en} />
              <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 m-0"><BilingualText vi="Đang tải liên kết..." en="Loading links..." /></p>
      ) : loadError ? (
        <Notice kind="error"><BilingualText>{loadError}</BilingualText></Notice>
      ) : (
        <div className="space-y-4">
          {canEdit && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchInput}
                  disabled={saving}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setQuery(searchInput.trim());
                    }
                  }}
                  placeholder={label('Tìm nội dung để gắn vào khóa học...', 'Search content to link to this course...')}
                  className="flex-1 min-w-0"
                />
                <button
                  type="button"
                  className="secondary shrink-0 inline-flex items-center gap-1.5"
                  disabled={saving}
                  onClick={() => setQuery(searchInput.trim())}
                >
                  <Search size={14} />
                  <BilingualText vi="Tìm" en="Search" />
                </button>
              </div>

              {searching ? (
                <p className="m-0 text-xs text-slate-500"><BilingualText vi="Đang tìm kiếm..." en="Searching..." /></p>
              ) : availableCandidates.length > 0 ? (
                <ul className="m-0 p-0 list-none space-y-1.5 max-h-52 overflow-y-auto">
                  {availableCandidates.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="text-xs text-slate-900">
                            <BilingualText vi={item.titleVi} en={item.title} />
                          </strong>
                          {activeTab !== 'destinations' && item.level && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-50 text-[#EA580C]">
                              {item.level}
                            </span>
                          )}
                          <AdminStatusBadge status={item.status} size="sm" />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="secondary shrink-0 inline-flex items-center gap-1 text-xs"
                        disabled={saving}
                        onClick={() => addItem(item)}
                      >
                        <Plus size={13} />
                        <BilingualText vi="Liên kết" en="Link" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 text-xs text-slate-500 text-center py-2">
                  <BilingualText vi="Không có nội dung phù hợp hoặc đã liên kết hết." en="No matching unlinked content found." />
                </p>
              )}
            </div>
          )}

          {/* Direct Course-level links */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <span><BilingualText vi="Liên kết trực tiếp ở cấp khóa học" en="Direct course-level links" /></span>
              <span>{currentList.length}</span>
            </div>
            {currentList.length > 0 ? (
              <ul className="m-0 p-0 list-none space-y-1.5">
                {currentList.map((item, idx) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#FED7AA] bg-[#FFFDF9] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1.5">
                      <strong className="text-[13px] text-slate-900">
                        <BilingualText vi={item.titleVi || item.title} en={item.title || item.titleVi} />
                      </strong>
                      {activeTab !== 'destinations' && item.level && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-[#EA580C]">
                          {item.level}
                        </span>
                      )}
                      <AdminStatusBadge status={item.status} size="sm" />
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          className="secondary !min-h-0 !h-7 !w-7 !p-0 inline-flex items-center justify-center"
                          disabled={saving || idx === 0}
                          onClick={() => moveItemOrder(idx, -1)}
                          aria-label={label('Đưa lên', 'Move up')}
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="secondary !min-h-0 !h-7 !w-7 !p-0 inline-flex items-center justify-center"
                          disabled={saving || idx === currentList.length - 1}
                          onClick={() => moveItemOrder(idx, 1)}
                          aria-label={label('Đưa xuống', 'Move down')}
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          className="secondary !min-h-0 !h-7 !w-7 !p-0 inline-flex items-center justify-center text-red-600"
                          disabled={saving}
                          onClick={() => removeItem(item.id)}
                          aria-label={label('Bỏ liên kết', 'Unlink')}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                <BilingualText vi="Chưa có liên kết trực tiếp nào trong mục này." en="No direct links yet in this category." />
              </p>
            )}
          </div>

          {/* Lesson-derived items (read-only informational summary) */}
          {currentInferred.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <span><BilingualText vi="Đang dùng trong các bài học con (suy ra từ Lesson)" en="Used in child lessons (derived)" /></span>
                <span>{currentInferred.length}</span>
              </div>
              <ul className="m-0 p-0 list-none space-y-1.5">
                {currentInferred.map((item) => {
                  const alsoDirect = linkedIdSet.has(String(item.id));
                  return (
                    <li
                      key={`inferred-${item.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="text-slate-800">
                            <BilingualText vi={item.titleVi || item.title} en={item.title || item.titleVi} />
                          </strong>
                          <AdminStatusBadge status={item.status} size="sm" />
                          {alsoDirect && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 size={11} />
                              <BilingualText vi="Đã có ở cấp khóa học" en="Also linked at course level" />
                            </span>
                          )}
                        </div>
                        <small className="block text-[11px] text-slate-500 mt-0.5">
                          <BilingualText
                            vi={`Từ ${item.lessonCount || 1} bài học${item.lessonTitles ? `: ${item.lessonTitles}` : ''}`}
                            en={`From ${item.lessonCount || 1} lesson(s)${item.lessonTitles ? `: ${item.lessonTitles}` : ''}`}
                          />
                        </small>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
