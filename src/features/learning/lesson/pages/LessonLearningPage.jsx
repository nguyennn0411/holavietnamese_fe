/**
 * Trang học bài: nội dung, hoạt động, sidebar, trợ lý AI, chuyển sang bài kiểm tra.
 */
import { BilingualText, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { learningService } from '@/features/learning/api/learningService';
import { useLearning } from '@/features/learning/lesson/hooks/useLearning';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { LessonSidebar } from '@/features/learning/lesson/components/LessonSidebar';
import { LessonContent } from '@/features/learning/lesson/components/LessonContent';
import { LessonNavigation } from '@/features/learning/lesson/components/LessonNavigation';
import { vocabularyService } from '@/features/vocabulary/api/vocabularyService';
import { LessonActivities } from '@/features/learning/lesson/components/LessonActivities';
import { LessonRelatedContent } from '@/features/learning/lesson/components/LessonRelatedContent';
import { useAiSidebar } from '@/features/ai/context/AiSidebarContext';
import { getLocalizedPair, getLocalizedText } from '@/features/learning/lesson/utils/lessonLocalization';
import { invalidateLessonCache } from '@/features/learning/lesson/utils/lessonCache';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronRight,
  AlertCircle,
  Lock,
  List,
} from 'lucide-react';

// Gửi ngữ cảnh bài học cho trợ lý AI.
function LessonContextSyncer({ lesson, course, contentLesson, courseId }) {
  const { setLearningContext } = useAiSidebar();
  const lang = useTextLanguage();
  useEffect(() => {
    if (lesson) {
      const rawContent = contentLesson?.content || lesson.content || lesson.summary || lesson.description || '';
      setLearningContext({
        courseId: courseId || course?.id,
        courseTitle: getLocalizedText(course, lang, 'title'),
        lessonId: lesson.id,
        lessonTitle: getLocalizedText(lesson, lang, 'title'),
        lessonContent: rawContent,
        vocabulary: lesson.vocabulary || contentLesson?.vocabulary || [],
      });
    }
    return () => {
      setLearningContext(null);
    };
  }, [lesson, course, contentLesson, courseId, lang, setLearningContext]);
  return null;
}

// Trang học bài.
export function LessonLearningPage() {
  useTextLanguage();
  const { courseId, lessonId } = useParams();
  return <LessonScreen key={courseId} courseId={courseId} lessonId={lessonId} />;
}

// Màn học một bài.
function LessonScreen({ courseId, lessonId }) {
  const navigate = useNavigate();
  const bLabel = useBilingualLabel();
  const resource = useLearning(courseId, lessonId);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [savingSelection, setSavingSelection] = useState(false);
  const [selectionAction, setSelectionAction] = useState(null);
  const [saveNotice, setSaveNotice] = useState(null);
  const [contentLesson, setContentLesson] = useState(null);
  const [activityNav, setActivityNav] = useState(null);
  const [courseProgressOverride, setCourseProgressOverride] = useState(null);
  const lessonContentRef = useRef(null);
  const saveNoticeTimeoutRef = useRef(null);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Reset per-lesson transient UI state when switching lessons
  useEffect(() => {
    setSelectionAction(null);
    setActivityNav(null);
  }, [lessonId]);

  // Clear local override once authoritative resource data refreshes
  useEffect(() => {
    if (resource.data?.progress) {
      setCourseProgressOverride(null);
    }
  }, [resource.data?.progress]);

  // Close mobile/tablet drawer on Escape and prevent background scroll while drawer is open
  useEffect(() => {
    const syncBodyScroll = () => {
      const isMobileDrawerOpen = sidebarOpen && window.innerWidth < 1024;
      document.body.style.overflow = isMobileDrawerOpen ? 'hidden' : '';
    };
    syncBodyScroll();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && sidebarOpen && window.innerWidth < 1024) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', syncBodyScroll);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', syncBodyScroll);
    };
  }, [sidebarOpen]);

  useEffect(() => () => window.clearTimeout(saveNoticeTimeoutRef.current), []);

  function showSaveNotice(type, payload = {}) {
    window.clearTimeout(saveNoticeTimeoutRef.current);
    setSaveNotice({ type, ...payload });
    saveNoticeTimeoutRef.current = window.setTimeout(() => setSaveNotice(null), 5000);
  }

  function captureSelectedVocabulary() {
    window.setTimeout(() => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        setSelectionAction(null);
        return;
      }

      const range = selection.getRangeAt(0);
      if (!lessonContentRef.current?.contains(range.commonAncestorContainer)) {
        setSelectionAction(null);
        return;
      }

      const word = selection.toString().replace(/\s+/g, ' ').trim();
      if (!word || word.length > 200) {
        setSelectionAction(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      setSelectionAction({
        word,
        context: (range.commonAncestorContainer.parentElement?.textContent || word)
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 500),
        left: Math.min(Math.max(rect.left + rect.width / 2, 88), window.innerWidth - 88),
        top: Math.max(rect.top - 12, 56),
      });
    }, 0);
  }

  async function saveSelectedVocabulary(selection = selectionAction) {
    if (!selection?.word || savingSelection) return;
    setSavingSelection(true);
    setSaveNotice(null);
    window.getSelection()?.removeAllRanges();
    try {
      const enriched = await vocabularyService.enrichWord({
        word: selection.word,
        context: selection.context,
        lessonTitle: resource.data?.lesson?.titleVi || resource.data?.lesson?.title || '',
      });
      await vocabularyService.add({
        lessonId: Number(lessonId),
        word: selection.word,
        meaning: enriched.meaning,
        pronunciation: enriched.pronunciation || '',
        exampleSentence: enriched.exampleSentence || '',
        note: enriched.note || '',
      });
      showSaveNotice('success', { word: selection.word });
    } catch (e) {
      showSaveNotice('error', { word: selection.word, errorDetail: e.message || '' });
    } finally {
      setSavingSelection(false);
      setSelectionAction(null);
    }
  }

  function saveSelectionFromPointer(event) {
    event.preventDefault();
    event.stopPropagation();
    void saveSelectedVocabulary(selectionAction);
  }

  function saveSelectionFromKeyboard(event) {
    if (event.detail === 0) void saveSelectedVocabulary(selectionAction);
  }

  async function complete() {
    setPending(true);
    setError('');
    try {
      await learningService.complete(lessonId);
      resource.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  }

  const handleActivityProgress = useCallback((result, currentLesson) => {
    if (!result) return;
    if (result.courseProgress) {
      setCourseProgressOverride(result.courseProgress);
      resource.updateCourseProgress?.(result.courseProgress);
    }
    const lessonJustCompleted = Boolean(
      result.newlyCompleted ||
      result.newlyCourseCompleted ||
      (result.completed && !currentLesson?.isCompleted && currentLesson?.learningStatus !== 'COMPLETED')
    );
    if (lessonJustCompleted) {
      invalidateLessonCache(courseId, currentLesson?.id);
      resource.reload();
    }
  }, [courseId, resource]);

  return (
    <ResourceState resource={resource} accessCourseId={courseId}>
      {({ course, lesson, lessons, progress, locked, requiredLesson }) => {
        if (locked) {
          const requiredLessonUrl = requiredLesson
            ? `/courses/${courseId}/lessons/${requiredLesson.id}`
            : `/courses/${courseId}`;
          const reqTitle = requiredLesson ? getLocalizedPair(requiredLesson, 'title') : null;

          return (
            <section className="max-w-2xl mx-auto rounded-2xl border border-amber-200 bg-white p-6 sm:p-8 text-center space-y-5">
              <div className="w-12 h-12 mx-auto rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
                <Lock size={22} aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h1 className="text-xl sm:text-2xl font-bold text-[#1E293B] m-0">
                  <BilingualText vi="Bài học chưa được mở khóa" en="Lesson is locked" />
                </h1>
                <p className="text-sm text-[#64748B] m-0">
                  <BilingualText
                    vi={reqTitle
                      ? `Bạn cần hoàn thành “${reqTitle.vi}” trước khi học bài này.`
                      : 'Bạn cần hoàn thành các bài học đứng trước trước khi học bài này.'}
                    en={reqTitle
                      ? `Complete “${reqTitle.en}” before opening this lesson.`
                      : 'Complete the previous lessons before opening this lesson.'}
                  />
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <Link className="button secondary" to={`/courses/${courseId}`}>
                  <ArrowLeft size={14} aria-hidden="true" />
                  <BilingualText vi="Về khóa học" en="Back to course" />
                </Link>
                <Link className="button" to={requiredLessonUrl}>
                  <BilingualText vi="Học bài cần hoàn thành" en="Open required lesson" />
                </Link>
              </div>
            </section>
          );
        }

        const effectiveProgress = courseProgressOverride || progress;
        const completedLessons = effectiveProgress?.completedLessons ?? 0;
        const totalLessons = effectiveProgress?.totalLessons ?? lessons.length;
        const courseProgressPercent =
          effectiveProgress?.progressPercentage ??
          (totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0);

        const courseTitlePair = getLocalizedPair(course, 'title', {
          vi: 'Khóa học',
          en: 'Course',
        });

        const activeLessonState =
          activityNav && String(activityNav.lessonId) === String(lesson.id) ? activityNav : null;
        const isLoadingActivities = Boolean(activeLessonState ? activeLessonState.loading : true);

        // Merge bilingual metadata from loaded contentLesson into the active lesson
        // so Sidebar and Breadcrumb always resolve the exact same localized lesson title.
        const activeContentMeta =
          contentLesson && String(contentLesson.id) === String(lesson.id) ? contentLesson : null;
        const mergedCurrentLesson = activeContentMeta
          ? {
              ...lesson,
              title: activeContentMeta.title || lesson.title,
              titleVi: activeContentMeta.titleVi || lesson.titleVi,
              titleEn: activeContentMeta.titleEn || lesson.titleEn,
              estimatedDuration: activeContentMeta.estimatedDuration || lesson.estimatedDuration,
            }
          : lesson;
        const mergedLessons = activeContentMeta
          ? lessons.map((item) =>
              String(item.id) === String(lesson.id) ? { ...item, ...mergedCurrentLesson } : item
            )
          : lessons;
        const unifiedLessonTitlePair = getLocalizedPair(mergedCurrentLesson, 'title', {
          vi: `Bài ${mergedCurrentLesson.lessonOrder || ''}`.trim(),
          en: `Lesson ${mergedCurrentLesson.lessonOrder || ''}`.trim(),
        });

        return (
          <>
            <LessonContextSyncer lesson={mergedCurrentLesson} course={course} contentLesson={contentLesson} courseId={courseId} />
            <div className="lesson-learning-screen w-full max-w-none space-y-4">
              {/* ===================== WARM HOLAVIETNAMESE TOP BAR ===================== */}
              <header className="bg-[#FFFDF9]/95 backdrop-blur-md rounded-2xl border border-[#E8E5DF] px-3.5 py-2.5 sm:px-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs sticky top-2 z-30">
                {/* Left: Back to course | Localized course title */}
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Link
                    to={`/courses/${courseId}`}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#FFF7E8] hover:bg-[#FFF2D6] border border-[#E8E5DF] text-[#253044] text-xs font-semibold transition-colors no-underline shrink-0"
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span className="hidden sm:inline">
                      <BilingualText vi="Về khóa học" en="Back to course" />
                    </span>
                  </Link>

                  <div className="h-4 w-px bg-[#E8E5DF] hidden sm:block shrink-0" aria-hidden="true" />

                  <h1 className="text-sm sm:text-[15px] font-bold text-[#253044] truncate m-0 min-w-0">
                    <BilingualText vi={courseTitlePair.vi} en={courseTitlePair.en} />
                  </h1>
                </div>

                {/* Right: Course progress + Mobile drawer trigger */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <div
                    className="flex items-center gap-2 px-3 py-1 rounded-xl bg-[#FFF7E8]/80 border border-[#E8E5DF] text-xs text-[#253044]"
                    title={bLabel(
                      `${completedLessons}/${totalLessons} bài đã hoàn thành (${courseProgressPercent}%)`,
                      `${completedLessons}/${totalLessons} lessons completed (${courseProgressPercent}%)`
                    )}
                  >
                    <CheckCircle2 size={14} className="text-emerald-600 shrink-0" aria-hidden="true" />
                    <span className="font-semibold tabular-nums">
                      {completedLessons}/{totalLessons}{' '}
                      <span className="hidden md:inline font-normal text-[#64748B]">
                        <BilingualText vi="bài" en="lessons" />
                      </span>
                    </span>
                    <div className="w-16 h-1.5 bg-[#E8E5DF] rounded-full overflow-hidden hidden sm:block">
                      <div
                        className="lesson-progress-fill h-full bg-gradient-to-r from-[#FF7A00] to-[#FFA000] rounded-full"
                        style={{ width: `${courseProgressPercent}%` }}
                      />
                    </div>
                    <span className="font-bold text-[#EA580C] tabular-nums hidden sm:inline">
                      {courseProgressPercent}%
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSidebarOpen((v) => !v)}
                    className="secondary lesson-roadmap-toggle lg:hidden ml-auto inline-flex !h-9 !w-9 !min-h-0 items-center justify-center !rounded-xl !border !border-[#E8E5DF] !bg-white hover:!bg-[#FFF7E8] hover:!border-[#FED7AA] !p-0 !text-[#253044] cursor-pointer lesson-roadmap-toggle-btn"
                    title={
                      sidebarOpen
                        ? bLabel('Ẩn nội dung khóa học', 'Hide course content')
                        : bLabel('Mở nội dung khóa học', 'Show course content')
                    }
                    aria-label={
                      sidebarOpen
                        ? bLabel('Ẩn nội dung khóa học', 'Hide course content')
                        : bLabel('Mở nội dung khóa học', 'Show course content')
                    }
                    aria-expanded={sidebarOpen}
                  >
                    <List size={16} aria-hidden="true" />
                  </button>
                </div>
              </header>

              {/* Reactive vocabulary save toast */}
              {saveNotice && (
                <div
                  role={saveNotice.type === 'success' ? 'status' : 'alert'}
                  aria-live={saveNotice.type === 'success' ? 'polite' : 'assertive'}
                  className={`fixed bottom-5 right-5 z-[80] max-w-sm px-3.5 py-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg ${
                    saveNotice.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {saveNotice.type === 'success'
                    ? <Check size={16} className="text-emerald-600 shrink-0" aria-hidden="true" />
                    : <AlertCircle size={16} className="text-rose-600 shrink-0" aria-hidden="true" />}
                  <span>
                    {saveNotice.type === 'success' ? (
                      <BilingualText
                        vi={`Đã dịch và lưu “${saveNotice.word}” vào sổ tay thành công.`}
                        en={`Successfully translated and saved “${saveNotice.word}” to your notebook.`}
                      />
                    ) : (
                      <BilingualText
                        vi={`Lưu “${saveNotice.word}” thất bại. ${saveNotice.errorDetail || 'Vui lòng thử lại.'}`}
                        en={`Failed to save “${saveNotice.word}”. ${saveNotice.errorDetail || 'Please try again.'}`}
                      />
                    )}
                  </span>
                </div>
              )}

              {error && (
                <p role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold m-0">
                  <BilingualText>{error}</BilingualText>
                </p>
              )}

              {/* ===================== TWO-COLUMN WORKSPACE ===================== */}
              <div className="relative">
                <div className="flex gap-5 items-start">
                  {/* Desktop Persistent Collapsible Sidebar (smooth width transition, preserves scroll position) */}
                  <aside
                    className={`lesson-sidebar-shell shrink-0 hidden lg:block sticky top-16 self-start ${
                      sidebarOpen ? '' : 'is-collapsed'
                    }`}
                    aria-hidden={!sidebarOpen}
                  >
                    <div className="lesson-sidebar-shell__inner">
                      <LessonSidebar
                        lessons={mergedLessons}
                        courseId={courseId}
                        currentId={lesson.id}
                        onClose={() => setSidebarOpen(false)}
                        course={course}
                        courseProgress={effectiveProgress}
                        currentLessonActivities={activeLessonState?.activities || []}
                        isLoadingActivities={isLoadingActivities}
                        activeActivityId={activeLessonState?.activeActivityId ?? null}
                        activityProgress={activeLessonState?.progress || null}
                        onSelectActivity={activeLessonState?.selectActivity || null}
                        lockedActivityIds={activeLessonState?.lockedActivityIds || null}
                      />
                    </div>
                  </aside>

                  {!sidebarOpen && (
                    <aside className="hidden lg:flex w-10 shrink-0 sticky top-16 self-start justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setSidebarOpen(true)}
                        className="secondary lesson-roadmap-toggle lesson-roadmap-toggle-btn lesson-roadmap-toggle-btn--expand inline-flex !h-9 !w-9 !min-h-0 items-center justify-center !rounded-full !border !border-[#E8E5DF] !bg-white !p-0 !text-[#253044] shadow-xs hover:!bg-[#FFF7E8] hover:!border-[#FED7AA] hover:!text-[#EA580C] cursor-pointer transition-colors"
                        title={bLabel('Mở lộ trình khóa học', 'Show course content')}
                        aria-label={bLabel('Mở lộ trình khóa học', 'Show course content')}
                        aria-expanded="false"
                      >
                        <ChevronRight size={17} aria-hidden="true" />
                      </button>
                    </aside>
                  )}

                  {/* Active Learning Content */}
                  <main
                    ref={lessonContentRef}
                    className="flex-1 min-w-0 space-y-4"
                    onMouseUp={captureSelectedVocabulary}
                    onTouchEnd={captureSelectedVocabulary}
                  >
                    <LessonActivities
                      hideActivityTabs
                      lessonTitleOverride={unifiedLessonTitlePair}
                      onLessonLoaded={setContentLesson}
                      onActivityStateChange={setActivityNav}
                      onProgress={(result) => handleActivityProgress(result, lesson)}
                      lessonId={lesson.id}
                      courseId={courseId}
                      nextLessonId={lesson.nextLessonId}
                      onNextLesson={() => {
                        if (lesson.nextLessonId) {
                          navigate(`/courses/${courseId}/lessons/${lesson.nextLessonId}`);
                        }
                      }}
                      fallback={
                        <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6 shadow-xs">
                          <LessonContent lesson={mergedCurrentLesson} />
                        </div>
                      }
                    />

                    <LessonRelatedContent lessonId={lesson.id} />

                    <LessonNavigation
                      lesson={lesson}
                      pending={pending}
                      onComplete={complete}
                      courseId={courseId}
                      showComplete={String(contentLesson?.id) === String(lesson.id) && !contentLesson.activities?.length}
                    />
                  </main>
                </div>

                {/* Mobile / Tablet Accessible Drawer (smooth slide + backdrop fade) */}
                <div
                  className={`lesson-drawer-root lg:hidden fixed inset-0 z-50 flex ${
                    sidebarOpen ? 'is-open' : ''
                  }`}
                  role="dialog"
                  aria-modal={sidebarOpen}
                  aria-hidden={!sidebarOpen}
                  aria-label={bLabel('Nội dung khóa học', 'Course content')}
                >
                  <div
                    className="lesson-drawer-backdrop fixed inset-0 bg-black/45"
                    onClick={() => setSidebarOpen(false)}
                  />
                  <div className="lesson-drawer-panel relative w-full max-w-[320px] sm:max-w-[360px] bg-white h-full shadow-xl z-10 flex flex-col">
                    <LessonSidebar
                      lessons={mergedLessons}
                      courseId={courseId}
                      currentId={lesson.id}
                      onClose={() => setSidebarOpen(false)}
                      course={course}
                      courseProgress={effectiveProgress}
                      currentLessonActivities={activeLessonState?.activities || []}
                      isLoadingActivities={isLoadingActivities}
                      activeActivityId={activeLessonState?.activeActivityId ?? null}
                      activityProgress={activeLessonState?.progress || null}
                      onSelectActivity={activeLessonState?.selectActivity || null}
                      lockedActivityIds={activeLessonState?.lockedActivityIds || null}
                      isDrawer
                    />
                  </div>
                </div>
              </div>

              {selectionAction && (
                <button
                  type="button"
                  className="fixed z-[70] -translate-x-1/2 -translate-y-full inline-flex items-center gap-1.5 !h-9 !min-h-0 !px-3.5 !py-0 !rounded-lg !border !border-[#F97316] !bg-[#F97316] hover:!bg-[#C2410C] !text-white !text-xs !font-semibold shadow-lg"
                  style={{ left: selectionAction.left, top: selectionAction.top }}
                  onPointerDown={saveSelectionFromPointer}
                  onClick={saveSelectionFromKeyboard}
                  disabled={savingSelection}
                  aria-label={bLabel(`Lưu “${selectionAction.word}” vào sổ tay`, `Save “${selectionAction.word}” to notebook`)}
                >
                  <Bookmark size={14} className="text-white" aria-hidden="true" />
                  <BilingualText
                    vi={savingSelection ? 'AI đang dịch và lưu…' : 'AI dịch & lưu vào sổ tay'}
                    en={savingSelection ? 'AI is translating and saving…' : 'AI translate & save'}
                  />
                </button>
              )}
            </div>
          </>
        );
      }}
    </ResourceState>
  );
}

export default LessonLearningPage;
