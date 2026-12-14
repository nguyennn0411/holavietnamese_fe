/**
 * Quản lý danh sách khóa học liên quan.
 */
import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, CheckCircle2, Info, Plus, Search, X } from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { HolaNativeSelect } from '@/shared/components/common/HolaNativeSelect';
import { AdminStatusBadge } from '@/shared/components/common/AdminStatusBadge';
import { contentService } from '@/features/learning/api/contentService';

const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const courseIdOf = (item) => Number(item?.courseId ?? item?.id);

// Chuẩn hóa dữ liệu khóa học.
function normalizeCourseItem(item) {
  return {
    courseId: courseIdOf(item),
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
 * Component dung chung de quan ly danh sach khoa hoc lien ket truc tiep (cap Course)
 * va hien thi khoa hoc suy ra tu Lesson cho Dia diem, Van hoa va Tu vung.
 */
export function RelatedCoursesManager({
  selectedCourses = [],
  inferredCourses = [],
  onChange,
  editable = false,
  disabled = false,
  compact = false,
  titleVi = 'Khóa học liên quan',
  titleEn = 'Related courses',
  subtitleVi = 'Chọn các khóa học cấp Course để giới thiệu tới học viên (khác với liên kết từng bài học).',
  subtitleEn = 'Select courses to recommend to learners (distinct from lesson-level study links).',
  readOnlyNote,
}) {
  const label = useBilingualLabel();
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const fetchCourses = useCallback(async (signal) => {
    if (!editable) return;
    setLoading(true);
    setLoadError('');
    try {
      const response = await contentService.list(
        'courses',
        {
          q: query || undefined,
          level: levelFilter || undefined,
          status: statusFilter || undefined,
          page: 0,
          size: 30,
        },
        signal,
      );
      if (signal?.aborted) return;
      const rows = Array.isArray(response) ? response : response?.content || response?.items || [];
      setResults(rows.map(normalizeCourseItem).filter((item) => item.status !== 'ARCHIVED'));
    } catch (err) {
      if (signal?.aborted || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      setLoadError(err?.message || label('Không tải được danh sách khóa học.', 'Failed to load courses.'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [editable, query, levelFilter, statusFilter, label]);

  useEffect(() => {
    if (!editable) return undefined;
    const controller = new AbortController();
    fetchCourses(controller.signal);
    return () => controller.abort();
  }, [editable, fetchCourses]);

  const directIds = new Set(selectedCourses.map((c) => courseIdOf(c)));
  const availableCourses = results.filter((item) => !directIds.has(item.courseId));

  const addCourse = (item) => {
    if (!editable || disabled) return;
    const normalized = normalizeCourseItem(item);
    if (directIds.has(normalized.courseId)) return;
    onChange?.([...selectedCourses, normalized]);
  };

  const removeCourse = (courseId) => {
    if (!editable || disabled) return;
    onChange?.(selectedCourses.filter((item) => courseIdOf(item) !== courseId));
  };

  const moveCourse = (index, delta) => {
    if (!editable || disabled) return;
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= selectedCourses.length) return;
    const next = [...selectedCourses];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onChange?.(next);
  };

  return (
    <section
      className={`rounded-2xl border border-[#E2E8F0] bg-white ${compact ? 'p-4' : 'p-5'} space-y-4`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="m-0 text-[15px] font-bold text-[#0F172A] flex items-center gap-2">
            <BookOpen size={16} className="text-[#EA580C]" />
            <BilingualText vi={titleVi} en={titleEn} />
          </h3>
          <p className="m-0 mt-1 text-xs text-slate-500 leading-relaxed">
            <BilingualText vi={subtitleVi} en={subtitleEn} />
          </p>
        </div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA]">
          {selectedCourses.length} <BilingualText vi="liên kết trực tiếp" en="direct" />
        </span>
      </div>

      {!editable && readOnlyNote && (
        <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
          <Info size={14} className="mt-0.5 shrink-0 text-slate-500" />
          <span>{readOnlyNote}</span>
        </div>
      )}

      {editable && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
          <div className={`grid gap-2 ${compact ? 'grid-cols-1 sm:grid-cols-[1fr_auto]' : 'grid-cols-1 sm:grid-cols-[1.5fr_auto_auto_auto]'}`}>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  aria-label={label('Tìm khóa học', 'Search courses')}
                  value={searchInput}
                  disabled={disabled}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setQuery(searchInput.trim());
                    }
                  }}
                  placeholder={label('Tìm theo tên hoặc mã khóa học...', 'Search by course title or code...')}
                  className="w-full"
                />
              </div>
              <button
                type="button"
                className="secondary shrink-0 inline-flex items-center gap-1.5"
                disabled={disabled}
                onClick={() => setQuery(searchInput.trim())}
              >
                <Search size={14} />
                <BilingualText vi="Tìm" en="Search" />
              </button>
            </div>

            <HolaNativeSelect
              aria-label={label('Lọc theo trình độ', 'Filter by level')}
              value={levelFilter}
              disabled={disabled}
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
              disabled={disabled}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">{label('Tất cả trạng thái', 'All statuses')}</option>
              <option value="PUBLISHED">{label('Đã xuất bản (PUBLISHED)', 'Published')}</option>
              <option value="DRAFT">{label('Bản nháp (DRAFT)', 'Draft')}</option>
              <option value="REVIEW">{label('Chờ duyệt (REVIEW)', 'In Review')}</option>
            </HolaNativeSelect>
          </div>

          {loadError ? (
            <p className="m-0 text-xs text-red-600">{loadError}</p>
          ) : loading ? (
            <p className="m-0 text-xs text-slate-500">
              <BilingualText vi="Đang tìm khóa học..." en="Searching courses..." />
            </p>
          ) : availableCourses.length > 0 ? (
            <ul className={`m-0 p-0 list-none space-y-1.5 overflow-y-auto ${compact ? 'max-h-44' : 'max-h-56'}`}>
              {availableCourses.map((course) => (
                <li
                  key={course.courseId}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-[13px] text-slate-900 truncate">
                        <BilingualText vi={course.titleVi} en={course.title} />
                      </strong>
                      {course.level && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-50 text-[#EA580C] border border-orange-200">
                          {course.level}
                        </span>
                      )}
                      {course.code && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-600">
                          {course.code}
                        </span>
                      )}
                      <AdminStatusBadge status={course.status} size="sm" />
                    </div>
                    {course.status !== 'PUBLISHED' && (
                      <small className="block text-[11px] text-amber-700 mt-0.5">
                        <BilingualText
                          vi="Khóa học chưa xuất bản — chỉ hiển thị cho học viên sau khi xuất bản."
                          en="Unpublished course — visible to learners only once published."
                        />
                      </small>
                    )}
                  </div>
                  <button
                    type="button"
                    className="secondary shrink-0 inline-flex items-center gap-1 text-xs"
                    disabled={disabled}
                    onClick={() => addCourse(course)}
                  >
                    <Plus size={13} />
                    <BilingualText vi="Liên kết" en="Link" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 rounded-lg border border-dashed border-slate-300 bg-white p-3 text-xs text-slate-500 text-center">
              <BilingualText vi="Không tìm thấy khóa học khả dụng." en="No matching available courses found." />
            </p>
          )}
        </div>
      )}

      {/* Direct course-level links */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          <span>
            <BilingualText vi="Khóa học liên kết trực tiếp" en="Directly linked courses" />
          </span>
          <span>{selectedCourses.length}</span>
        </div>

        {selectedCourses.length > 0 ? (
          <ul className="m-0 p-0 list-none space-y-2">
            {selectedCourses.map((course, idx) => {
              const cid = courseIdOf(course);
              return (
                <li
                  key={cid}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[#FED7AA] bg-[#FFFDF9] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-[13px] text-slate-900">
                        <BilingualText vi={course.titleVi || course.title} en={course.title || course.titleVi} />
                      </strong>
                      {course.level && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-[#EA580C]">
                          {course.level}
                        </span>
                      )}
                      {course.code && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white text-slate-600 border border-slate-200">
                          {course.code}
                        </span>
                      )}
                      <AdminStatusBadge status={course.status || 'PUBLISHED'} size="sm" />
                    </div>
                  </div>
                  {editable && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        className="secondary !min-h-0 !h-7 !w-7 !p-0 inline-flex items-center justify-center"
                        disabled={disabled || idx === 0}
                        aria-label={label('Đưa lên', 'Move up')}
                        onClick={() => moveCourse(idx, -1)}
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className="secondary !min-h-0 !h-7 !w-7 !p-0 inline-flex items-center justify-center"
                        disabled={disabled || idx === selectedCourses.length - 1}
                        aria-label={label('Đưa xuống', 'Move down')}
                        onClick={() => moveCourse(idx, 1)}
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className="secondary !min-h-0 !h-7 !w-7 !p-0 inline-flex items-center justify-center text-red-600"
                        disabled={disabled}
                        aria-label={label(`Bỏ liên kết ${course.titleVi || course.title}`, `Unlink ${course.title || course.titleVi}`)}
                        onClick={() => removeCourse(cid)}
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
          <p className="m-0 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-500">
            <BilingualText vi="Chưa có khóa học liên kết trực tiếp." en="No direct course links yet." />
          </p>
        )}
      </div>

      {/* Lesson-inferred courses (read-only informational distinction) */}
      {inferredCourses.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            <span>
              <BilingualText vi="Suy ra tự động từ bài học (Lesson)" en="Automatically derived from lessons" />
            </span>
            <span>{inferredCourses.length}</span>
          </div>
          <p className="m-0 text-[11.5px] text-slate-500">
            <BilingualText
              vi="Các khóa học có bài học đã gắn nội dung này. Khi hiển thị cho học viên, hệ thống tự gộp và không hiển thị trùng với liên kết trực tiếp."
              en="Courses containing lessons linked to this content. Learner pages automatically deduplicate them with direct course links."
            />
          </p>
          <ul className="m-0 p-0 list-none space-y-1.5">
            {inferredCourses.map((course) => {
              const cid = courseIdOf(course);
              const alsoDirect = directIds.has(cid);
              return (
                <li
                  key={`inferred-${cid}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-slate-800">
                        <BilingualText vi={course.titleVi || course.title} en={course.title || course.titleVi} />
                      </strong>
                      {course.level && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-200/80 text-slate-700">
                          {course.level}
                        </span>
                      )}
                      <AdminStatusBadge status={course.status || 'PUBLISHED'} size="sm" />
                      {alsoDirect && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={11} />
                          <BilingualText vi="Đã có ở liên kết trực tiếp" en="Also direct-linked" />
                        </span>
                      )}
                    </div>
                    <small className="block text-[11px] text-slate-500 mt-0.5">
                      <BilingualText
                        vi={`Từ ${course.lessonCount || 1} bài học${course.lessonTitles ? `: ${course.lessonTitles}` : ''}`}
                        en={`From ${course.lessonCount || 1} lesson(s)${course.lessonTitles ? `: ${course.lessonTitles}` : ''}`}
                      />
                    </small>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
