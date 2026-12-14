/**
 * Phần hoạt động của bài học: danh sách hoạt động, khu làm bài (từ vựng, đọc, luyện tập…),
 * đánh dấu hoàn thành và chuyển hoạt động.
 */
import { stopVietnameseSpeech, speakWithVietnameseVoice } from '@/utils/speech';
import { BilingualText, bilingualLabel, useBilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import {
  getActivityTypePair,
  getLocalizedPair,
} from '@/features/learning/lesson/utils/lessonLocalization';
import {
  fetchLessonContentCached,
  getCachedLessonContent,
  updateCachedLessonProgress,
} from '@/features/learning/lesson/utils/lessonCache';
import { lockedActivityIds, nextOpenActivityIndex } from '@/features/learning/lesson/utils/activityLocks';
import { normalizeActivityContent } from '@/features/learning/lesson/utils/activityContentNormalizer';
import { useCallback, useState, useMemo, useRef, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { contentService } from '@/features/learning/api/contentService';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { Artwork, SpeakButton, Notice, EmptyState } from '@/shared/components/common/Ui';
import { RichText } from '@/shared/components/common/RichText';
import { SafeImportedHtml } from '@/shared/components/common/SafeImportedHtml';
import { ProgressBar } from '@/shared/components/common/ProgressBar';
import { QuestionInput } from '@/features/learning/shared/components/QuestionInput';
import { answerPresent } from '@/features/learning/shared/utils/answerUtils';
import { vocabularyService, VOCABULARY_NOTEBOOK_CHANGED_EVENT } from '@/features/vocabulary/api/vocabularyService';
import { SaveVocabularyButton } from '@/features/vocabulary/components/SaveVocabularyButton';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { Modal } from '@/shared/components/common/Modal';
import { mediaSource } from '@/shared/components/common/mediaSource';
import { distinctIllustrations } from '@/features/learning/lesson/utils/illustrations';
import { MediaPlayer } from '@/features/learning/shared/components/MediaPlayer';
import { MessageCircle, BookOpen, FileText, CheckSquare, Award, Layers, LayoutGrid, Languages, Bookmark, CheckCircle2, ChevronDown, ArrowLeft, ArrowRight, RotateCcw, Headphones, Check, Pause, Play, Lightbulb, AlertCircle, ZoomIn, X } from 'lucide-react';
import { getStoredAudioSpeed, isAutoTranslateEnabled, isPronunciationHintsEnabled } from '@/features/account/services/userSettingsService';
import '../styles/lesson-illustrations.css';
import '../styles/lesson-workspace.css';

// Các loại hoạt động luyện tập.
const practiceTypes = [
  'MULTIPLE_CHOICE',
  'FILL_BLANK',
  'MATCHING',
  'REORDER_SENTENCE',
  'LISTEN_AND_CHOOSE',
  'LISTEN_AND_TYPE',
  'LISTENING',
  'TRANSLATION',
  'PRACTICE',
];
const externalTypes = ['AI_CONVERSATION', 'AI_ROLEPLAY', 'PRONUNCIATION'];

/**
 * Tự động phát hiện thanh điệu tiếng Việt (Ngang, Huyền, Sắc, Hỏi, Ngã, Nặng)
 */
export function detectVietnameseTone(word = '') {
  const str = String(word).normalize('NFD');
  if (str.includes('\u0301'))
    return { key: 'SAC', nameVi: 'Thanh Sắc', nameEn: 'Rising Tone', symbol: '´', badgeClass: 'bg-orange-100 text-orange-800 border-orange-300' };
  if (str.includes('\u0300'))
    return { key: 'HUYEN', nameVi: 'Thanh Huyền', nameEn: 'Falling Tone', symbol: '`', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  if (str.includes('\u0309'))
    return { key: 'HOI', nameVi: 'Thanh Hỏi', nameEn: 'Dipping Tone', symbol: '\u00A0\u0309', badgeClass: 'bg-purple-100 text-purple-800 border-purple-300' };
  if (str.includes('\u0303'))
    return { key: 'NGA', nameVi: 'Thanh Ngã', nameEn: 'Glottal Tone', symbol: '~', badgeClass: 'bg-pink-100 text-pink-800 border-pink-300' };
  if (str.includes('\u0323'))
    return { key: 'NANG', nameVi: 'Thanh Nặng', nameEn: 'Dropping Tone', symbol: '.', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300' };
  return { key: 'NGANG', nameVi: 'Thanh Ngang', nameEn: 'Level Tone', symbol: '—', badgeClass: 'bg-sky-100 text-sky-800 border-sky-300' };
}

// Icon theo loại hoạt động.
function getActivityTypeIcon(type) {
  if (type === 'DIALOGUE') return MessageCircle;
  if (type === 'VOCABULARY' || type === 'FLASHCARD') return BookOpen;
  if (type === 'GRAMMAR') return FileText;
  if (practiceTypes.includes(type)) return CheckSquare;
  if (type === 'QUIZ') return Award;
  if (externalTypes.includes(type)) return MessageCircle;
  return BookOpen;
}

// Lấy nội dung đã chuẩn hóa của hoạt động.
function activityContent(activity) {
  if (typeof activity?.contentJson !== 'string') return activity?.contentJson || {};
  try {
    return JSON.parse(activity.contentJson);
  } catch {
    return {};
  }
}

function activityHasImage(activity) {
  const content = activityContent(activity);
  return Boolean(
    content.imageUrl ||
    content.illustrations?.some((item) => item?.imageUrl) ||
    content.items?.some((item) => item?.imageUrl || item?.image)
  );
}

// Danh sách hoạt động của bài.
function lessonActivities(lesson) {
  return (lesson.activities || []).filter(activity =>
    activity.status !== 'ARCHIVED' || !activityContent(activity).inlineTargetActivityId);
}

// Thành phần chính.
export function LessonActivities({
  lessonId,
  fallback,
  onProgress,
  previewLesson,
  previewAll = false,
  trialMode = false,
  hideActivityTabs = false,
  lessonTitleOverride = null,
  onActivityStateChange,
  onCompleteActivity,
  onOpenQuiz,
  quizLinkBuilder,
  renderQuizActivity,
  courseId,
  nextLessonId,
  onNextLesson,
  onLessonLoaded,
}) {
  const cachedInitial = !previewLesson ? getCachedLessonContent(courseId, lessonId) : null;
  const [loadedState, setLoadedState] = useState(() => ({
    lessonId,
    data: cachedInitial,
    loading: !previewLesson && !cachedInitial,
    error: null,
  }));
  const [reloadNonce, setReloadNonce] = useState(0);
  const requestSeqRef = useRef(0);

  // Sync cached lesson immediately on lessonId change, then fetch/revalidate in background
  // with sequence guarding so rapid lesson switching never shows stale lesson content.
  useEffect(() => {
    if (previewLesson) return;

    const seq = ++requestSeqRef.current;
    const cached = getCachedLessonContent(courseId, lessonId);
    setLoadedState({
      lessonId,
      data: cached,
      loading: !cached,
      error: null,
    });

    if (!cached && onActivityStateChange) {
      onActivityStateChange({
        lessonId,
        activities: [],
        activeIndex: 0,
        activeActivityId: null,
        progress: null,
        loading: true,
        selectActivity: null,
      });
    }

    let cancelled = false;
    fetchLessonContentCached(courseId, lessonId).then(
      (data) => {
        if (cancelled || requestSeqRef.current !== seq) return;
        setLoadedState({
          lessonId,
          data,
          loading: false,
          error: null,
        });
      },
      (error) => {
        if (cancelled || requestSeqRef.current !== seq) return;
        setLoadedState((prev) => ({
          lessonId,
          data: String(prev.lessonId) === String(lessonId) ? prev.data : null,
          loading: false,
          error,
        }));
      }
    );

    return () => {
      cancelled = true;
    };
  }, [courseId, lessonId, previewLesson, reloadNonce]);

  const activeData =
    !previewLesson && String(loadedState.lessonId) === String(lessonId)
      ? loadedState.data
      : null;

  useEffect(() => {
    if (previewLesson && String(previewLesson.id) === String(lessonId)) {
      onLessonLoaded?.(previewLesson);
      return;
    }
    if (activeData && String(activeData.id) === String(lessonId)) {
      onLessonLoaded?.(activeData);
    }
  }, [previewLesson, activeData, lessonId, onLessonLoaded]);

  if (previewLesson) {
    return previewLesson.activities?.length ? (
      previewAll ? (
        <LessonAllActivitiesPreview key={previewLesson.id} lesson={previewLesson} />
      ) : (
        <ActivityWorkspace
          key={previewLesson.id}
          lesson={previewLesson}
          preview={!trialMode}
          trialMode={trialMode}
          hideActivityTabs={hideActivityTabs}
          lessonTitleOverride={lessonTitleOverride}
          onActivityStateChange={onActivityStateChange}
          onProgress={onProgress}
          onCompleteActivity={onCompleteActivity}
          onOpenQuiz={onOpenQuiz}
          quizLinkBuilder={quizLinkBuilder}
          renderQuizActivity={renderQuizActivity}
          courseId={courseId}
          nextLessonId={nextLessonId || previewLesson.nextLessonId}
          onNextLesson={onNextLesson}
        />
      )
    ) : (
      fallback
    );
  }

  // Contained main-area skeleton during uncached lesson switch (keeps header & sidebar mounted)
  if (!activeData && loadedState.loading) {
    return (
      <div
        className="activity-workspace space-y-4"
        role="status"
        aria-label={bilingualLabel('Đang tải nội dung bài học', 'Loading lesson content')}
      >
        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8E5DF] px-4 py-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-4">
            <div className="lesson-inline-skeleton-bar h-3.5 w-48" />
            <div className="lesson-inline-skeleton-bar h-3.5 w-28" />
          </div>
          <div className="lesson-inline-skeleton-bar h-2 w-full rounded-full" />
        </div>
        <div className="bg-white rounded-2xl border border-[#E8E5DF] px-6 py-7 space-y-5">
          <div className="space-y-2.5 pb-4 border-b border-[#E8E5DF]/70">
            <div className="lesson-inline-skeleton-bar h-5 w-28" />
            <div className="lesson-inline-skeleton-bar h-7 w-2/3" />
            <div className="lesson-inline-skeleton-bar h-4 w-5/6" />
          </div>
          <div className="space-y-3">
            <div className="lesson-inline-skeleton-bar h-4 w-full" />
            <div className="lesson-inline-skeleton-bar h-4 w-11/12" />
            <div className="lesson-inline-skeleton-bar h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!activeData && loadedState.error) {
    return (
      <ResourceState
        resource={{
          data: null,
          loading: false,
          error: loadedState.error,
          reload: () => setReloadNonce((v) => v + 1),
        }}
      >
        {() => null}
      </ResourceState>
    );
  }

  const lesson = activeData;
  if (!lesson) return null;

  return lesson.activities?.length ? (
    previewAll ? (
      <LessonAllActivitiesPreview key={lesson.id} lesson={lesson} />
    ) : (
      <ActivityWorkspace
        key={lesson.id}
        lesson={lesson}
        preview={false}
        trialMode={trialMode}
        hideActivityTabs={hideActivityTabs}
        lessonTitleOverride={lessonTitleOverride}
        onActivityStateChange={onActivityStateChange}
        onProgress={onProgress}
        onCompleteActivity={onCompleteActivity}
        onOpenQuiz={onOpenQuiz}
        quizLinkBuilder={quizLinkBuilder}
        renderQuizActivity={renderQuizActivity}
        courseId={courseId}
        nextLessonId={nextLessonId || lesson.nextLessonId}
        onNextLesson={onNextLesson}
      />
    )
  ) : (
    fallback
  );
}

// Xem trước tất cả hoạt động (chế độ preview).
function LessonAllActivitiesPreview({ lesson }) {
  return (
    <div className="activity-workspace space-y-6">
      <Notice>
        <BilingualText vi="Bản xem trước hiển thị toàn bộ hoạt động theo đúng thứ tự của bài học." en="This preview shows every activity in lesson order." />
      </Notice>
      {lessonActivities(lesson).map((activity, index) => (
        <PreviewActivityCard
          key={activity.id}
          activity={activity}
          index={index}
          lesson={lesson}
        />
      ))}
    </div>
  );
}

function PreviewActivityCard({ activity, index, lesson }) {
  const [answer, setAnswer] = useState({});
  const hasImage = activityHasImage(activity);
  const typePair = getActivityTypePair(activity.activityType);
  const titlePair = getLocalizedPair(activity, 'title', {
    vi: `Hoạt động ${index + 1}`,
    en: `Activity ${index + 1}`,
  });
  const instructionPair = getLocalizedPair(activity, 'instruction');

  return (
    <article className={`activity-card bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-8 space-y-6 activity-${activity.activityType.toLowerCase()} ${hasImage ? 'activity-has-image' : 'activity-no-image'}`}>
      <div className="border-b border-[#E5E7EB] pb-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-md bg-[#FFF7ED] text-[#C2410C] font-semibold text-xs border border-[#FED7AA]">
            <BilingualText
              vi={`Hoạt động ${index + 1} · ${typePair.vi}`}
              en={`Activity ${index + 1} · ${typePair.en}`}
            />
          </span>
          <span className="px-2.5 py-0.5 rounded-md bg-[#F1F5F9] text-[#475569] text-[11px] font-semibold">
            <BilingualText>{activity.status}</BilingualText>
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#1E293B] tracking-tight m-0">
          <BilingualText vi={titlePair.vi} en={titlePair.en} />
        </h2>
        {(instructionPair.vi || instructionPair.en) && (
          <p className="lead text-sm sm:text-base text-[#64748B] leading-relaxed m-0">
            <BilingualText vi={instructionPair.vi} en={instructionPair.en} />
          </p>
        )}
      </div>
      <ActivityBody
        activity={activity}
        lesson={lesson}
        lessonId={lesson.id}
        answer={answer}
        setAnswer={setAnswer}
        busy={false}
        preview
      />
    </article>
  );
}

// Khu làm một hoạt động.
function ActivityWorkspace({
  lesson,
  preview,
  trialMode = false,
  hideActivityTabs = false,
  lessonTitleOverride = null,
  onActivityStateChange,
  onProgress,
  onCompleteActivity,
  onOpenQuiz,
  quizLinkBuilder,
  renderQuizActivity,
  courseId,
  nextLessonId,
  onNextLesson,
}) {
  const [params, setParams] = useSearchParams();
  useTextLanguage();
  const bLabel = useBilingualLabel();
  const workspaceRef = useRef(null);
  const activities = useMemo(() => lessonActivities(lesson), [lesson]);
  const requested = activities.findIndex(
    (activity) => String(activity.id) === params.get('activity')
  );

  // Preview and trial lessons can be browsed freely; enrolled learners go in order.
  const sequential = !preview && !trialMode;
  const [progress, setProgress] = useState(lesson.progress);
  const lockedIds = useMemo(
    () => (sequential ? lockedActivityIds(activities, progress) : new Set()),
    [sequential, activities, progress]
  );
  const lockedIdsRef = useRef(lockedIds);
  useEffect(() => {
    lockedIdsRef.current = lockedIds;
  }, [lockedIds]);
  const isLockedIndex = (i) => lockedIds.has(String(activities[i]?.id));
  const openIndex = nextOpenActivityIndex(activities, progress);

  const [index, setIndex] = useState(() =>
    requested >= 0 && !isLockedIndex(requested) ? requested : openIndex
  );
  const [lockedNotice, setLockedNotice] = useState(() => requested >= 0 && isLockedIndex(requested));
  const lastRequestedRef = useRef(requested);
  const autoAdvanceTimerRef = useRef(null);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedbackKey, setFeedbackKey] = useState('');
  const [answer, setAnswer] = useState({});

  useEffect(() => () => window.clearTimeout(autoAdvanceTimerRef.current), []);

  useEffect(() => {
    if (requested !== lastRequestedRef.current) {
      lastRequestedRef.current = requested;
      if (requested >= 0) {
        const locked = lockedIds.has(String(activities[requested]?.id));
        setIndex(locked ? openIndex : requested);
        setLockedNotice(locked);
      }
    }
  }, [requested, lockedIds, activities, openIndex]);

  useEffect(() => {
    if (lesson.progress) {
      setProgress(lesson.progress);
    }
  }, [lesson.progress]);

  const activity = activities[index] || activities[0];
  const exercise = practiceTypes.includes(activity?.activityType);
  const external = externalTypes.includes(activity?.activityType);
  const hasImage = activityHasImage(activity);

  // Do not expose the floating AI helper while the learner is on a quiz gate.
  useEffect(() => {
    const quizActive = activity?.activityType === 'QUIZ';
    document.body.classList.toggle('ai-quiz-active', quizActive);
    return () => document.body.classList.remove('ai-quiz-active');
  }, [activity?.id, activity?.activityType]);

  const change = useCallback((next) => {
    if (next < 0 || next >= activities.length) return;
    if (lockedIdsRef.current.has(String(activities[next].id))) return;
    window.clearTimeout(autoAdvanceTimerRef.current);
    setLockedNotice(false);
    setIndex(next);
    setAnswer({});
    setError('');
    setFeedbackKey('');
    if (!preview && activities[next]) {
      setParams((prev) => {
        const nextParams = new URLSearchParams(prev);
        nextParams.set('activity', String(activities[next].id));
        return nextParams;
      }, { replace: true });
    }
    if (workspaceRef.current) {
      const rect = workspaceRef.current.getBoundingClientRect();
      if (rect.top < 64) {
        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        workspaceRef.current.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    }
  }, [activities, preview, setParams]);

  // Expose authoritative activity state & selection callback to parent/sidebar
  useEffect(() => {
    if (!onActivityStateChange) return;
    onActivityStateChange({
      lessonId: lesson.id,
      activities,
      activeIndex: index,
      activeActivityId: activity?.id ?? null,
      progress,
      lockedActivityIds: lockedIds,
      loading: false,
      selectActivity: change,
    });
  }, [onActivityStateChange, lesson.id, activities, index, activity?.id, progress, lockedIds, change]);

  const isLastActivity = index + 1 === activities.length;

  async function complete() {
    if (trialMode && activity?.activityType === 'QUIZ' && onOpenQuiz) {
      onOpenQuiz(activity);
      return;
    }
    setBusy(true);
    setError('');
    setFeedbackKey('');
    try {
      const result = onCompleteActivity
        ? await onCompleteActivity(activity, exercise ? answer : undefined)
        : await contentService.completeActivity(
            activity.id,
            exercise ? answer : undefined
          );
      setProgress(result);
      if (!preview && !trialMode) {
        updateCachedLessonProgress(courseId, lesson.id, result);
      }
      onProgress?.(result);

      if (!result.activityCompleted) {
        setFeedbackKey('incorrect');
        return;
      }

      setFeedbackKey(isLastActivity ? 'completed_lesson' : 'completed_activity');

      window.clearTimeout(autoAdvanceTimerRef.current);
      if (index + 1 < activities.length) {
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          change(index + 1);
        }, 400);
      } else if (onNextLesson && (nextLessonId || lesson.nextLessonId)) {
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          onNextLesson();
        }, 650);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const completed = progress?.activities?.some(
    (item) => String(item.activityId) === String(activity?.id) && item.status === 'COMPLETED'
  );

  const completedActivitiesCount = useMemo(() => {
    if (typeof progress?.completedActivities === 'number') {
      return progress.completedActivities;
    }
    if (!Array.isArray(progress?.activities)) return 0;
    const activityIdSet = new Set(activities.map((a) => String(a.id)));
    return progress.activities.filter(
      (item) => item.status === 'COMPLETED' && activityIdSet.has(String(item.activityId))
    ).length;
  }, [progress, activities]);

  const totalActivitiesCount = progress?.totalActivities ?? activities.length;
  const lessonProgressPercent =
    typeof progress?.progressPercent === 'number'
      ? progress.progressPercent
      : totalActivitiesCount > 0
      ? Math.round((completedActivitiesCount / totalActivitiesCount) * 100)
      : 0;

  const lessonTitlePair = lessonTitleOverride || getLocalizedPair(lesson, 'title', {
    vi: `Bài ${lesson.lessonOrder || ''}`.trim(),
    en: `Lesson ${lesson.lessonOrder || ''}`.trim(),
  });
  const activityTitlePair = getLocalizedPair(activity, 'title', {
    vi: `Hoạt động ${index + 1}`,
    en: `Activity ${index + 1}`,
  });
  const activityInstructionPair = getLocalizedPair(activity, 'instruction');
  const activityTypePair = getActivityTypePair(activity?.activityType);
  const lessonDescriptionPair = getLocalizedPair(lesson, 'description');
  const lessonObjectivePair = getLocalizedPair(lesson, 'objective');
  const isUnfinishedQuiz = activity?.activityType === 'QUIZ' && !completed && !preview;

  return (
    <div ref={workspaceRef} className="activity-workspace space-y-4">
      {preview && (
        <Notice>
          <BilingualText
            vi="Chế độ xem trước: Các thao tác ở đây không ghi nhận điểm hoặc tiến độ học viên."
            en="Preview mode: Actions here do not record learner scores or progress."
          />
        </Notice>
      )}

      {/* Warm Breadcrumb + Progress Summary */}
      <div className="bg-[#FFFDF9] rounded-2xl border border-[#E8E5DF] px-4 py-3.5 shadow-2xs space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <nav
            aria-label={bLabel('Vị trí học tập hiện tại', 'Current learning breadcrumb')}
            className="flex items-center flex-wrap gap-1.5 text-[#64748B] min-w-0"
          >
            <span className="font-semibold text-[#253044] break-words">
              <BilingualText vi={lessonTitlePair.vi} en={lessonTitlePair.en} />
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1]">/</span>
            <span className="font-semibold text-[#EA580C] shrink-0">
              <BilingualText
                vi={`Hoạt động ${index + 1} / ${activities.length}`}
                en={`Activity ${index + 1} of ${activities.length}`}
              />
            </span>
          </nav>

          <div className="flex items-center gap-2 text-xs text-[#475569] shrink-0">
            <span>
              <BilingualText
                vi={`${completedActivitiesCount}/${totalActivitiesCount} hoạt động đã hoàn thành`}
                en={`${completedActivitiesCount} of ${totalActivitiesCount} activities completed`}
              />
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className="px-1.5 py-0.5 rounded-md bg-[#FFF2D6] text-[#EA580C] font-bold text-[11px] tabular-nums">
              {lessonProgressPercent}%
            </span>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-[#EFECE6] overflow-hidden">
          <div
            className="lesson-progress-fill h-full rounded-full bg-gradient-to-r from-[#FF7A00] to-[#FFA000]"
            style={{ width: `${lessonProgressPercent}%` }}
          />
        </div>

        {/* Horizontal activity tabs — preserved ONLY for Trial & Management Preview */}
        {!hideActivityTabs && (
          <nav
            className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8E5DF]/70"
            aria-label={bLabel('Các hoạt động trong bài học', 'Lesson activities')}
          >
            {activities.map((item, i) => {
              const Icon = getActivityTypeIcon(item.activityType);
              const isCurrent = i === index;
              const isDone = progress?.activities?.some(
                (p) => String(p.activityId) === String(item.id) && p.status === 'COMPLETED'
              );
              const itemTitlePair = getLocalizedPair(item, 'title', {
                vi: `Hoạt động ${i + 1}`,
                en: `Activity ${i + 1}`,
              });

              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => change(i)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`lesson-activity-tab inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer border ${
                    isCurrent
                      ? '!bg-[#FF7A00] !text-white !border-[#FF7A00] shadow-xs'
                      : isDone
                      ? 'secondary !bg-emerald-50 !text-emerald-800 hover:!bg-emerald-100 !border-emerald-200'
                      : 'secondary !bg-[#FFF7E8] hover:!bg-[#FFF2D6] !text-[#253044] !border-[#E8E5DF]'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 size={14} className={isCurrent ? 'text-white shrink-0' : 'text-emerald-700 shrink-0'} />
                  ) : (
                    <Icon size={14} className="shrink-0" />
                  )}
                  <span>{i + 1}. <BilingualText vi={itemTitlePair.vi} en={itemTitlePair.en} /></span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Warm Collapsible Lesson Objectives & Overview (smooth grid-row accordion) */}
      {(lessonObjectivePair.vi || lessonObjectivePair.en || lessonDescriptionPair.vi || lessonDescriptionPair.en || lesson.introduction?.textVi || lesson.introduction?.textEn || lesson.content) && (
        <div className="lesson-overview-banner rounded-2xl border border-[#E8E5DF] bg-gradient-to-r from-[#FFFDF9] to-[#FFF7E8] px-4 py-3 text-xs shadow-2xs">
          <button
            type="button"
            onClick={() => setOverviewOpen((prev) => !prev)}
            aria-expanded={overviewOpen}
            aria-controls={`lesson-overview-panel-${lesson.id}`}
            className="secondary lesson-overview-toggle flex items-center justify-between cursor-pointer font-semibold select-none"
          >
            <span className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#FFF2D6] text-[#EA580C] flex items-center justify-center shrink-0">
                <BookOpen size={13} aria-hidden="true" />
              </span>
              <BilingualText vi="Mục tiêu & Giới thiệu bài học" en="Lesson objectives & overview" />
            </span>
            <ChevronDown
              size={15}
              className={`lesson-chevron text-[#EA580C] shrink-0 ${overviewOpen ? 'is-rotated' : ''}`}
              aria-hidden="true"
            />
          </button>

          <div
            id={`lesson-overview-panel-${lesson.id}`}
            className={`lesson-accordion ${overviewOpen ? 'is-expanded' : ''}`}
            aria-hidden={!overviewOpen}
          >
            <div className="lesson-accordion-inner">
              <div className="pt-3 mt-2.5 border-t border-[#E8E5DF]/70 space-y-2 text-[#475569] leading-relaxed">
                {(lessonObjectivePair.vi || lessonObjectivePair.en) && (
                  <div className="flex items-start gap-2">
                    <span className="font-semibold text-[#EA580C] shrink-0">
                      <BilingualText vi="Mục tiêu:" en="Objective:" />
                    </span>
                    <span className="text-[#253044]">
                      <BilingualText vi={lessonObjectivePair.vi} en={lessonObjectivePair.en} />
                    </span>
                  </div>
                )}

                {(lessonDescriptionPair.vi || lessonDescriptionPair.en) && (
                  <p className="m-0 text-[#64748B]">
                    <BilingualText vi={lessonDescriptionPair.vi} en={lessonDescriptionPair.en} />
                  </p>
                )}

                {lesson.introduction && (lesson.introduction.textVi || lesson.introduction.textEn) && (
                  <div className="p-3 rounded-xl bg-white/85 border border-[#E8E5DF]/70 text-[#253044]">
                    <BilingualText vi={lesson.introduction.textVi} en={lesson.introduction.textEn} />
                  </div>
                )}

                {lesson.content && (
                  <p className="m-0 text-[#253044] whitespace-pre-line bg-white/75 p-3 rounded-xl border border-[#E8E5DF]/60">
                    {lesson.content}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {lockedNotice && (
        <Notice>
          <BilingualText
            vi="Hoạt động đó chưa mở. Hãy hoàn thành các hoạt động trước theo thứ tự nhé!"
            en="That activity is still locked. Complete the earlier activities in order first."
          />
        </Notice>
      )}

      {/* Main Learning Content Area */}
      <article
        key={activity.id}
        className={`activity-card lesson-activity-stage bg-white rounded-2xl border border-[#E8E5DF] px-5 py-6 sm:px-8 sm:py-7 shadow-xs space-y-6 activity-${activity.activityType.toLowerCase()} ${hasImage ? 'activity-has-image' : 'activity-no-image'}`}
      >
        {/* Activity Header */}
        <header className="border-b border-[#E8E5DF]/80 pb-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#FFF2D6] text-[#EA580C] font-semibold text-xs border border-[#FED7AA]">
              <BilingualText vi={activityTypePair.vi} en={activityTypePair.en} />
            </span>
            {completed && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                <CheckCircle2 size={12} aria-hidden="true" />
                <BilingualText vi="Đã hoàn thành" en="Completed" />
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-bold text-[#253044] tracking-tight leading-snug m-0">
            <BilingualText vi={activityTitlePair.vi} en={activityTitlePair.en} />
          </h2>

          {(activityInstructionPair.vi || activityInstructionPair.en) && (
            <p className="lead text-sm sm:text-[15px] text-[#64748B] leading-relaxed m-0">
              <BilingualText vi={activityInstructionPair.vi} en={activityInstructionPair.en} />
            </p>
          )}
        </header>

        {/* Activity Body */}
        <ActivityBody
          key={activity.id}
          activity={activity}
          lesson={lesson}
          lessonId={lesson.id}
          answer={answer}
          setAnswer={setAnswer}
          busy={busy}
          preview={preview}
          trialMode={trialMode}
          quizLinkBuilder={quizLinkBuilder}
          renderQuizActivity={renderQuizActivity}
        />

        {/* Reactive Bilingual Feedback & Errors */}
        {feedbackKey && (
          <Notice kind={feedbackKey === 'incorrect' ? 'info' : 'success'}>
            {feedbackKey === 'incorrect' ? (
              <BilingualText
                vi="Chưa chính xác. Hãy kiểm tra lại câu trả lời và thử lại nhé!"
                en="Not quite right. Please review your answer and try again."
              />
            ) : feedbackKey === 'completed_lesson' ? (
              <BilingualText
                vi="Hoàn thành xuất sắc! Bạn đã hoàn thành toàn bộ hoạt động của bài học."
                en="Great job! You have completed all activities in this lesson."
              />
            ) : (
              <BilingualText
                vi="Hoàn thành xuất sắc! Đã ghi nhận tiến độ hoạt động."
                en="Great job! Your activity progress has been saved."
              />
            )}
          </Notice>
        )}
        {error && (
          <Notice kind="error">
            <BilingualText>{error}</BilingualText>
          </Notice>
        )}
      </article>

      {/* Consistent Warm Bottom Action Bar */}
      <div className="lesson-navigation flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-[#FFFDF9] border border-[#E8E5DF] shadow-2xs">
        <button
          type="button"
          className="button secondary lesson-action-btn inline-flex items-center gap-2 !h-10 !min-h-0 px-4 rounded-xl text-xs sm:text-sm font-semibold !text-[#253044] !bg-white hover:!bg-[#FFF7E8] !border !border-[#E8E5DF] hover:!border-[#FED7AA] disabled:opacity-45 cursor-pointer"
          disabled={index === 0 || busy || isLockedIndex(index - 1)}
          onClick={() => change(index - 1)}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <BilingualText vi="Trước" en="Previous" />
        </button>

        <span className="text-xs text-[#64748B] font-medium hidden md:inline-block">
          <BilingualText
            vi={
              preview
                ? 'Chế độ xem trước bài học'
                : trialMode
                ? 'Tiến độ học thử được lưu tạm trên trình duyệt này'
                : isUnfinishedQuiz
                ? 'Hoàn thành bài kiểm tra ở trên để mở khóa bước tiếp theo'
                : 'Tiến độ được tự động lưu khi hoàn thành'
            }
            en={
              preview
                ? 'Lesson preview mode'
                : trialMode
                ? 'Trial progress is saved locally in this browser'
                : isUnfinishedQuiz
                ? 'Complete the quiz above to unlock the next step'
                : 'Progress is saved automatically upon completion'
            }
          />
        </span>

        {preview ? (
          <button
            type="button"
            className="button lesson-action-btn inline-flex items-center gap-2 !h-10 !min-h-0 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#FF7A00] hover:bg-[#EA580C] shadow-xs cursor-pointer"
            disabled={index + 1 >= activities.length}
            onClick={() => change(index + 1)}
          >
            <BilingualText vi="Tiếp tục" en="Next" />
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        ) : external ? (
          <button
            type="button"
            className="button lesson-action-btn inline-flex items-center gap-2 !h-10 !min-h-0 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#FF7A00] hover:bg-[#EA580C] disabled:opacity-45 shadow-xs cursor-pointer"
            disabled={index + 1 >= activities.length}
            onClick={() => change(index + 1)}
          >
            <BilingualText vi="Hoạt động tiếp theo" en="Next activity" />
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        ) : completed ? (
          isLastActivity ? (
            (nextLessonId || lesson.nextLessonId) && onNextLesson ? (
              <button
                type="button"
                onClick={onNextLesson}
                className="button lesson-action-btn inline-flex items-center gap-2 !h-10 !min-h-0 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#FF7A00] hover:bg-[#EA580C] shadow-xs cursor-pointer"
              >
                <BilingualText vi="Bài tiếp theo" en="Next lesson" />
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="button lesson-action-btn inline-flex items-center gap-2 !h-10 !min-h-0 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-emerald-600 opacity-90 cursor-default"
              >
                <Check size={14} strokeWidth={3} aria-hidden="true" />
                <BilingualText vi="Đã hoàn thành bài học" en="Lesson completed" />
              </button>
            )
          ) : isLockedIndex(index + 1) ? (
            <button
              type="button"
              onClick={() => change(openIndex)}
              className="button lesson-action-btn inline-flex items-center gap-2 !h-10 !min-h-0 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#FF7A00] hover:bg-[#EA580C] shadow-xs cursor-pointer"
            >
              <BilingualText vi="Làm hoạt động còn thiếu" en="Go to unfinished activity" />
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => change(index + 1)}
              className="button lesson-action-btn inline-flex items-center gap-2 !h-10 !min-h-0 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#FF7A00] hover:bg-[#EA580C] shadow-xs cursor-pointer"
            >
              <BilingualText vi="Hoạt động tiếp theo" en="Next activity" />
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          )
        ) : isUnfinishedQuiz ? (
          trialMode && onOpenQuiz ? (
            <button
              type="button"
              onClick={complete}
              className="button lesson-action-btn inline-flex items-center gap-2 !h-10 !min-h-0 px-5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#FF7A00] hover:bg-[#EA580C] shadow-xs cursor-pointer"
            >
              <Award size={14} aria-hidden="true" />
              <BilingualText vi="Bắt đầu bài kiểm tra" en="Start quiz" />
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : (
            <span className="text-xs font-medium text-[#64748B] md:hidden">
              <BilingualText
                vi="Hoàn thành bài kiểm tra ở trên để tiếp tục"
                en="Complete the quiz above to continue"
              />
            </span>
          )
        ) : (
          <button
            type="button"
            disabled={busy || (exercise && !answerPresent(answer))}
            onClick={complete}
            className={`button lesson-action-btn inline-flex items-center justify-center gap-2 !h-10 !min-h-0 min-w-[152px] px-5 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-xs cursor-pointer ${
              busy || (exercise && !answerPresent(answer))
                ? 'opacity-50 cursor-not-allowed bg-stone-400'
                : 'bg-[#FF7A00] hover:bg-[#EA580C]'
            }`}
          >
            {busy ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                <BilingualText vi="Đang lưu…" en="Saving…" />
              </>
            ) : exercise ? (
              <>
                <CheckSquare size={14} aria-hidden="true" />
                <BilingualText vi="Kiểm tra đáp án" en="Check answer" />
              </>
            ) : isLastActivity ? (
              <>
                <Check size={14} aria-hidden="true" />
                <BilingualText vi="Hoàn thành hoạt động" en="Complete activity" />
              </>
            ) : (
              <>
                <BilingualText vi="Hoàn thành hoạt động" en="Complete activity" />
                <ArrowRight size={14} aria-hidden="true" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Thân hoạt động xử lý Dialogue, Vocabulary, Grammar và các bài tập
 */
function ActivityBody(props) {
  const content = activityContent(props.activity);
  const illustrations = distinctIllustrations(content, 'inline');
  if (!illustrations.length) return <ActivityContent {...props} />;

  return <ActivityIllustrationLayout illustrations={illustrations}>
    <ActivityContent {...props} />
  </ActivityIllustrationLayout>;
}

// Bố cục có ảnh minh họa.
function ActivityIllustrationLayout({ illustrations, children }) {
  useTextLanguage();
  const [selected, setSelected] = useState(null);
  const title = image => bilingualLabel(
    image.captionVi || image.captionEn || 'Ảnh minh họa',
    image.captionEn || image.captionVi || 'Lesson illustration',
  );

  return <div className="illustrated-activity">
    <div className="illustrated-activity-grid">
      <div className="illustrated-activity-content">{children}</div>
      <aside className="illustrated-activity-images" aria-label={bilingualLabel('Ảnh minh họa', 'Lesson illustrations')}>
        {illustrations.map((image, index) => <figure key={`${image.imageUrl || image.captionVi || index}-${index}`}>
          <button type="button" className="illustrated-activity-zoom" disabled={!image.imageUrl}
            aria-label={bilingualLabel(`Phóng to: ${title(image)}`, `Enlarge: ${title(image)}`)}
            onClick={() => setSelected(image)}>
            <ContentImage src={image.imageUrl} alt={title(image)} />
          </button>
          <figcaption><BilingualText vi={image.captionVi || image.captionEn} en={image.captionEn || image.captionVi} /></figcaption>
        </figure>)}
      </aside>
    </div>
    {selected && <Modal title={title(selected)} className="illustrated-activity-modal" onClose={() => setSelected(null)}>
      <ContentImage src={selected.imageUrl} alt={title(selected)} loading="eager" />
    </Modal>}
  </div>;
}

// Hiển thị nội dung theo loại hoạt động.
function ActivityContent({
  activity,
  lessonId,
  answer,
  setAnswer,
  busy,
  preview,
  trialMode = false,
  quizLinkBuilder,
  renderQuizActivity,
  lesson,
}) {
  useTextLanguage();
  const content = activityContent(activity);
  const textbookIllustrations = distinctIllustrations(content, 'textbook');

  const type = activity.activityType;

  // Trạng thái phóng to hình ảnh (Lightbox modal) và bật/tắt bản dịch
  const [zoomedImage, setZoomedImage] = useState(null);
  const [showTranslation, setShowTranslation] = useState(() => isAutoTranslateEnabled());
  const [prefetchedQuiz, setPrefetchedQuiz] = useState(null);
  const normalized = useMemo(() => normalizeActivityContent(content, type), [content, type]);

  useEffect(() => {
    setPrefetchedQuiz(null);
    if (type !== 'QUIZ' || !activity.quizId || preview || trialMode) return undefined;
    // Warm up the lazy QuizPages chunk and quiz metadata so clicking Start Quiz has no flash.
    import('@/features/learning/quiz/pages/QuizPages').catch(() => {});
    const controller = new AbortController();
    contentService.quiz(activity.quizId, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setPrefetchedQuiz(data); })
      .catch(() => {});
    return () => controller.abort();
  }, [type, activity.quizId, preview, trialMode]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setZoomedImage(null);
    };
    if (zoomedImage) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [zoomedImage]);

  // Xử lý lưu từ vựng (tuân thủ contract kiểm thử: vocabularyService.saveWord(item, lessonId))
  const [saved, setSaved] = useState('');
  const [saveError, setSaveError] = useState('');

  async function saveWord(item) {
    try {
      await vocabularyService.saveWord(item, lessonId);
      setSaved(item.wordVi || item.word || 'Từ vựng');
      setTimeout(() => setSaved(''), 4000);
    } catch (error) {
      setSaveError(error.message);
      setTimeout(() => setSaveError(''), 4000);
    }
  }

  // 1. RENDERER CHO QUIZ
  if (type === 'QUIZ') {
    if (renderQuizActivity) {
      return renderQuizActivity(activity);
    }
    const quizTo = quizLinkBuilder
      ? quizLinkBuilder(activity)
      : preview
      ? `/content/quizzes/${activity.quizId}/preview`
      : `/quizzes/${activity.quizId}`;
    return (
      <div className="quiz-gate text-center py-8 px-5 space-y-4 bg-gradient-to-br from-[#FFFDF9] to-[#FFF7E8] rounded-2xl border border-[#E8E5DF]">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFF2D6] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
          <Award size={24} aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg sm:text-xl font-bold text-[#253044] m-0">
            <BilingualText
              vi="Kiểm tra kiến thức bài học"
              en="Check your lesson understanding"
            />
          </h3>
          <p className="lead text-sm text-[#64748B] max-w-md mx-auto m-0 leading-relaxed">
            <BilingualText
              vi="Hoàn thành bài kiểm tra ngắn để củng cố kiến thức và ghi nhận tiến độ bài học."
              en="Complete this short quiz to reinforce what you learned and record your lesson progress."
            />
          </p>
        </div>
        <div className="pt-1">
          {activity.quizId ? (
            <Link
              className="button lesson-action-btn inline-flex items-center gap-2 py-2.5 px-6 rounded-xl bg-[#FF7A00] hover:bg-[#EA580C] text-white font-semibold text-sm shadow-xs no-underline"
              to={quizTo}
              state={prefetchedQuiz ? { prefetchedQuiz } : undefined}
            >
              <BilingualText vi="Bắt đầu bài kiểm tra" en="Start quiz" />
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          ) : (
            <EmptyState title={bilingualLabel('Bài kiểm tra chưa được liên kết', 'Quiz not linked')} />
          )}
        </div>
      </div>
    );
  }

  // 2. RENDERER CHO AI ROLEPLAY / AI CONVERSATION / PRONUNCIATION
  if (externalTypes.includes(type)) {
    const isPronunciation = type === 'PRONUNCIATION';
    const isRoleplay = type === 'AI_ROLEPLAY';
    const externalTo =
      isRoleplay && content.scenarioId
        ? `/ai-roleplay/${content.scenarioId}`
        : isRoleplay
        ? '/ai-scenarios'
        : isPronunciation
        ? '/pronunciation'
        : '/ai-tutor';
    const scenarioDesc = content.promptVi || content.prompt || content.description || '';

    return (
      <div className="quiz-gate text-center py-8 px-5 space-y-4 bg-gradient-to-br from-[#FFFDF9] to-[#FFF7E8] rounded-2xl border border-[#E8E5DF]">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFF2D6] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
          <MessageCircle size={22} aria-hidden="true" />
        </div>
        <div className="space-y-1.5 max-w-lg mx-auto">
          <h3 className="text-lg sm:text-xl font-bold text-[#253044] m-0">
            {isPronunciation ? (
              <BilingualText vi="Luyện phát âm tiếng Việt" en="Vietnamese pronunciation practice" />
            ) : isRoleplay ? (
              <BilingualText vi="Thực hành đóng vai cùng AI" en="Interactive AI roleplay" />
            ) : (
              <BilingualText vi="Luyện hội thoại cùng AI Tutor" en="Practice conversation with AI Tutor" />
            )}
          </h3>
          <p className="text-sm text-[#64748B] m-0 leading-relaxed">
            {scenarioDesc ? (
              scenarioDesc
            ) : isPronunciation ? (
              <BilingualText
                vi="Nghe phát âm chuẩn và luyện đọc theo từng âm tiết để cải thiện độ chính xác."
                en="Listen to native pronunciation and practice speaking to improve accuracy."
              />
            ) : isRoleplay ? (
              <BilingualText
                vi="Áp dụng kiến thức bài học vào tình huống giao tiếp thực tế cùng AI."
                en="Apply what you learned in a realistic conversation scenario with AI."
              />
            ) : (
              <BilingualText
                vi="Trò chuyện trực tiếp với AI Tutor để củng cố phản xạ giao tiếp tiếng Việt."
                en="Chat directly with AI Tutor to build Vietnamese speaking fluency."
              />
            )}
          </p>
        </div>
        <div className="pt-1">
          <Link
            className="button lesson-action-btn inline-flex items-center gap-2 py-2.5 px-6 rounded-xl bg-[#FF7A00] hover:bg-[#EA580C] text-white font-semibold text-sm shadow-xs no-underline"
            to={externalTo}
          >
            {isPronunciation ? (
              <BilingualText vi="Bắt đầu luyện phát âm" en="Start pronunciation practice" />
            ) : isRoleplay ? (
              <BilingualText vi="Mở kịch bản đóng vai" en="Open roleplay scenario" />
            ) : (
              <BilingualText vi="Bắt đầu luyện tập cùng AI" en="Start AI practice" />
            )}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  // 3. RENDERER CHO TỪ VỰNG & FLASHCARD (VOCABULARY RENDERER)
  if (type === 'VOCABULARY' || type === 'FLASHCARD') {
    const vocabItems = content.items || content.vocabulary || content.words || activity.vocabulary || activity.items || [];
    return (
      <VocabularyRenderer
        items={vocabItems}
        lessonId={lessonId}
        preview={preview || trialMode}
        saved={saved}
        saveError={saveError}
        onSaveWord={saveWord}
      />
    );
  }

  // 4. RENDERER CHO HỘI THOẠI (DIALOGUE RENDERER)
  if (type === 'DIALOGUE') {
    return <DialogueRenderer content={content} activity={activity} />;
  }

  // 5. RENDERER CHO NGỮ PHÁP (GRAMMAR RENDERER)
  if (type === 'GRAMMAR') {
    return <GrammarRenderer activity={activity} content={content} />;
  }

  // 6. RENDERER CHO PRACTICE & NỘI DUNG TỔNG HỢP KHÁC
  const questionType = ['LISTEN_AND_CHOOSE', 'LISTEN_AND_TYPE'].includes(type)
    ? 'LISTENING'
    : type === 'PRACTICE'
    ? content.questionType || 'FILL_BLANK'
    : type;

  const isPractice = practiceTypes.includes(type);

  return (
    <div className="lc-content-stack space-y-5">
      <div className={isPractice || ['AUDIO', 'LISTENING', 'SOUND_PATTERN'].includes(type) ? 'activity-prompt' : 'activity-intro'}>
        <div className="space-y-4">
          {/* Metadata badges (accent, source lesson, sound pattern) */}
          {(content.accent || type === 'AUDIO' || type === 'SOUND_PATTERN') && (
            <div className="flex flex-wrap items-center gap-2">
              {(content.accent || type === 'AUDIO') && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF7E8] text-[#EA580C] border border-[#FFE0B5] text-xs font-semibold">
                  <Headphones size={13} aria-hidden="true" />
                  <span><BilingualText>{content.accent || 'Bản ghi âm giọng chuẩn'}</BilingualText></span>
                </span>
              )}
              {type === 'SOUND_PATTERN' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF2D6] text-[#EA580C] border border-[#FFE0B5] text-xs font-semibold">
                  <BilingualText vi="Mẫu vần & Quy tắc ghép âm" en="Rhyme patterns & sound rules" />
                </span>
              )}
              {content.sourceLesson && (
                <span className="text-xs text-[#64748B]">
                  <BilingualText vi={`Nguồn: ${content.sourceLesson}`} en={`Source: ${content.sourceLesson}`} />
                </span>
              )}
            </div>
          )}

          {content.speakText && (
            <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#FFF7E8] border border-[#FFE0B5] text-xs font-semibold text-[#253044]">
              <SpeakButton
                text={content.speakText}
                fallbackToSpeech={true}
                className="w-8 h-8 rounded-full bg-[#FF7A00] hover:bg-[#EA580C] text-white flex items-center justify-center shadow-2xs"
              />
              <span>
                <BilingualText vi="Nghe đoạn tiếng Việt mẫu" en="Listen to sample Vietnamese" />
              </span>
            </div>
          )}

          {/* Reading passage (deduplicated, comfortable measure, left-aligned normal body typography) */}
          {normalized.passage && (
            <section className="lc-reading-panel" aria-label={bilingualLabel('Nội dung bài đọc', 'Reading passage')}>
              {isPractice && (
                <div className="lc-reading-label">
                  <BookOpen size={13} aria-hidden="true" />
                  <BilingualText vi="Đoạn đọc" en="Reading passage" />
                </div>
              )}
              <div className="lc-reading-text vn-diacritic-safe">
                {normalized.passage}
              </div>
            </section>
          )}

          {/* Short isolated model sentence or pronunciation target */}
          {normalized.modelSentence && (
            <div className="lc-model-sentence">
              <p className="lc-model-sentence__text vn-diacritic-safe">
                {normalized.modelSentence}
              </p>
            </div>
          )}

          {/* Imported sanitized HTML or distinct rich body text */}
          {content.importedExact && content.html ? (
            <div className="lc-prose">
              <SafeImportedHtml html={content.html} />
            </div>
          ) : normalized.richBody ? (
            <div className="lc-prose">
              <RichText text={normalized.richBody} />
            </div>
          ) : null}

          {/* Optional translation disclosure (never reveals answers on TRANSLATION exercises) */}
          {normalized.translation && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowTranslation((v) => !v)}
                aria-expanded={showTranslation}
                className="secondary lc-translation-toggle"
              >
                <Languages size={13} aria-hidden="true" />
                <BilingualText
                  vi={showTranslation ? 'Ẩn bản dịch' : 'Hiện bản dịch'}
                  en={showTranslation ? 'Hide translation' : 'Show translation'}
                />
              </button>
              <div className={`lesson-accordion ${showTranslation ? 'is-expanded' : ''}`} aria-hidden={!showTranslation}>
                <div className="lesson-accordion-inner">
                  <div className="lc-translation-box">
                    <p className="lc-translation-text">{normalized.translation}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Media Player (renders null if no audio/video) */}
          <MediaPlayer audioUrl={content.audioUrl} videoUrl={content.videoUrl} />

          {content.embedUrl && !content.videoUrl && (
            <p className="text-sm m-0">
              <a className="text-link" href={content.embedUrl} target="_blank" rel="noopener noreferrer">
                <BilingualText vi="Mở video trên YouTube" en="Watch on YouTube" />
              </a>
            </p>
          )}

          {content.imageUrl && (
            <div className="my-2">
              <div
                onClick={() => setZoomedImage(content.imageUrl)}
                className="relative overflow-hidden flex justify-center cursor-zoom-in max-w-3xl mx-auto"
                title={bilingualLabel('Bấm để phóng to hình ảnh', 'Click to enlarge image')}
              >
                <ContentImage
                  className="activity-content-image max-h-[460px] w-auto max-w-full object-contain rounded-xl border border-[#E8E5DF]"
                  src={content.imageUrl}
                  alt={content.captionVi || content.caption || content.captionEn || activity.titleVi || activity.title || bilingualLabel('Nội dung bài học', 'Lesson content')}
                />
              </div>
              {(content.captionVi || content.caption || content.captionEn) && (
                <p className="text-xs text-[#64748B] text-center mt-2 mb-0">
                  {content.captionVi || content.caption || content.captionEn}
                </p>
              )}
            </div>
          )}

          {(content.captionVi || content.caption || content.captionEn) && !content.imageUrl && (
            <p className="text-xs text-[#64748B] italic m-0">
              {content.captionVi || content.caption || content.captionEn}
            </p>
          )}

          {/* Independent Question Prompt (deduplicated from passage) */}
          {normalized.questionPrompt && (
            <div className={normalized.passage || normalized.modelSentence ? 'pt-2' : ''}>
              <h3 className="lc-question-prompt vn-diacritic-safe">
                <BilingualText
                  vi={normalized.questionPromptVi || normalized.questionPrompt}
                  en={normalized.questionPromptEn || normalized.questionPrompt}
                />
              </h3>
            </div>
          )}

          {/* Textbook Illustrations */}
          {textbookIllustrations.length > 0 && (
            <section className="textbook-illustrations space-y-3 pt-4 border-t border-[#E8E5DF]/70" aria-label={bilingualLabel('Hình minh họa trong giáo trình', 'Textbook illustrations')}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#FFF2D6] text-[#EA580C] border border-[#FFE0B5] flex items-center justify-center shrink-0">
                    <BookOpen size={14} aria-hidden="true" />
                  </span>
                  <div>
                    <strong className="text-sm font-semibold text-[#253044] block">
                      <BilingualText vi="Trang minh họa giáo trình Tiếng Việt" en="Textbook Illustrated Pages" />
                    </strong>
                    <small className="text-xs text-[#64748B]">
                      <BilingualText vi="Bấm vào từng trang để phóng to và đọc rõ bài học" en="Click any page to zoom in and read clearly" />
                    </small>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#F5F2EC] text-[#64748B] text-xs font-semibold">
                  <BilingualText vi={`${textbookIllustrations.length} hình`} en={`${textbookIllustrations.length} images`} />
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {textbookIllustrations.map((illustration, index) => (
                  <figure
                    key={`${illustration.imageUrl}-${index}`}
                    onClick={() => setZoomedImage(illustration.imageUrl)}
                    className="group rounded-xl border border-[#E8E5DF] overflow-hidden bg-[#FFFDF9] hover:bg-white p-2.5 space-y-2 transition-colors cursor-zoom-in flex flex-col justify-between m-0"
                  >
                    <div className="relative w-full overflow-hidden rounded-lg bg-[#F8F6F2] flex items-center justify-center max-h-[340px]">
                      <ContentImage
                        className="w-full h-auto max-h-[340px] object-contain rounded-lg"
                        src={illustration.imageUrl}
                        alt={illustration.captionVi || illustration.captionEn || bilingualLabel(`Hình minh họa ${index + 1}`, `Illustration ${index + 1}`)}
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center pointer-events-none">
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 text-[#253044] text-xs font-semibold px-3 py-1.5 rounded-lg shadow-sm flex items-center gap-1.5">
                          <ZoomIn size={14} className="text-[#FF7A00]" aria-hidden="true" />
                          <span><BilingualText vi="Bấm để phóng to" en="Click to enlarge" /></span>
                        </span>
                      </div>
                    </div>
                    <figcaption className="text-xs text-[#64748B] px-1 pt-1 flex items-center justify-between gap-2 border-t border-[#E8E5DF]/50">
                      <span className="font-medium text-[#253044] break-words">
                        <BilingualText vi={illustration.captionVi} en={illustration.captionEn} />
                      </span>
                      {illustration.sourcePage && (
                        <span className="font-semibold text-[#EA580C] bg-[#FFF2D6] px-2 py-0.5 rounded-md text-[11px] shrink-0">
                          <BilingualText vi={`Trang ${illustration.sourcePage}`} en={`Page ${illustration.sourcePage}`} />
                        </span>
                      )}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {/* Transcript disclosure */}
          {(content.transcriptVi || content.transcript || content.transcriptEn) && (
            <details className="group rounded-xl border border-[#E8E5DF] bg-[#FFFDF9] p-3.5 text-xs open:bg-white transition-colors">
              <summary className="font-semibold text-[#EA580C] cursor-pointer select-none">
                <BilingualText vi="Xem lời thoại (Transcript)" en="View transcript" />
              </summary>
              <p className="mt-2.5 mb-0 text-sm text-[#253044] leading-relaxed border-t border-[#E8E5DF]/60 pt-2.5 whitespace-pre-line">
                {content.transcriptVi || content.transcript || content.transcriptEn}
              </p>
            </details>
          )}
        </div>
      </div>

      {/* Exercise QuestionInput */}
      {isPractice && (
        <div className="pt-3 border-t border-[#E8E5DF]/70">
          <QuestionInput
            question={{ id: activity.id, questionType, options: content.options || [] }}
            answer={answer}
            onChange={setAnswer}
            disabled={busy}
          />
        </div>
      )}

      {/* Lightbox Modal phóng to ảnh */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-xs animate-fade-in"
          onClick={() => setZoomedImage(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] bg-white rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-col overflow-hidden border border-white/20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 px-2 border-b border-stone-100 shrink-0">
              <span className="text-xs font-bold text-stone-600 flex items-center gap-1.5">
                <BookOpen size={14} className="text-[#FF7A00]" />
                <span><BilingualText vi="Hình ảnh minh họa bài học" en="Lesson illustration" /></span>
              </span>
              <button className="hola-close-btn"
                type="button"
                onClick={() => setZoomedImage(null)}
                title={bilingualLabel("Đóng xem ảnh", "Close image viewer")}
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-2 flex items-center justify-center min-h-[300px]">
              <ContentImage
                src={zoomedImage}
                className="max-h-[75vh] w-auto max-w-full object-contain rounded-xl shadow-xs"
                alt={bilingualLabel("Hình minh họa phóng to", "Enlarged illustration")}
              />
            </div>

            <div className="pt-2 text-center text-[11px] text-stone-400 shrink-0">
              <BilingualText vi="Bấm phím ESC hoặc bấm ra ngoài để đóng" en="Press ESC or click outside to close" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * =========================================================================
 * SUB-COMPONENT: DIALOGUE RENDERER (HỘI THOẠI BONG BÓNG TIN NHẮN HIỆN ĐẠI)
 * =========================================================================
 */
function DialogueRenderer({ content = {}, activity = {} }) {
  useTextLanguage();
  const [translations, setTranslations] = useState(() => isAutoTranslateEnabled());
  const [activeLineIndex, setActiveLineIndex] = useState(null);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const playAllRef = useRef(null);
  const playAllRunRef = useRef(0);

  const lines = useMemo(() => {
    if (Array.isArray(content)) return content;
    if (Array.isArray(content?.lines)) return content.lines;
    if (Array.isArray(content?.dialogue)) return content.dialogue;
    if (Array.isArray(activity?.dialogue)) return activity.dialogue;
    return [];
  }, [content, activity]);

  // Xác định danh sách người nói
  const speakers = useMemo(() => {
    const map = [];
    lines.forEach((l) => {
      const name = l.speaker || l.role || l.character || 'Người nói';
      if (!map.includes(name)) map.push(name);
    });
    return map;
  }, [lines]);

  // Dừng phát âm khi rời khỏi component
  useEffect(() => {
    return () => {
      playAllRunRef.current += 1;
      if (playAllRef.current) {
        playAllRef.current.pause();
      }
      if ('speechSynthesis' in window) {
        stopVietnameseSpeech();
      }
    };
  }, []);

  // Phát toàn bộ đoạn hội thoại tự động theo từng câu
  const togglePlayAll = async () => {
    if (isPlayingAll) {
      playAllRunRef.current += 1;
      if (playAllRef.current) playAllRef.current.pause();
      if ('speechSynthesis' in window) stopVietnameseSpeech();
      setIsPlayingAll(false);
      setActiveLineIndex(null);
      return;
    }

    const run = ++playAllRunRef.current;
    setIsPlayingAll(true);

    for (let i = 0; i < lines.length; i++) {
      setActiveLineIndex(i);
      const line = lines[i];
      const audioUrl = line.audioUrl || line.audio;
      const text = line.textVi || line.text || line.vietnameseText;

      await new Promise((resolve) => {
        if (audioUrl) {
          const src = mediaSource(audioUrl, 'audio');
          if (src) {
            const player = new Audio(src);
            player.playbackRate = getStoredAudioSpeed();
            playAllRef.current = player;
            player.onended = resolve;
            player.onerror = () => speakWithSpeechSynthesis(text, resolve);
            player.play().catch(() => speakWithSpeechSynthesis(text, resolve));
            return;
          }
        }
        speakWithSpeechSynthesis(text, resolve);
      });

      // Khoảng nghỉ tự nhiên giữa hai câu thoại
      if (run !== playAllRunRef.current) return;
      await new Promise((r) => setTimeout(r, 650));
      if (run !== playAllRunRef.current) return;
    }

    setIsPlayingAll(false);
    setActiveLineIndex(null);
  };

  const speakWithSpeechSynthesis = (text, callback) => {
    if ('speechSynthesis' in window && text) {
      stopVietnameseSpeech();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'vi-VN';
      utterance.rate = getStoredAudioSpeed();
      utterance.onend = callback;
      utterance.onerror = callback;
      speakWithVietnameseVoice(utterance);
    } else {
      callback();
    }
  };

  return (
    <div className="dialogue-renderer lc-content-stack space-y-5">
      {/* Thanh công cụ hội thoại */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#FFF7E8] border border-[#E8E5DF] text-xs">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-white border border-[#E8E5DF] text-[#FF7A00] flex items-center justify-center shrink-0">
            <MessageCircle size={15} aria-hidden="true" />
          </span>
          <span className="font-semibold text-[#253044]">
            <BilingualText vi={`Hội thoại thực tế (${lines.length} lượt thoại)`} en={`Real-life dialogue (${lines.length} lines)`} />
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Primary audio action */}
          <button
            type="button"
            onClick={togglePlayAll}
            className="inline-flex items-center gap-1.5 !h-8 !min-h-0 px-3 rounded-lg font-semibold text-xs bg-[#FF7A00] hover:bg-[#EA580C] text-white border border-[#FF7A00] cursor-pointer transition-colors"
          >
            {isPlayingAll ? <Pause size={13} aria-hidden="true" /> : <Play size={13} fill="currentColor" aria-hidden="true" />}
            <span><BilingualText vi={isPlayingAll ? 'Dừng đọc' : 'Nghe toàn bộ'} en={isPlayingAll ? 'Stop' : 'Play all'} /></span>
          </button>

          {/* Secondary translation toggle */}
          <button
            type="button"
            onClick={() => setTranslations((v) => !v)}
            className="secondary lc-translation-toggle"
          >
            <Languages size={13} aria-hidden="true" />
            <span><BilingualText vi={translations ? 'Ẩn bản dịch' : 'Hiện bản dịch'} en={translations ? 'Hide translation' : 'Show translation'} /></span>
          </button>
        </div>
      </div>

      {/* Luồng hội thoại bong bóng */}
      <div className="dialogue-lines space-y-3 py-1">
        {lines.map((line, index) => {
          const explicitSpeaker = line.speaker || line.role || line.character;
          const speakerName = explicitSpeaker || (index % 2 === 0 ? bilingualLabel('Người nói A', 'Speaker A') : bilingualLabel('Người nói B', 'Speaker B'));
          const isSecondSpeaker = explicitSpeaker
            ? speakers.indexOf(speakerName) % 2 === 1
            : index % 2 === 1;
          const isActive = activeLineIndex === index;

          return (
            <div
              key={index}
              className={`flex items-start gap-2.5 ${
                isSecondSpeaker ? 'flex-row-reverse justify-start' : 'justify-start'
              }`}
            >
              {/* Avatar người nói */}
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border ${
                  isSecondSpeaker
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-[#FFF2D6] text-[#EA580C] border-[#FFE0B5]'
                }`}
                title={speakerName}
              >
                {speakerName[0]?.toUpperCase() || (isSecondSpeaker ? 'B' : 'A')}
              </div>

              {/* Bong bóng tin nhắn */}
              <div
                className={`max-w-[82%] sm:max-w-[74%] rounded-2xl px-4 py-3 space-y-1.5 border transition-colors ${
                  isSecondSpeaker
                    ? 'bg-[#F0FDF4] border-emerald-200 text-[#1E293B] rounded-tr-sm'
                    : 'bg-[#FFFDF9] border-[#E8E5DF] text-[#253044] rounded-tl-sm'
                } ${isActive ? 'ring-2 ring-[#FF7A00]/60 !border-[#FF7A00]' : ''}`}
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className={`font-semibold ${isSecondSpeaker ? 'text-emerald-800' : 'text-[#EA580C]'}`}>
                    {speakerName}
                  </span>

                  <SpeakButton
                    text={line.textVi || line.text || line.vietnameseText}
                    audioUrl={line.audioUrl || line.audio}
                    fallbackToSpeech={true}
                    className="p-1 hover:bg-black/5 rounded-full shrink-0"
                  />
                </div>

                <p className="text-base sm:text-[17px] font-medium leading-[1.65] m-0 text-left vn-diacritic-safe">
                  {line.textVi || line.text || line.vietnameseText}
                </p>

                {translations && (line.textEn || line.translation || line.meaningEn) && (
                  <p className="text-sm text-[#64748B] pt-1.5 border-t border-black/5 m-0 leading-[1.6] text-left">
                    {line.textEn || line.translation || line.meaningEn}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mẹo Shadowing & phát âm */}
      {isPronunciationHintsEnabled() && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FFFDF9] border border-[#E8E5DF] text-xs text-[#475569] leading-relaxed">
          <Lightbulb size={15} className="text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-[#253044]"><BilingualText vi="Mẹo phát âm & Shadowing:" en="Pronunciation & Shadowing Tip:" /></strong>{' '}
            <BilingualText vi="Hãy bấm nghe từng câu thoại và lặp lại ngay theo giọng người bản xứ để luyện nhịp điệu và ngữ điệu tự nhiên." en="Listen to each dialogue line and repeat immediately after the native speaker to practice natural rhythm and intonation." />
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * =========================================================================
 * SUB-COMPONENT: VOCABULARY RENDERER (INTERACTIVE FLASHCARDS & GRID VIEW)
 * =========================================================================
 */
function vocabularyItemKey(item) {
  const rawMasterId = item?.masterVocabularyId;
  if (rawMasterId != null && /^\d+$/.test(String(rawMasterId)) && Number(rawMasterId) > 0) {
    return `master:${Number(rawMasterId)}`;
  }
  const word = String(item?.wordVi || item?.word || '').trim().toLowerCase();
  const meaning = String(item?.meaningEn || item?.meaning || item?.definition || item?.translation || '').trim().toLowerCase();
  return `word:${word}|${meaning}`;
}

// Tạo bảng tra các từ đã lưu trong sổ tay.
function indexNotebookEntries(entries = []) {
  const map = {};
  (entries || []).forEach((entry) => {
    if (!entry) return;
    if (entry.masterVocabularyId != null && Number(entry.masterVocabularyId) > 0) {
      map[`master:${Number(entry.masterVocabularyId)}`] = entry;
    }
    const word = String(entry.word || '').trim().toLowerCase();
    const meaning = String(entry.meaning || '').trim().toLowerCase();
    if (word) {
      map[`word:${word}|${meaning}`] = entry;
    }
  });
  return map;
}

// Hiển thị danh sách từ vựng của bài.
function VocabularyRenderer({ items = [], lessonId, preview }) {
  useTextLanguage();
  const bLabel = useBilingualLabel();
  const [viewMode, setViewMode] = useState('flashcard'); // 'flashcard' | 'grid'
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [savedEntriesMap, setSavedEntriesMap] = useState({});
  const [checkingSaved, setCheckingSaved] = useState(!preview);

  // Batch load learner's vocabulary notebook once and sync via VOCABULARY_NOTEBOOK_CHANGED_EVENT
  useEffect(() => {
    if (preview) {
      setCheckingSaved(false);
      return;
    }

    let cancelled = false;
    const loadSaved = () => {
      vocabularyService
        .list({})
        .then((entries) => {
          if (cancelled) return;
          setSavedEntriesMap(indexNotebookEntries(entries));
          setCheckingSaved(false);
        })
        .catch(() => {
          if (cancelled) return;
          setCheckingSaved(false);
        });
    };

    loadSaved();

    const handleNotebookChanged = () => {
      loadSaved();
    };
    window.addEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleNotebookChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(VOCABULARY_NOTEBOOK_CHANGED_EVENT, handleNotebookChanged);
    };
  }, [preview, lessonId]);

  const handleEntrySaved = useCallback((item, savedEntry) => {
    if (!savedEntry) return;
    const key = vocabularyItemKey(item);
    setSavedEntriesMap((prev) => {
      const next = { ...prev, [key]: savedEntry };
      if (savedEntry.masterVocabularyId != null && Number(savedEntry.masterVocabularyId) > 0) {
        next[`master:${Number(savedEntry.masterVocabularyId)}`] = savedEntry;
      }
      const w = String(savedEntry.word || '').trim().toLowerCase();
      const m = String(savedEntry.meaning || '').trim().toLowerCase();
      if (w) next[`word:${w}|${m}`] = savedEntry;
      return next;
    });
  }, []);

  const handleEntryDeleted = useCallback((item, removedEntry) => {
    const key = vocabularyItemKey(item);
    setSavedEntriesMap((prev) => {
      const next = { ...prev };
      delete next[key];
      if (removedEntry?.masterVocabularyId != null && Number(removedEntry.masterVocabularyId) > 0) {
        delete next[`master:${Number(removedEntry.masterVocabularyId)}`];
      }
      if (removedEntry?.id != null) {
        Object.keys(next).forEach((k) => {
          if (String(next[k]?.id) === String(removedEntry.id)) {
            delete next[k];
          }
        });
      }
      return next;
    });
  }, []);

  if (items.length === 0) {
    return (
      <EmptyState
        title={bLabel('Chưa có từ vựng để hiển thị', 'No vocabulary to display')}
        description={bLabel('Bạn có thể mở sổ tay từ vựng để ôn lại các từ đã lưu.', 'You can open your vocabulary notebook to review saved words.')}
      >
        <Link className="button secondary" to={ROUTES.VOCABULARY_NOTEBOOK}>
          <BilingualText vi="Mở sổ tay từ vựng" en="Open vocabulary notebook" />
        </Link>
      </EmptyState>
    );
  }

  const safeIndex = cardIndex < items.length ? cardIndex : 0;
  const currentItem = items[safeIndex] || items[0];
  const currentKey = vocabularyItemKey(currentItem);
  const currentSavedEntry = savedEntriesMap[currentKey] || null;
  const wordVi = currentItem.wordVi || currentItem.word || '';
  const meaningEn = currentItem.meaningEn || currentItem.meaning || currentItem.definition || currentItem.translation || '';
  const exampleVi = currentItem.exampleVi || currentItem.example || '';
  const exampleEn = currentItem.exampleEn || currentItem.exampleTranslation || currentItem.translation || '';
  const audioUrl = currentItem.audioUrl || currentItem.audio;
  const imageUrl = currentItem.imageUrl || currentItem.image;
  const pronunciation = currentItem.pronunciation || currentItem.ipa;
  const wordType = currentItem.wordType || currentItem.partOfSpeech || 'Từ vựng';
  const currentTone = detectVietnameseTone(wordVi);

  const nextCard = () => {
    setIsFlipped(false);
    setCardIndex((prev) => (prev + 1 < items.length ? prev + 1 : 0));
  };

  const prevCard = () => {
    setIsFlipped(false);
    setCardIndex((prev) => (prev - 1 >= 0 ? prev - 1 : items.length - 1));
  };

  const currentIsSingleSyllable = wordVi.trim().length > 0 && wordVi.trim().split(/\s+/).length === 1;
  const flashcardWordClass =
    wordVi.length > 28
      ? 'text-xl sm:text-2xl font-bold text-[#253044] leading-snug break-words m-0'
      : wordVi.length > 14
      ? 'text-2xl sm:text-3xl font-bold text-[#253044] leading-snug break-words m-0'
      : 'text-3xl sm:text-4xl font-bold text-[#253044] tracking-tight leading-tight break-words m-0';

  return (
    <div className="vocabulary-renderer space-y-5">
      {/* Thanh điều khiển chế độ xem */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#FFF7E8] border border-[#E8E5DF]">
        <div className="flex items-center gap-2">
          <BookOpen size={15} className="text-[#FF7A00] shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-[#253044]">
            <BilingualText vi={`Học ${items.length} từ vựng trọng tâm`} en={`Learn ${items.length} key vocabulary words`} />
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E8E5DF]">
          <button
            type="button"
            onClick={() => setViewMode('flashcard')}
            className={`inline-flex items-center gap-1.5 !h-8 !min-h-0 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === 'flashcard'
                ? '!bg-[#FF7A00] !text-white !border-[#FF7A00]'
                : 'secondary !bg-transparent !border-transparent !text-[#64748B] hover:!text-[#253044]'
            }`}
          >
            <Layers size={13} aria-hidden="true" />
            <span><BilingualText vi="Thẻ Flashcard" en="Flashcard" /></span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 !h-8 !min-h-0 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? '!bg-[#FF7A00] !text-white !border-[#FF7A00]'
                : 'secondary !bg-transparent !border-transparent !text-[#64748B] hover:!text-[#253044]'
            }`}
          >
            <LayoutGrid size={13} aria-hidden="true" />
            <span><BilingualText vi="Danh sách lưới" en="Grid view" /></span>
          </button>
        </div>
      </div>

      {/* CHẾ ĐỘ 1: THẺ TƯƠNG TÁC FLASHCARD 3D */}
      {viewMode === 'flashcard' && (
        <div className="flashcard-workspace max-w-xl mx-auto space-y-4">
          <div className="lesson-flashcard-scene">
            <div
              key={`flashcard-${safeIndex}-${currentKey}`}
              onClick={() => setIsFlipped((v) => !v)}
              role="button"
              tabIndex={0}
              aria-pressed={isFlipped}
              aria-label={bLabel(
                isFlipped ? `Mặt sau thẻ “${wordVi}” – Nhấn để lật lại mặt trước` : `Mặt trước thẻ “${wordVi}” – Nhấn để lật xem nghĩa`,
                isFlipped ? `Back of flashcard “${wordVi}” – Click to flip to front` : `Front of flashcard “${wordVi}” – Click to flip and reveal meaning`
              )}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsFlipped((v) => !v);
                }
              }}
              className={`lesson-flashcard-inner ${isFlipped ? 'is-flipped' : ''}`}
            >
              {/* FRONT FACE */}
              <div className="lesson-flashcard-face lesson-flashcard-front" aria-hidden={isFlipped}>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#FFF2D6] text-[#EA580C] font-semibold text-xs border border-[#FFE0B5]">
                    <BilingualText>{wordType}</BilingualText>
                  </span>

                  {currentIsSingleSyllable && (
                    <span className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${currentTone.badgeClass}`}>
                      <BilingualText vi={`${currentTone.nameVi} ( ${currentTone.symbol} )`} en={`${currentTone.nameEn} ( ${currentTone.symbol} )`} />
                    </span>
                  )}
                </div>

                <div className="text-center py-5 space-y-3">
                  {imageUrl && (
                    <div className="w-28 h-28 mx-auto rounded-xl overflow-hidden border border-[#E8E5DF] mb-2 bg-white flex items-center justify-center p-1">
                      <ContentImage
                        className="w-full h-full object-contain rounded-lg"
                        src={imageUrl}
                        alt={wordVi || bLabel('Hình minh họa từ vựng', 'Vocabulary illustration')}
                      />
                    </div>
                  )}

                  <h3 className={`${flashcardWordClass} vn-diacritic-safe`}>
                    {wordVi}
                  </h3>

                  {pronunciation && (
                    <p className="text-sm font-mono text-[#64748B] bg-[#F5F2EC] inline-block px-3 py-1 rounded-lg m-0">
                      {pronunciation}
                    </p>
                  )}

                  <div className="pt-1 flex justify-center">
                    <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <SpeakButton
                        text={wordVi}
                        audioUrl={audioUrl}
                        fallbackToSpeech={true}
                        className="w-11 h-11 rounded-full bg-[#FF7A00] hover:bg-[#EA580C] text-white flex items-center justify-center shadow-xs transition-colors"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E8E5DF]/70 text-xs text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EA580C]">
                    <RotateCcw size={12} aria-hidden="true" />
                    <BilingualText vi="Bấm để lật xem nghĩa" en="Click to flip and reveal meaning" />
                  </span>

                  {!preview && (
                    <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <SaveVocabularyButton
                        entry={currentItem}
                        lessonId={lessonId ? Number(lessonId) : null}
                        compact
                        showLabel
                        checking={checkingSaved}
                        initialSavedEntry={currentSavedEntry}
                        onSaved={(savedEntry) => handleEntrySaved(currentItem, savedEntry)}
                        onDeleted={(removedEntry) => handleEntryDeleted(currentItem, removedEntry)}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* BACK FACE */}
              <div className="lesson-flashcard-face lesson-flashcard-back" aria-hidden={!isFlipped}>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#FFF2D6] text-[#EA580C] font-semibold text-xs border border-[#FFE0B5]">
                    <BilingualText vi="Ý nghĩa & Ví dụ" en="Meaning & Example" />
                  </span>
                  <span className="text-xs font-medium text-[#64748B] truncate max-w-[55%] vn-diacritic-safe">
                    {wordVi}
                  </span>
                </div>

                <div className="text-center py-5 space-y-4">
                  <h3 className="text-xl sm:text-2xl font-semibold text-[#253044] leading-snug m-0 break-words">
                    {meaningEn}
                  </h3>

                  {exampleVi && (
                    <div className="bg-[#FFF7E8] rounded-xl p-3.5 border border-[#E8E5DF] text-left space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#EA580C]">
                          <BilingualText vi="Ví dụ:" en="Example:" />
                        </span>
                        <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                          <SpeakButton
                            text={exampleVi}
                            fallbackToSpeech={true}
                            className="p-1"
                          />
                        </div>
                      </div>
                      <p className="text-sm font-medium text-[#253044] m-0 leading-relaxed vn-diacritic-safe">
                        {exampleVi}
                      </p>
                      {exampleEn && (
                        <p className="text-xs text-[#64748B] italic m-0 leading-relaxed">
                          {exampleEn}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E8E5DF]/70 text-xs text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EA580C]">
                    <RotateCcw size={12} aria-hidden="true" />
                    <BilingualText vi="Bấm để xem lại mặt trước" en="Click to flip back" />
                  </span>

                  {!preview && (
                    <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <SaveVocabularyButton
                        entry={currentItem}
                        lessonId={lessonId ? Number(lessonId) : null}
                        compact
                        showLabel
                        checking={checkingSaved}
                        initialSavedEntry={currentSavedEntry}
                        onSaved={(savedEntry) => handleEntrySaved(currentItem, savedEntry)}
                        onDeleted={(removedEntry) => handleEntryDeleted(currentItem, removedEntry)}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {currentItem.masterVocabularyId && (
            <Link className="text-link text-xs inline-block" to={`/vocabulary/${currentItem.masterVocabularyId}`}>
              <BilingualText vi="Xem từ trong danh mục" en="View dictionary entry" />
            </Link>
          )}

          {/* Thanh điều hướng Thẻ */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={prevCard}
              className="secondary inline-flex items-center justify-center gap-1.5 !h-9 !min-h-0 !px-3.5 !py-0 !rounded-xl !text-xs sm:!text-sm !font-semibold !text-[#253044] !bg-white hover:!bg-[#FFF7ED] hover:!text-[#C2410C] !border !border-[#E8E5DF] hover:!border-[#FED7AA] !shadow-none cursor-pointer transition-colors"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span><BilingualText vi="Từ trước" en="Previous" /></span>
            </button>

            <span className="inline-flex items-center h-8 px-3 rounded-lg bg-[#FFF7ED] text-xs font-semibold text-[#C2410C] tabular-nums">
              <BilingualText vi={`Thẻ ${safeIndex + 1} / ${items.length}`} en={`Card ${safeIndex + 1} / ${items.length}`} />
            </span>

            <button
              type="button"
              onClick={nextCard}
              className="inline-flex items-center justify-center gap-1.5 !h-9 !min-h-0 !px-3.5 !py-0 !rounded-xl !text-xs sm:!text-sm !font-semibold !text-white !bg-[#FF7A00] hover:!bg-[#EA580C] !border !border-[#FF7A00] !shadow-none cursor-pointer transition-colors"
            >
              <span><BilingualText vi="Từ tiếp theo" en="Next" /></span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* CHẾ ĐỘ 2: DANH SÁCH LƯỚI CONTAINER-AWARE (đồng bộ bookmark với Flashcard) */}
      {viewMode === 'grid' && (
        <div className="lc-vocab-grid-container">
          <div className="lc-vocab-grid">
            {items.map((item, index) => {
              const itemKey = vocabularyItemKey(item);
              const itemSavedEntry = savedEntriesMap[itemKey] || null;
              const itemWord = item.wordVi || item.word || '';
              const itemIsSingle = itemWord.trim().length > 0 && itemWord.trim().split(/\s+/).length === 1;
              const itemTone = itemIsSingle ? detectVietnameseTone(itemWord) : null;
              const itemMeaning = item.meaningEn || item.meaning || item.definition || item.translation || '';
              const itemExampleVi = item.exampleVi || item.example || '';
              const itemExampleEn = item.exampleEn || item.exampleTranslation || item.translation || '';
              const itemAudioUrl = item.audioUrl || item.audio;
              const itemImageUrl = item.imageUrl || item.image;
              const itemPronunciation = item.pronunciation || item.ipa;
              const itemWordType = item.wordType || item.partOfSpeech || '';

              return (
                <div
                  key={`${itemKey}-${index}`}
                  className="activity-word bg-white rounded-xl border border-[#E8E5DF] p-4 hover:border-[#FFE0B5] transition-colors space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    {(itemWordType || itemTone) && (
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        {itemWordType && (
                          <span className="px-2 py-0.5 rounded-md bg-[#FFF2D6] text-[#EA580C] font-semibold text-[11px] border border-[#FFE0B5]">
                            <BilingualText>{itemWordType}</BilingualText>
                          </span>
                        )}
                        {itemTone && (
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${itemTone.badgeClass}`}>
                            <BilingualText vi={itemTone.nameVi} en={itemTone.nameEn} />
                          </span>
                        )}
                      </div>
                    )}

                    {itemImageUrl && (
                      <div className="w-full h-28 rounded-lg overflow-hidden border border-[#E8E5DF]/70 bg-[#FFFDF9] flex items-center justify-center p-1">
                        <ContentImage
                          className="w-full h-full object-contain rounded-md"
                          src={itemImageUrl}
                          alt={itemWord || bLabel('Hình minh họa từ vựng', 'Vocabulary illustration')}
                        />
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-2 pt-0.5">
                      <div className="min-w-0">
                        <h3 className="text-[17px] font-bold text-[#253044] leading-snug m-0 vn-diacritic-safe">
                          {itemWord}
                        </h3>
                        {itemPronunciation && (
                          <small className="text-xs font-mono text-[#64748B] block mt-0.5">
                            {itemPronunciation}
                          </small>
                        )}
                      </div>

                      <SpeakButton
                        text={itemWord}
                        audioUrl={itemAudioUrl}
                        fallbackToSpeech={true}
                        className="shrink-0"
                      />
                    </div>

                    {itemMeaning && (
                      <p className="text-sm font-normal text-[#475569] leading-relaxed m-0">
                        {itemMeaning}
                      </p>
                    )}

                    {itemExampleVi && (
                      <div className="bg-[#FFFDF9] rounded-lg p-2.5 text-xs border border-[#E8E5DF]/70 space-y-0.5">
                        <p className="font-medium text-[#253044] m-0 leading-relaxed vn-diacritic-safe">{itemExampleVi}</p>
                        {itemExampleEn && <p className="italic m-0 text-[#64748B] leading-relaxed">{itemExampleEn}</p>}
                      </div>
                    )}
                  </div>

                  {!preview && (
                    <div className="pt-2 border-t border-[#E8E5DF]/60">
                      <SaveVocabularyButton
                        entry={item}
                        lessonId={lessonId ? Number(lessonId) : null}
                        compact
                        showLabel
                        checking={checkingSaved}
                        initialSavedEntry={itemSavedEntry}
                        onSaved={(savedEntry) => handleEntrySaved(item, savedEntry)}
                        onDeleted={(removedEntry) => handleEntryDeleted(item, removedEntry)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * =========================================================================
 * SUB-COMPONENT: GRAMMAR RENDERER (CẤU TRÚC NGỮ PHÁP RÕ RÀNG, CHUYÊN NGHIỆP)
 * =========================================================================
 */
function GrammarRenderer({ activity = {}, content = {} }) {
  useTextLanguage();
  const grammarTopics = useMemo(() => {
    if (activity.grammarTopics?.length) return activity.grammarTopics;
    if (Array.isArray(content.grammarTopics) && content.grammarTopics.length) return content.grammarTopics;
    if (Array.isArray(content.topics) && content.topics.length) return content.topics;
    if (Array.isArray(content.grammar) && content.grammar.length) return content.grammar;
    if (content.grammar && typeof content.grammar === 'object') return [content.grammar];
    if (content.structurePattern || content.explanationVi || content.titleVi) return [content];
    if (activity.grammar && typeof activity.grammar === 'object') {
      return Array.isArray(activity.grammar) ? activity.grammar : [activity.grammar];
    }
    return [];
  }, [activity, content]);

  if (grammarTopics.length === 0) {
    return (
      <EmptyState
        title={bilingualLabel("Chưa có nội dung ngữ pháp", "No grammar content")}
        description={bilingualLabel("Nội dung ngữ pháp đang được biên soạn cho bài học này.", "Grammar content is being prepared for this lesson.")}
      />
    );
  }

  return (
    <div className="grammar-renderer lc-content-stack divide-y divide-[#E8E5DF] space-y-6">
      {grammarTopics.map((topic, topicIdx) => {
        const titlePair = getLocalizedPair(topic, 'title');
        const pattern = topic.structurePattern || topic.pattern || '';
        const explanation = topic.explanationVi || topic.explanation || '';
        const explanationEn = topic.explanationEn || '';
        const commonMistakesVi = topic.commonMistakesVi || topic.commonMistakes || '';
        const commonMistakesEn = topic.commonMistakesEn || '';
        const topicNoteVi = topic.noteVi || topic.note || '';
        const topicNoteEn = topic.noteEn || '';
        const examples = topic.examples || [];

        return (
          <section
            key={topic.id || topicIdx}
            className={`${topicIdx > 0 ? 'pt-6' : ''} space-y-5`}
          >
            {/* Grammar Topic Heading */}
            {(titlePair.vi || titlePair.en) && (
              <div className="space-y-1">
                {grammarTopics.length > 1 && (
                  <span className="text-xs font-semibold text-[#EA580C]">
                    <BilingualText vi={`Điểm ngữ pháp #${topicIdx + 1}`} en={`Grammar point #${topicIdx + 1}`} />
                  </span>
                )}
                <h3 className="text-lg sm:text-xl font-semibold text-[#253044] leading-snug m-0">
                  <BilingualText vi={titlePair.vi} en={titlePair.en} />
                </h3>
              </div>
            )}

            {/* Highlighted Cream Structure Formula */}
            {pattern && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#64748B] block">
                  <BilingualText vi="Công thức cấu trúc" en="Structure pattern" />
                </span>
                <div className="px-4 py-3.5 rounded-xl bg-[#FFF7E8] border border-[#FFE0B5]">
                  <span className="text-[15px] sm:text-base font-semibold text-[#253044] font-mono leading-relaxed break-words">
                    {pattern}
                  </span>
                </div>
              </div>
            )}

            {/* Explanation & Usage */}
            {(explanation || explanationEn) && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#64748B] block">
                  <BilingualText vi="Giải thích và cách dùng" en="Explanation & usage" />
                </span>
                <div className="lc-prose space-y-2">
                  {explanation && <RichText text={explanation} />}
                  {explanationEn && explanationEn !== explanation && (
                    <p className="text-sm text-[#64748B] italic pt-2 border-t border-[#E8E5DF]/70 m-0">
                      {explanationEn}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Examples */}
            {examples.length > 0 && (
              <div className="space-y-2.5">
                <span className="text-xs font-semibold text-[#64748B] block">
                  <BilingualText vi="Ví dụ" en="Examples" />
                </span>

                <div className="space-y-2">
                  {examples.map((example, i) => {
                    const exVi = example.vietnameseText || example.vietnamese || example.exampleVi || example.sentenceVi || example.textVi || '';
                    const exEn = example.translation || example.english || example.exampleEn || example.meaningEn || example.textEn || '';
                    const exNote = example.note || example.explanation || example.explanationVi || '';
                    const exAudio = example.audioUrl || example.audio;

                    return (
                      <div
                        key={i}
                        className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl bg-[#FFFDF9] hover:bg-[#FFF7E8]/70 border border-[#E8E5DF] transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-base font-medium text-[#253044] m-0 leading-relaxed vn-diacritic-safe">
                            {exVi}
                          </p>
                          {exEn && (
                            <p className="text-sm text-[#64748B] italic m-0 leading-relaxed">
                              {exEn}
                            </p>
                          )}
                          {exNote && (
                            <p className="text-xs text-[#64748B] m-0 pt-0.5">
                              <span className="font-semibold text-[#EA580C] mr-1">
                                <BilingualText vi="Gợi ý:" en="Note:" />
                              </span>
                              {exNote}
                            </p>
                          )}
                        </div>

                        {exVi && (
                          <SpeakButton
                            text={exVi}
                            audioUrl={exAudio}
                            fallbackToSpeech={true}
                            className="shrink-0 p-1.5"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Common Mistakes */}
            {(commonMistakesVi || commonMistakesEn) && (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-50/75 border border-rose-200 text-rose-950 text-sm">
                <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1 min-w-0">
                  <strong className="block text-rose-900 font-semibold text-xs">
                    <BilingualText vi="Lỗi thường gặp cần tránh" en="Common mistakes to avoid" />
                  </strong>
                  {commonMistakesVi && (
                    <p className="m-0 leading-relaxed text-sm">
                      {commonMistakesVi}
                    </p>
                  )}
                  {commonMistakesEn && commonMistakesEn !== commonMistakesVi && (
                    <p className="m-0 text-rose-800/80 italic text-xs">
                      {commonMistakesEn}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Topic-specific Notes (rendered only when present in source data) */}
            {(topicNoteVi || topicNoteEn) && (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#FFFDF9] border border-[#E8E5DF] text-xs sm:text-sm text-[#475569]">
                <Lightbulb size={15} className="text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">
                  <BilingualText vi={topicNoteVi || topicNoteEn} en={topicNoteEn || topicNoteVi} />
                </span>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
export default LessonActivities;
