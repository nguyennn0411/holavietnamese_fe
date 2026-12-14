/**
 * Sidebar bài học: danh sách chương/bài/hoạt động, trạng thái khóa/hoàn thành.
 */
import { useState, useRef, useEffect, useMemo } from 'react';
import { BilingualText, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { Link } from 'react-router-dom';
import {
  formatDurationPair,
  getActivityTypePair,
  getLocalizedPair,
  getLocalizedText,
} from '@/features/learning/lesson/utils/lessonLocalization';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  FileText,
  Headphones,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Mic,
  Search,
  Video,
  CheckSquare,
  X,
} from 'lucide-react';
import '../styles/lesson-workspace.css';

const SIDEBAR_PRACTICE_TYPES = new Set([
  'MULTIPLE_CHOICE',
  'FILL_BLANK',
  'MATCHING',
  'REORDER_SENTENCE',
  'LISTEN_AND_CHOOSE',
  'LISTEN_AND_TYPE',
  'LISTENING',
  'TRANSLATION',
  'PRACTICE',
]);

// Icon theo loại hoạt động.
function getSidebarActivityIcon(type) {
  const key = String(type || '').toUpperCase();
  if (key === 'VIDEO') return Video;
  if (key === 'AUDIO' || key === 'LISTENING' || key === 'LISTEN_AND_CHOOSE' || key === 'LISTEN_AND_TYPE' || key === 'SOUND_PATTERN') return Headphones;
  if (key === 'IMAGE') return ImageIcon;
  if (key === 'DIALOGUE' || key === 'AI_CONVERSATION' || key === 'AI_ROLEPLAY') return MessageCircle;
  if (key === 'PRONUNCIATION') return Mic;
  if (key === 'VOCABULARY' || key === 'FLASHCARD') return BookOpen;
  if (key === 'GRAMMAR' || key === 'TEXT') return FileText;
  if (key === 'QUIZ') return Award;
  if (SIDEBAR_PRACTICE_TYPES.has(key)) return CheckSquare;
  return BookOpen;
}

// Sidebar.
export function LessonSidebar({
  lessons = [],
  courseId,
  currentId,
  onClose,
  course = null,
  courseTitle = '',
  courseProgress = null,
  isDrawer = false,
  lessonLinkBuilder,
  currentLessonActivities = [],
  isLoadingActivities = false,
  activeActivityId = null,
  activityProgress = null,
  onSelectActivity = null,
  lockedActivityIds = null,
}) {
  const lang = useTextLanguage();
  const bLabel = useBilingualLabel();
  const [searchQuery, setSearchQuery] = useState('');
  const [currentExpanded, setCurrentExpanded] = useState(true);
  const activeActivityRef = useRef(null);
  const activeLessonRef = useRef(null);
  const listContainerRef = useRef(null);
  const lastScrolledTargetRef = useRef('');

  // Automatically expand the newly selected lesson when switching lessons
  useEffect(() => {
    setCurrentExpanded(true);
  }, [currentId]);

  const completedCount = useMemo(() => {
    if (typeof courseProgress?.completedLessons === 'number') {
      return courseProgress.completedLessons;
    }
    return lessons.filter((l) => l.isCompleted || l.learningStatus === 'COMPLETED').length;
  }, [lessons, courseProgress?.completedLessons]);

  const totalCount = courseProgress?.totalLessons ?? lessons.length;
  const progressPercent =
    typeof courseProgress?.progressPercentage === 'number'
      ? courseProgress.progressPercentage
      : totalCount > 0
      ? Math.round((completedCount / totalCount) * 100)
      : 0;

  const resolvedCourseTitle = useMemo(() => {
    if (course) {
      return getLocalizedPair(course, 'title', { vi: courseTitle, en: courseTitle });
    }
    return { vi: courseTitle, en: courseTitle };
  }, [course, courseTitle]);

  const completedActivityIds = useMemo(() => {
    const ids = new Set();
    (activityProgress?.activities || []).forEach((item) => {
      if (item.status === 'COMPLETED') {
        ids.add(String(item.activityId));
      }
    });
    return ids;
  }, [activityProgress]);

  const filteredLessons = useMemo(() => {
    if (!searchQuery.trim()) return lessons;
    const query = searchQuery.toLowerCase().trim();
    return lessons.filter((l, idx) => {
      const order = String(l.lessonOrder || idx + 1);
      const pair = getLocalizedPair(l, 'title');
      return (
        order.includes(query) ||
        pair.vi.toLowerCase().includes(query) ||
        pair.en.toLowerCase().includes(query)
      );
    });
  }, [lessons, searchQuery]);

  // Bring newly selected lesson or activity into view ONLY inside the sidebar scroll container
  // and ONLY when selection actually changes (never on progress updates or language switches).
  useEffect(() => {
    const scrollKey = `${currentId}:${activeActivityId ?? ''}`;
    if (lastScrolledTargetRef.current === scrollKey) return;

    const container = listContainerRef.current;
    const target = (currentExpanded ? activeActivityRef.current : null) || activeLessonRef.current;
    if (!container || !target) return;

    lastScrolledTargetRef.current = scrollKey;

    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const isAbove = targetRect.top < containerRect.top + 16;
    const isBelow = targetRect.bottom > containerRect.bottom - 16;

    if (isAbove || isBelow) {
      const offsetTop = targetRect.top - containerRect.top + container.scrollTop;
      const desiredTop = Math.max(0, offsetTop - container.clientHeight / 2 + target.clientHeight / 2);
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      container.scrollTo({ top: desiredTop, behavior: prefersReduced ? 'auto' : 'smooth' });
    }
  }, [currentId, activeActivityId, currentExpanded]);

  const courseTitleText = lang === 'vi' ? resolvedCourseTitle.vi : resolvedCourseTitle.en;
  const supportsNestedActivities = typeof onSelectActivity === 'function' || isLoadingActivities || currentLessonActivities.length > 0;

  return (
    <nav
      className={`lesson-roadmap-card w-full bg-white flex flex-col select-none shadow-xs ${
        isDrawer
          ? 'h-full border-0 rounded-none'
          : 'h-[calc(100vh-132px)] max-h-[860px] min-h-[480px] rounded-2xl border border-[#E8E5DF] overflow-hidden'
      }`}
      aria-label={bLabel('Nội dung khóa học', 'Course content')}
    >
      {/* ==================== WARM HOLAVIETNAMESE HEADER ==================== */}
      <div className="shrink-0 bg-gradient-to-b from-[#FFFDF9] to-[#FFF7E8]/60 border-b border-[#E8E5DF] px-4 py-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#FFF2D6] border border-[#FFE0B5] flex items-center justify-center text-[#FF7A00] shrink-0">
              <BookOpen size={14} aria-hidden="true" />
            </div>
            <h2 className="text-[13.5px] font-bold text-[#253044] tracking-tight m-0 truncate">
              <BilingualText vi="Nội dung khóa học" en="Course content" />
            </h2>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={
                isDrawer
                  ? bLabel('Đóng nội dung khóa học', 'Close course content')
                  : bLabel('Thu gọn lộ trình khóa học', 'Collapse course content')
              }
              title={
                isDrawer
                  ? bLabel('Đóng nội dung khóa học', 'Close course content')
                  : bLabel('Thu gọn lộ trình khóa học', 'Collapse course content')
              }
              className="secondary lesson-roadmap-toggle lesson-roadmap-toggle-btn inline-flex !h-7 !w-7 !min-h-0 shrink-0 items-center justify-center !rounded-full !border !border-[#E8E5DF] !bg-white !p-0 !text-[#253044] hover:!bg-[#FFF7E8] hover:!border-[#FFE0B5] hover:!text-[#EA580C] cursor-pointer transition-colors"
            >
              {isDrawer ? (
                <X size={15} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <ChevronLeft size={15} strokeWidth={2.2} aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {courseTitleText && (
          <p
            className="text-[13px] font-semibold text-[#253044] leading-snug m-0 break-words"
            title={courseTitleText}
          >
            {courseTitleText}
          </p>
        )}

        {/* Compact Progress Summary */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#253044]">
              <CheckCircle2 size={13} className="text-[#059669] shrink-0" aria-hidden="true" />
              <span>
                <BilingualText
                  vi={`${completedCount}/${totalCount} bài hoàn thành`}
                  en={`${completedCount}/${totalCount} lessons completed`}
                />
              </span>
            </span>
            <span className="font-bold text-[#EA580C] text-xs tabular-nums">
              {progressPercent}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#EFECE6] overflow-hidden">
            <div
              className="lesson-progress-fill h-full rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FFA000]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Search lessons when course has > 5 lessons */}
        {totalCount > 5 && (
          <div className="relative pt-0.5">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bLabel('Tìm bài học...', 'Search lessons...')}
              aria-label={bLabel('Tìm bài học', 'Search lessons')}
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-[#E8E5DF] rounded-xl placeholder:text-[#94A3B8] text-[#253044]"
            />
            {searchQuery && (
              <button
                className="secondary absolute right-2 top-1/2 -translate-y-1/2 hola-close-btn hola-close-btn--sm"
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={bLabel('Xóa tìm kiếm', 'Clear search')}
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* ==================== ORDERED LESSON SECTIONS (SOFT INSET CARDS) ==================== */}
      <div
        ref={listContainerRef}
        className="lesson-sidebar-scroll flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 space-y-2"
      >
        {filteredLessons.length === 0 ? (
          <div className="text-center py-8 px-4 text-xs text-[#64748B]">
            <BilingualText vi="Không tìm thấy bài học nào phù hợp." en="No matching lessons found." />
          </div>
        ) : (
          filteredLessons.map((lesson, idx) => {
            const isCurrent = String(lesson.id) === String(currentId);
            const isCompleted = lesson.isCompleted || lesson.learningStatus === 'COMPLETED';
            const isLocked = Boolean(lesson.isLocked) && !isCurrent;
            const lessonNumber = lesson.lessonOrder || idx + 1;
            const titlePair = getLocalizedPair(lesson, 'title', {
              vi: `Bài ${lessonNumber}`,
              en: `Lesson ${lessonNumber}`,
            });
            const lessonDurationPair = formatDurationPair(lesson.estimatedDuration);
            const showCurrentAccordion = isCurrent && supportsNestedActivities;
            const completedActCount =
              showCurrentAccordion && currentLessonActivities.length > 0
                ? currentLessonActivities.filter((act) => completedActivityIds.has(String(act.id))).length
                : 0;

            if (showCurrentAccordion) {
              return (
                <section
                  key={lesson.id || idx}
                  ref={activeLessonRef}
                  aria-label={getLocalizedText(lesson, lang, 'title')}
                >
                  <button
                    type="button"
                    onClick={() => setCurrentExpanded((prev) => !prev)}
                    aria-expanded={currentExpanded}
                    className="secondary lesson-sidebar-lesson-btn cursor-pointer"
                  >
                    <span
                      className={`mt-0.5 w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                        isCompleted
                          ? 'bg-emerald-100 text-[#059669]'
                          : 'bg-[#FF7A00] text-white'
                      }`}
                    >
                      {isCompleted ? <CheckCircle2 size={14} aria-hidden="true" /> : lessonNumber}
                    </span>

                    <span className="min-w-0 block text-left">
                      <span className="lesson-sidebar-lesson-title text-[#253044]">
                        <BilingualText vi={titlePair.vi} en={titlePair.en} />
                      </span>
                      <span className="block text-[11.5px] text-[#64748B] mt-0.5 font-normal">
                        {currentLessonActivities.length > 0 ? (
                          <BilingualText
                            vi={`${completedActCount}/${currentLessonActivities.length} hoạt động`}
                            en={`${completedActCount}/${currentLessonActivities.length} activities`}
                          />
                        ) : isLoadingActivities ? (
                          <BilingualText vi="Đang tải hoạt động…" en="Loading activities…" />
                        ) : null}
                        {lessonDurationPair && (
                          <>
                            {(currentLessonActivities.length > 0 || isLoadingActivities) ? ' · ' : ''}
                            <BilingualText vi={lessonDurationPair.vi} en={lessonDurationPair.en} />
                          </>
                        )}
                      </span>
                    </span>

                    <span className="mt-1 text-[#EA580C] shrink-0 flex justify-center">
                      <ChevronDown
                        size={15}
                        className={`lesson-chevron ${currentExpanded ? 'is-rotated' : ''}`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  <div
                    className={`lesson-accordion ${currentExpanded ? 'is-expanded' : ''}`}
                    aria-hidden={!currentExpanded}
                  >
                    <div className="lesson-accordion-inner">
                      {isLoadingActivities && currentLessonActivities.length === 0 ? (
                        <div
                          className="px-3 py-2.5 space-y-2.5"
                          role="status"
                          aria-label={bLabel('Đang tải danh sách hoạt động', 'Loading lesson activities')}
                        >
                          {[0, 1, 2].map((row) => (
                            <div key={row} className="flex items-center gap-2.5">
                              <span className="lesson-inline-skeleton-bar w-4 h-4 rounded-full shrink-0" />
                              <div className="flex-1 space-y-1.5">
                                <div className="lesson-inline-skeleton-bar h-3 w-4/5" />
                                <div className="lesson-inline-skeleton-bar h-2.5 w-2/5" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : currentLessonActivities.length > 0 ? (
                        <ul
                          className="lesson-sidebar-activity-list"
                          aria-label={bLabel('Danh sách hoạt động trong bài', 'Lesson activities')}
                        >
                          {currentLessonActivities.map((act, actIdx) => {
                            const isSelected = String(act.id) === String(activeActivityId);
                            const isActDone = completedActivityIds.has(String(act.id));
                            const isActLocked = !isSelected && Boolean(lockedActivityIds?.has(String(act.id)));
                            const Icon = isActLocked ? Lock : getSidebarActivityIcon(act.activityType);
                            const actTitlePair = getLocalizedPair(act, 'title', {
                              vi: `Hoạt động ${actIdx + 1}`,
                              en: `Activity ${actIdx + 1}`,
                            });
                            const typePair = getActivityTypePair(act.activityType);
                            const actDurationPair = formatDurationPair(act.estimatedDuration || act.durationMinutes);

                            return (
                              <li
                                key={act.id || actIdx}
                                className={`lesson-sidebar-activity-item ${isActDone ? 'is-completed' : ''}`}
                              >
                                <button
                                  type="button"
                                  ref={isSelected ? activeActivityRef : null}
                                  tabIndex={currentExpanded ? 0 : -1}
                                  aria-current={isSelected ? 'step' : undefined}
                                  disabled={isActLocked}
                                  title={isActLocked
                                    ? bLabel('Hoàn thành các hoạt động trước để mở khóa', 'Complete previous activities to unlock')
                                    : undefined}
                                  onClick={() => {
                                    onSelectActivity?.(actIdx);
                                    if (isDrawer) onClose?.();
                                  }}
                                  className={`secondary lesson-sidebar-activity-row ${isActLocked ? 'is-locked cursor-not-allowed' : 'cursor-pointer'} ${
                                    isSelected ? 'is-current' : isActDone ? 'is-completed' : ''
                                  }`}
                                >
                                  <span className="lesson-sidebar-activity-icon">
                                    {isActDone ? (
                                      <CheckCircle2
                                        size={15}
                                        className="lesson-check-icon text-[#059669]"
                                        aria-label={bLabel('Đã hoàn thành', 'Completed')}
                                      />
                                    ) : (
                                      <Icon
                                        size={14}
                                        className={isSelected ? 'text-[#EA580C]' : 'text-[#94A3B8]'}
                                        aria-label={isActLocked ? bLabel('Đã khóa', 'Locked') : undefined}
                                        aria-hidden={isActLocked ? undefined : 'true'}
                                      />
                                    )}
                                  </span>

                                  <span className="lesson-sidebar-activity-num">
                                    {actIdx + 1}.
                                  </span>

                                  <span className="lesson-sidebar-activity-body">
                                    <span className="lesson-sidebar-activity-title">
                                      <BilingualText vi={actTitlePair.vi} en={actTitlePair.en} />
                                    </span>
                                    <span className="lesson-sidebar-activity-meta">
                                      <BilingualText vi={typePair.vi} en={typePair.en} />
                                      {actDurationPair && (
                                        <>
                                          {' · '}
                                          <BilingualText vi={actDurationPair.vi} en={actDurationPair.en} />
                                        </>
                                      )}
                                    </span>
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </section>
              );
            }

            const LessonLink = isLocked ? 'div' : Link;
            return (
              <div
                key={lesson.id || idx}
                ref={isCurrent ? activeLessonRef : null}
              >
                <LessonLink
                  aria-current={isCurrent ? 'page' : undefined}
                  {...(isLocked
                    ? {
                        role: 'link',
                        'aria-disabled': true,
                        title: bLabel(
                          'Hoàn thành các bài trước để mở khóa',
                          'Complete previous lessons to unlock'
                        ),
                      }
                    : {
                        to: lessonLinkBuilder
                          ? lessonLinkBuilder(lesson)
                          : `/courses/${courseId}/lessons/${lesson.id}`,
                        onClick: () => {
                          if (isDrawer) onClose?.();
                        },
                      })}
                  className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-colors no-underline ${
                    isCurrent
                      ? 'bg-[#FFF7E8] border-[#FFE0B5] text-[#253044]'
                      : isLocked
                      ? 'bg-[#F9F8F6] border-transparent text-[#94A3B8] cursor-not-allowed'
                      : 'bg-white hover:bg-[#FFF8EB] border-transparent hover:border-[#EFECE6] text-[#253044]'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-100 text-[#059669]'
                        : isLocked
                        ? 'bg-[#EFECE6] text-[#94A3B8]'
                        : isCurrent
                        ? 'bg-[#FF7A00] text-white'
                        : 'bg-[#F5F2EC] text-[#64748B]'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 size={14} aria-hidden="true" />
                    ) : isLocked ? (
                      <Lock size={12} aria-hidden="true" />
                    ) : (
                      lessonNumber
                    )}
                  </span>

                  <div className="min-w-0 flex-1 text-left">
                    <p
                      className={`lesson-sidebar-lesson-title m-0 ${
                        isLocked ? 'text-[#94A3B8] font-medium' : 'text-[#253044]'
                      }`}
                    >
                      <BilingualText vi={titlePair.vi} en={titlePair.en} />
                    </p>
                    <div className="flex items-center flex-wrap gap-2 mt-0.5 text-[11.5px] text-[#64748B]">
                      {lessonDurationPair && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} aria-hidden="true" />
                          <BilingualText vi={lessonDurationPair.vi} en={lessonDurationPair.en} />
                        </span>
                      )}
                      {isCompleted && !isCurrent && (
                        <span className="text-[#059669] font-medium">
                          <BilingualText vi="Đã hoàn thành" en="Completed" />
                        </span>
                      )}
                      {isLocked && (
                        <span>
                          <BilingualText vi="Đã khóa" en="Locked" />
                        </span>
                      )}
                    </div>
                  </div>
                </LessonLink>
              </div>
            );
          })
        )}
      </div>
    </nav>
  );
}

export default LessonSidebar;
