/**
 * Bộ chọn nội dung gắn với điểm đến (từ vựng, văn hóa, kịch bản AI, khóa học) trong trang quản trị.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  FileText,
  GraduationCap,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { AdminStatusBadge } from '@/shared/components/common/AdminStatusBadge';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
import { Notice } from '@/shared/components/common/Ui';
import { DestinationRegion } from '@/features/explore/components/DestinationMetadata';
import { destinationExploreService } from '@/features/explore/api/destinationExploreService';
import { exploreCultures, openableExploreScenarios } from '@/features/explore/models/DestinationExplore';
import { cultureService } from '@/features/culture/api/cultureService';
import { contentService } from '@/features/learning/api/contentService';

// Các tab con theo loại nội dung.
const SUBTABS = [
  { id: 'vocabulary', vi: 'Từ vựng hữu ích', en: 'Useful vocabulary', icon: BookOpen },
  { id: 'culture', vi: 'Bài viết văn hóa', en: 'Culture articles', icon: FileText },
  { id: 'scenario', vi: 'Hội thoại AI', en: 'AI Roleplay', icon: MessageSquare },
  { id: 'courses', vi: 'Khóa học liên quan', en: 'Related courses', icon: GraduationCap },
];

const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const itemIdOf = (kind, item) => String(kind === 'courses' ? (item?.courseId ?? item?.id) : item?.id);

// Lọc biến thể theo vùng miền.
const variantsForRegion = (variants, region) => {
  if (!region || !Array.isArray(variants)) return [];
  return variants.filter((variant) => variant?.region === region);
};

// Tiêu đề hiển thị của một mục.
function itemTitle(kind, item, label) {
  if (!item) return '—';
  if (kind === 'vocabulary') return item.word || `#${item.id}`;
  if (kind === 'courses') {
    const title = label({ vi: item.titleVi || item.title, en: item.title || item.titleVi });
    return title || `${label('Khóa học', 'Course')} #${item.courseId ?? item.id}`;
  }
  const title = label({ vi: item.titleVi || item.title, en: item.titleEn || item.title || item.titleVi });
  return title || `#${item.id}`;
}

// Chuẩn hóa dữ liệu khóa học ứng viên.
function normalizeCourseCandidate(item) {
  return {
    courseId: Number(item?.courseId ?? item?.id),
    code: item?.code || '',
    slug: item?.slug || '',
    title: item?.title || item?.titleVi || '',
    titleVi: item?.titleVi || item?.title || '',
    level: item?.level || '',
    status: item?.status || 'DRAFT',
    thumbnailUrl: item?.thumbnailUrl || '',
    estimatedDuration: item?.estimatedDuration ?? item?.estimatedMinutes ?? null,
    lessonCount: item?.lessonCount ?? 0,
    lessonTitles: item?.lessonTitles || '',
  };
}

/**
 * Chon va sap xep noi dung lien ket cua diem den voi 4 tab nho (Tu vung, Van hoa, Hoi thoai AI, Khoa hoc).
 * Ho tro ca che do controlled tu DestinationStudioEditor (giu state khi chuyen tab) lan standalone.
 */
export function DestinationContentEditor({
  destinationId,
  region = '',
  editable = false,
  embedded = false,
  disabled = false,
  linksState,
  onLinksStateChange,
  onChange,
}) {
  const label = useBilingualLabel();
  const isControlled = Boolean(linksState && onLinksStateChange);

  const [internalState, setInternalState] = useState({
    words: [],
    cultures: [],
    scenarios: [],
    courses: [],
  });
  const [loading, setLoading] = useState(!isControlled);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [activeTab, setActiveTab] = useState('vocabulary');
  const [regionVariantsByWordId, setRegionVariantsByWordId] = useState(() => new Map());

  const current = isControlled ? linksState : internalState;
  const wordIdsKey = useMemo(
    () => (current.words || []).map((w) => w.id).filter(Boolean).join(','),
    [current.words],
  );

  // Tinh lai bien the theo vung mien hien tai cho cac tu da lien ket ma khong xoa hoac mat trang thai chua luu.
  useEffect(() => {
    if (!region || !wordIdsKey) {
      setRegionVariantsByWordId(new Map());
      return undefined;
    }
    const controller = new AbortController();
    const ids = wordIdsKey.split(',').map(Number).filter((wid) => Number.isInteger(wid) && wid > 0);
    destinationExploreService
      .vocabularyVariants(ids, region, { signal: controller.signal })
      .then((rows) => {
        if (controller.signal.aborted) return;
        const grouped = new Map();
        for (const variant of rows || []) {
          if (variant?.region !== region) continue;
          const key = String(variant.vocabularyId);
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key).push(variant);
        }
        setRegionVariantsByWordId(grouped);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setRegionVariantsByWordId(new Map());
        }
      });
    return () => controller.abort();
  }, [region, wordIdsKey]);
  const updateState = useCallback(
    (updater) => {
      if (isControlled) {
        onLinksStateChange((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      } else {
        setInternalState((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      }
    },
    [isControlled, onLinksStateChange],
  );

  // Tai du lieu lien ket khi component duoc dung doc lap (ngoai DestinationStudioEditor).
  useEffect(() => {
    if (isControlled || !destinationId) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');

    destinationExploreService
      .management(destinationId, { signal: controller.signal })
      .then(async (content) => {
        const cultureIds = content?.cultureIds || [];
        const cultureItems = cultureIds.length
          ? await cultureService.getArticlesByIds(cultureIds, { signal: controller.signal }).catch(() => [])
          : [];
        if (controller.signal.aborted) return;
        const byId = new Map(cultureItems.map((item) => [item.id, item]));
        setInternalState({
          words: content?.vocabulary || [],
          cultures: cultureIds.map((cid) => byId.get(cid) || { id: cid, title: cid, missing: true }),
          scenarios: content?.scenarios || [],
          courses: content?.courses || [],
        });
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        setLoadError(err?.message || label('Không tải được nội dung liên kết.', 'Failed to load linked content.'));
        setLoading(false);
      });

    return () => controller.abort();
  }, [isControlled, destinationId, reloadKey, label]);

  const explorePayload = useMemo(
    () => ({
      vocabularyIds: (current.words || []).map((w) => w.id),
      cultureIds: (current.cultures || []).map((c) => c.id),
      scenarioIds: (current.scenarios || []).map((s) => s.id),
      courseIds: (current.courses || [])
        .map((c) => Number(c.courseId ?? c.id))
        .filter((cid) => Number.isInteger(cid) && cid > 0),
    }),
    [current.words, current.cultures, current.scenarios, current.courses],
  );

  useEffect(() => {
    onChange?.(explorePayload);
  }, [explorePayload, onChange]);

  async function saveStandalone(event) {
    event.preventDefault();
    if (saving || disabled) return;
    setSaving(true);
    setSaveError('');
    setSaveMessage('');
    try {
      const result = await destinationExploreService.save(destinationId, explorePayload);
      updateState((prev) => ({
        ...prev,
        words: result.vocabulary || [],
        scenarios: result.scenarios || [],
        courses: result.courses || [],
      }));
      setSaveMessage(label('Đã lưu nội dung Khám phá.', 'Explore content saved.'));
    } catch (failure) {
      setSaveError(failure?.message || label('Không thể lưu liên kết.', 'Failed to save links.'));
    } finally {
      setSaving(false);
    }
  }

  const stateKeyForTab = {
    vocabulary: 'words',
    culture: 'cultures',
    scenario: 'scenarios',
    courses: 'courses',
  }[activeTab];

  const countForTab = (tabId) => {
    const key = { vocabulary: 'words', culture: 'cultures', scenario: 'scenarios', courses: 'courses' }[tabId];
    return (current[key] || []).length;
  };

  const body = loading ? (
    <p className="muted"><BilingualText vi="Đang tải nội dung liên kết..." en="Loading linked content..." /></p>
  ) : loadError ? (
    <div className="space-y-3">
      <Notice kind="error"><BilingualText>{loadError}</BilingualText></Notice>
      <button type="button" className="secondary" onClick={() => setReloadKey((k) => k + 1)}>
        <BilingualText vi="Thử lại" en="Retry" />
      </button>
    </div>
  ) : (
    <div className="space-y-4">
      <div className="dest-links-subtabs" role="tablist" aria-label={label('Nhóm nội dung liên kết', 'Linked content groups')}>
        {SUBTABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`dest-links-subtab${active ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={15} aria-hidden="true" />
              <BilingualText vi={tab.vi} en={tab.en} />
              <span className="dest-links-subtab__badge">{countForTab(tab.id)}</span>
            </button>
          );
        })}
      </div>

      <LinkedContentSplitPicker
        key={activeTab}
        kind={activeTab}
        region={region}
        regionVariantsByWordId={regionVariantsByWordId}
        selected={current[stateKeyForTab] || []}
        editable={editable && !disabled && !saving}
        onChange={(nextItems) => {
          setSaveError('');
          setSaveMessage('');
          updateState((prev) => ({ ...prev, [stateKeyForTab]: nextItems }));
        }}
      />

      {editable && !embedded && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="submit" disabled={saving || disabled}>
            {saving ? <BilingualText vi="Đang lưu…" en="Saving…" /> : <BilingualText vi="Lưu nội dung liên kết" en="Save linked content" />}
          </button>
        </div>
      )}
    </div>
  );

  if (embedded) return <div className="destination-content-editor destination-content-editor--embedded">{body}</div>;

  return (
    <section className="admin-card destination-content-editor space-y-4">
      <h2 style={{ margin: 0 }}>
        <BilingualText vi="Nội dung Khám phá và liên kết" en="Explore Content and Links" />
      </h2>
      {editable ? (
        <form onSubmit={saveStandalone} className="space-y-3">
          {body}
          {saveError && <Notice kind="error"><BilingualText>{saveError}</BilingualText></Notice>}
          {saveMessage && <Notice kind="success"><BilingualText>{saveMessage}</BilingualText></Notice>}
        </form>
      ) : (
        body
      )}
    </section>
  );
}

// Bộ chọn hai cột: danh sách ứng viên và danh sách đã chọn.
function LinkedContentSplitPicker({ kind, region = '', regionVariantsByWordId, selected, editable, onChange }) {
  const label = useBilingualLabel();
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [vocabMode, setVocabMode] = useState('regional');
  const [levelFilter, setLevelFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    if (!editable) {
      setCandidates([]);
      return undefined;
    }
    if (kind === 'vocabulary' && vocabMode === 'regional' && !region) {
      setCandidates([]);
      setSearching(false);
      setSearchError('');
      return undefined;
    }
    const controller = new AbortController();
    setSearching(true);
    setSearchError('');

    const load = async () => {
      try {
        let items = [];
        if (kind === 'vocabulary') {
          const data = await destinationExploreService.vocabularyCandidates(
            {
              keyword: query,
              region,
              regionalOnly: vocabMode === 'regional',
            },
            { signal: controller.signal },
          );
          const rows = Array.isArray(data) ? data : data?.content || [];
          const deduped = new Map();
          for (const row of rows) {
            if (!row?.id || deduped.has(String(row.id))) continue;
            deduped.set(String(row.id), {
              ...row,
              regionalVariants: variantsForRegion(row.regionalVariants, region),
            });
          }
          items = [...deduped.values()];
        } else if (kind === 'culture') {
          const rows = await exploreCultures({ signal: controller.signal });
          const q = query.toLowerCase();
          items = rows.filter((item) =>
            `${item.id || ''} ${item.title || ''} ${item.titleVi || ''} ${item.titleEn || ''} ${item.destinationName || ''}`
              .toLowerCase()
              .includes(q),
          );
        } else if (kind === 'scenario') {
          const rows = openableExploreScenarios(await destinationExploreService.scenarios({ signal: controller.signal }));
          const q = query.toLowerCase();
          items = rows.filter((item) =>
            `${item.id || ''} ${item.title || ''} ${item.titleVi || ''} ${item.titleEn || ''} ${item.destinationName || ''}`
              .toLowerCase()
              .includes(q),
          );
        } else {
          const res = await contentService.list(
            'courses',
            {
              q: query || undefined,
              level: levelFilter || undefined,
              status: statusFilter || undefined,
              page: 0,
              size: 30,
            },
            controller.signal,
          );
          const rows = Array.isArray(res) ? res : res?.content || res?.items || [];
          items = rows.map(normalizeCourseCandidate).filter((item) => item.status !== 'ARCHIVED');
        }
        if (!controller.signal.aborted) {
          setCandidates(items);
          setSearching(false);
        }
      } catch (err) {
        if (controller.signal.aborted || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        setSearchError(err?.message || label('Không tải được dữ liệu tìm kiếm.', 'Failed to search items.'));
        setSearching(false);
      }
    };

    load();
    return () => controller.abort();
  }, [editable, kind, query, region, vocabMode, levelFilter, statusFilter, label]);

  const selectedIds = useMemo(() => new Set(selected.map((item) => itemIdOf(kind, item))), [kind, selected]);
  const available = useMemo(
    () => candidates.filter((item) => !selectedIds.has(itemIdOf(kind, item))),
    [candidates, selectedIds, kind],
  );

  const addItem = (item) => {
    const id = itemIdOf(kind, item);
    if (!editable || selectedIds.has(id)) return;
    onChange([...selected, item]);
  };

  const removeItem = (id) => {
    if (!editable) return;
    onChange(selected.filter((item) => itemIdOf(kind, item) !== id));
  };

  const moveItem = (index, delta) => {
    if (!editable) return;
    const target = index + delta;
    if (target < 0 || target >= selected.length) return;
    const next = [...selected];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  const headingMeta = SUBTABS.find((t) => t.id === kind);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
              <BilingualText vi={headingMeta.vi} en={headingMeta.en} />
            </h3>
            {kind === 'vocabulary' && (
              <span className="dest-vocab-region-pill">
                <MapPin size={13} aria-hidden="true" />
                <span><BilingualText vi="Vùng miền điểm đến:" en="Destination region:" /></span>
                <strong>
                  {region ? <DestinationRegion value={region} /> : <BilingualText vi="Chưa chọn" en="Not selected" />}
                </strong>
              </span>
            )}
          </div>
          {kind === 'courses' && (
            <p className="m-0 mt-1 text-xs text-slate-500">
              <BilingualText
                vi="Quản lý danh sách khóa học liên kết trực tiếp ở cấp Course. Chỉ các khóa học trong danh sách này mới hiển thị cho học viên; thêm hoặc bỏ liên kết không ảnh hưởng đến bài học (Lesson)."
                en="Manage direct Course-level links for this destination. Only courses in this list are shown to learners; adding or removing links does not affect individual lessons."
              />
            </p>
          )}
        </div>
        <span className="destination-content-selector__count">{selected.length}</span>
      </div>

      <div className={editable ? 'dest-links-split' : 'space-y-3'}>
        {editable && (
          <section className="dest-links-pane" aria-label={label('Tìm kiếm và thêm liên kết', 'Search and add links')}>
            <div className="flex items-center justify-between gap-2">
              <strong style={{ fontSize: 12.5, color: '#334155', textTransform: 'uppercase', letterSpacing: '.04em' }}>
                <BilingualText vi="Tìm kiếm & chọn thêm" en="Search & Link" />
              </strong>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    setQuery(searchInput.trim());
                  }
                }}
                placeholder={label(
                  kind === 'courses'
                    ? 'Tìm theo tên hoặc mã khóa học...'
                    : kind === 'vocabulary'
                    ? 'Tìm theo từ chuẩn hoặc biến thể vùng hiện tại...'
                    : `Tìm ${headingMeta.vi.toLowerCase()}...`,
                  kind === 'courses'
                    ? 'Search by course title or code...'
                    : kind === 'vocabulary'
                    ? 'Search by standard word or current region variant...'
                    : `Search ${headingMeta.en.toLowerCase()}...`,
                )}
                style={{ flex: 1, minHeight: 40, height: 40 }}
              />
              <button
                type="button"
                className="secondary inline-flex items-center gap-1.5"
                style={{ minHeight: 40, height: 40, flexShrink: 0 }}
                onClick={() => setQuery(searchInput.trim())}
              >
                <Search size={14} />
                <BilingualText vi="Tìm" en="Search" />
              </button>
            </div>

            {kind === 'vocabulary' && (
              <div className="dest-vocab-mode-bar" role="group" aria-label={label('Chế độ lọc từ vựng', 'Vocabulary filter mode')}>
                <button
                  type="button"
                  aria-pressed={vocabMode === 'regional'}
                  className={`dest-vocab-mode-btn${vocabMode === 'regional' ? ' is-active' : ''}`}
                  onClick={() => setVocabMode('regional')}
                >
                  <BilingualText vi="Có biến thể vùng miền" en="With regional variants" />
                </button>
                <button
                  type="button"
                  aria-pressed={vocabMode === 'all'}
                  className={`dest-vocab-mode-btn${vocabMode === 'all' ? ' is-active' : ''}`}
                  onClick={() => setVocabMode('all')}
                >
                  <BilingualText vi="Tất cả từ phù hợp" en="All matching words" />
                </button>
              </div>
            )}

            {kind === 'vocabulary' && vocabMode === 'regional' && !region && (
              <p className="muted m-0" style={{ fontSize: 12 }}>
                <BilingualText
                  vi="Chọn vùng miền cho điểm đến để lọc biến thể tương ứng, hoặc chuyển sang chế độ Tất cả từ phù hợp."
                  en="Select a destination region to filter regional variants, or switch to All matching words."
                />
              </p>
            )}

            {kind === 'courses' && (
              <div className="grid grid-cols-2 gap-2">
                <HolaNativeSelect
                  aria-label={label('Lọc theo trình độ CEFR', 'Filter by CEFR level')}
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                >
                  <option value="">{label('Tất cả trình độ', 'All levels')}</option>
                  {CEFR_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>{lvl}</option>
                  ))}
                </HolaNativeSelect>
                <HolaNativeSelect
                  aria-label={label('Lọc theo trạng thái', 'Filter by status')}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">{label('Tất cả trạng thái', 'All statuses')}</option>
                  <option value="PUBLISHED">{label('Đã xuất bản', 'Published')}</option>
                  <option value="DRAFT">{label('Bản nháp', 'Draft')}</option>
                  <option value="REVIEW">{label('Chờ duyệt', 'In Review')}</option>
                </HolaNativeSelect>
              </div>
            )}

            {searchError ? (
              <p className="dest-studio__error">{searchError}</p>
            ) : searching ? (
              <p className="muted" style={{ fontSize: 12.5 }}>
                <BilingualText vi="Đang tìm dữ liệu..." en="Searching..." />
              </p>
            ) : available.length > 0 ? (
              <ul className="dest-links-list">
                {available.map((item) => {
                  const id = itemIdOf(kind, item);
                  const status = item.status || (kind === 'culture' ? 'PUBLISHED' : '');
                  const itemVariants = kind === 'vocabulary' ? variantsForRegion(item.regionalVariants, region) : [];
                  return (
                    <li className="dest-links-item" key={id}>
                      <div className="dest-links-item__info">
                        <strong>{itemTitle(kind, item, label)}</strong>
                        {kind === 'vocabulary' && itemVariants.length > 0 && (
                          <p className="dest-links-item__variant">
                            <span className="dest-links-item__variant-label"><DestinationRegion value={region} />:</span>{' '}
                            <span>{itemVariants.map((v) => v.word).join(', ')}</span>
                          </p>
                        )}
                        <div className="dest-links-item__meta">
                          {item.pronunciation && <span>{item.pronunciation}</span>}
                          {item.code && <span className="font-mono">{item.code}</span>}
                          {item.level && <span className="font-bold text-[#EA580C]">{item.level}</span>}
                          {status && <AdminStatusBadge status={status} size="sm" />}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="secondary inline-flex items-center gap-1"
                        style={{ minHeight: 34, height: 34, padding: '0 10px', fontSize: 12, flexShrink: 0 }}
                        onClick={() => addItem(item)}
                      >
                        <Plus size={13} />
                        <BilingualText vi="Liên kết" en="Link" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="muted" style={{ fontSize: 12.5, padding: 14, border: '1px dashed #CBD5E1', borderRadius: 10, background: '#FFFFFF' }}>
                <BilingualText vi="Không tìm thấy nội dung phù hợp chưa được liên kết." en="No matching unlinked content found." />
              </p>
            )}
          </section>
        )}

        <section className="dest-links-pane dest-links-pane--selected" aria-label={label(kind === 'courses' ? 'Khóa học đã liên kết' : 'Danh sách đã liên kết', kind === 'courses' ? 'Linked courses' : 'Linked list')}>
          <div className="flex items-center justify-between gap-2">
            <strong style={{ fontSize: 12.5, color: '#9A3412', textTransform: 'uppercase', letterSpacing: '.04em' }}>
              <BilingualText
                vi={kind === 'courses' ? 'Khóa học đã liên kết' : 'Đã liên kết với điểm đến'}
                en={kind === 'courses' ? 'Linked courses' : 'Linked to this destination'}
              />
            </strong>
            <span className="destination-content-selector__count">{selected.length}</span>
          </div>

          {selected.length > 0 ? (
            <ul className="dest-links-list">
              {selected.map((item, idx) => {
                const id = itemIdOf(kind, item);
                const status = item.missing ? 'UNAVAILABLE' : (item.status || (kind === 'culture' ? 'PUBLISHED' : ''));
                const itemVariants = kind === 'vocabulary'
                  ? (regionVariantsByWordId?.get(id) ?? variantsForRegion(item.regionalVariants, region))
                  : [];
                return (
                  <li className="dest-links-item" key={id}>
                    <div className="dest-links-item__info">
                      <strong>{itemTitle(kind, item, label)}</strong>
                      {kind === 'vocabulary' && itemVariants.length > 0 && (
                        <p className="dest-links-item__variant">
                          <span className="dest-links-item__variant-label"><DestinationRegion value={region} />:</span>{' '}
                          <span>{itemVariants.map((v) => v.word).join(', ')}</span>
                        </p>
                      )}
                      <div className="dest-links-item__meta">
                        <span>#{id}</span>
                        {item.pronunciation && <span>{item.pronunciation}</span>}
                        {item.code && <span className="font-mono">{item.code}</span>}
                        {item.level && <span className="font-bold text-[#EA580C]">{item.level}</span>}
                        {item.missing ? (
                          <span className="text-red-600 font-semibold">
                            <BilingualText vi="Không còn trong thư viện" en="Unavailable" />
                          </span>
                        ) : (
                          <>
                            {status && <AdminStatusBadge status={status} size="sm" />}
                            {kind === 'courses' && status && status !== 'PUBLISHED' && (
                              <span className="text-amber-700 font-medium">
                                <BilingualText vi="(Chưa xuất bản — ẩn với học viên)" en="(Unpublished — hidden from learners)" />
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    {editable && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          className="secondary"
                          style={{ minHeight: 30, height: 30, width: 30, minWidth: 30, padding: 0, display: 'inline-grid', placeItems: 'center' }}
                          disabled={idx === 0}
                          aria-label={label('Đưa lên', 'Move up')}
                          onClick={() => moveItem(idx, -1)}
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          style={{ minHeight: 30, height: 30, width: 30, minWidth: 30, padding: 0, display: 'inline-grid', placeItems: 'center' }}
                          disabled={idx === selected.length - 1}
                          aria-label={label('Đưa xuống', 'Move down')}
                          onClick={() => moveItem(idx, 1)}
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          style={{ minHeight: 30, height: 30, width: 30, minWidth: 30, padding: 0, display: 'inline-grid', placeItems: 'center', color: '#DC2626' }}
                          aria-label={label(`Bỏ liên kết ${itemTitle(kind, item, label)}`, `Unlink ${itemTitle(kind, item, label)}`)}
                          onClick={() => removeItem(id)}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="muted" style={{ fontSize: 12.5, padding: 14, border: '1px dashed #FED7AA', borderRadius: 10, background: '#FFFFFF' }}>
              <BilingualText
                vi={kind === 'courses' ? 'Chưa có khóa học nào được liên kết.' : 'Chưa có nội dung nào được liên kết trong nhóm này.'}
                en={kind === 'courses' ? 'No courses linked yet.' : 'No items linked in this group yet.'}
              />
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
