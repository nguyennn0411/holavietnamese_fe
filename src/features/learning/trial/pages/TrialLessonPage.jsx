/**
 * Trang học thử một bài.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { setDeviceVoiceOnly } from '@/utils/speech';
import { useAuth } from '@/features/auth/context/AuthContext';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { EmptyState } from '@/shared/components/common/Ui';
import { LessonSidebar } from '@/features/learning/lesson/components/LessonSidebar';
import { LessonActivities } from '@/features/learning/lesson/components/LessonActivities';
import { LessonContent } from '@/features/learning/lesson/components/LessonContent';
import { getTrialCourses, getTrialLesson } from '@/features/learning/trial/data/trialCourseRepository';
import {
  computeCourseProgress,
  computeLessonProgress,
  markTrialActivityComplete,
  readTrialProgress,
  recordLastVisitedLesson,
} from '@/features/learning/trial/data/trialProgressStorage';
import './trial-course.css';

export function TrialLessonPage() {
  useTextLanguage();
  const { courseSlug, lessonSlug } = useParams();
  return <TrialLessonScreen key={`${courseSlug}:${lessonSlug}`} courseSlug={courseSlug} lessonSlug={lessonSlug} />;
}

// Màn học thử.
function TrialLessonScreen({ courseSlug, lessonSlug }) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { course, lesson } = getTrialLesson(courseSlug, lessonSlug);
  const otherCourse = getTrialCourses().find((c) => c.slug !== course?.slug);

  const [progressState, setProgressState] = useState(() => readTrialProgress());
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  // Khóa học mẫu chỉ dùng giọng trình duyệt để mọi câu cùng một giọng.
  useEffect(() => {
    setDeviceVoiceOnly(true);
    return () => setDeviceVoiceOnly(false);
  }, []);

  useEffect(() => {
    if (course?.slug && lesson?.slug) {
      setProgressState(recordLastVisitedLesson(course.slug, lesson.slug));
    }
  }, [course?.slug, lesson?.slug]);

  useEffect(() => {
    const sync = () => setProgressState(readTrialProgress());
    window.addEventListener('hola:trial-progress-updated', sync);
    return () => window.removeEventListener('hola:trial-progress-updated', sync);
  }, []);

  const lessonProgress = useMemo(
    () => (lesson ? computeLessonProgress(lesson, progressState) : null),
    [lesson, progressState],
  );

  const courseProgress = useMemo(
    () => (course ? computeCourseProgress(course, progressState) : null),
    [course, progressState],
  );

  const sidebarLessons = useMemo(() => {
    if (!course) return [];
    return (course.lessons || []).map((item) => {
      const lp = computeLessonProgress(item, progressState);
      return {
        ...item,
        isCompleted: lp.isCompleted,
        learningStatus: lp.isCompleted ? 'COMPLETED' : lp.completedCount > 0 ? 'IN_PROGRESS' : 'NOT_STARTED',
        isLocked: false,
      };
    });
  }, [course, progressState]);

  const hydratedLesson = useMemo(() => {
    if (!lesson) return null;
    return {
      ...lesson,
      progress: lessonProgress,
    };
  }, [lesson, lessonProgress]);

  const handleCompleteActivity = useCallback(
    async (activity) => {
      const nextState = markTrialActivityComplete(activity.id);
      setProgressState(nextState);
      const nextLp = computeLessonProgress(lesson, nextState);
      return {
        ...nextLp,
        activityCompleted: true,
      };
    },
    [lesson],
  );

  const buildQuizUrl = useCallback(
    (activity) => {
      if (!course || !lesson || !activity?.quizKey) return ROUTES.TRIAL;
      const search = new URLSearchParams({
        fromLesson: lesson.slug,
        activityId: activity.id,
      });
      return `/trial/${course.slug}/quizzes/${activity.quizKey}?${search.toString()}`;
    },
    [course, lesson],
  );

  const handleOpenQuiz = useCallback(
    (activity) => {
      navigate(buildQuizUrl(activity));
    },
    [navigate, buildQuizUrl],
  );

  const renderQuizActivity = useCallback(
    (activity) => {
      const quiz = course?.quizzes?.[activity.quizKey];
      const quizResult = activity.quizKey ? progressState.quizResults?.[activity.quizKey] : null;
      const quizUrl = buildQuizUrl(activity);

      return (
        <div className="quiz-gate text-center py-8 sm:py-10 px-4 sm:px-6 space-y-4 bg-gradient-to-br from-[#FFF7E8] to-white rounded-2xl border border-[#E8E5DF]">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF0DC] text-[#C2410C] border border-[#FFCD00]/60 text-xs font-extrabold uppercase tracking-wider">
            <Award size={13} />
            <BilingualText
              vi={quiz?.isFinal ? 'Ôn tập cuối khóa' : 'Kiểm tra cuối bài'}
              en={quiz?.isFinal ? 'Final course review' : 'Lesson check quiz'}
            />
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-[#253044] m-0">
            <BilingualText
              vi={quiz?.titleVi || activity.titleVi || 'Nhìn xem bạn đã nắm được gì!'}
              en={quiz?.title || activity.title || 'Check what you have learned!'}
            />
          </h2>

          <p className="lead text-sm sm:text-base text-[#64748B] max-w-lg mx-auto m-0">
            <BilingualText
              vi={quiz?.descriptionVi || 'Củng cố kiến thức bằng bài kiểm tra trắc nghiệm có chấm điểm và giải thích chi tiết ngay lập tức.'}
              en={quiz?.description || 'Reinforce what you studied with an interactive graded quiz and detailed bilingual explanations.'}
            />
          </p>

          {quiz && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs font-bold text-[#253044]">
              <span className="px-3 py-1.5 rounded-xl bg-white border border-[#E8E5DF]">
                <BilingualText vi={`${quiz.questionCount} câu hỏi`} en={`${quiz.questionCount} questions`} />
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-white border border-[#E8E5DF]">
                <BilingualText vi={`Điểm đạt: ${quiz.passingScore}%`} en={`Passing score: ${quiz.passingScore}%`} />
              </span>
              {quiz.timeLimitMinutes > 0 && (
                <span className="px-3 py-1.5 rounded-xl bg-white border border-[#E8E5DF]">
                  <BilingualText vi={`${quiz.timeLimitMinutes} phút`} en={`${quiz.timeLimitMinutes} min`} />
                </span>
              )}
            </div>
          )}

          {quizResult && (
            <div
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border ${
                quizResult.passed
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              <CheckCircle2 size={14} className={quizResult.passed ? 'text-emerald-600' : 'text-amber-600'} />
              <BilingualText
                vi={`Kết quả gần nhất: ${quizResult.scorePercent}% (${quizResult.correctCount}/${quizResult.totalQuestions} câu đúng)`}
                en={`Latest score: ${quizResult.scorePercent}% (${quizResult.correctCount}/${quizResult.totalQuestions} correct)`}
              />
            </div>
          )}

          <div className="pt-2">
            <Link
              className="button inline-flex items-center gap-2 py-3 px-6 rounded-2xl bg-[#FF7A00] hover:bg-[#EA580C] text-white font-black text-sm shadow-md no-underline"
              to={quizUrl}
            >
              <BilingualText
                vi={quizResult ? 'Làm lại quiz ngay →' : 'Bắt đầu quiz ngay →'}
                en={quizResult ? 'Retake quiz now →' : 'Start quiz now →'}
              />
            </Link>
          </div>
        </div>
      );
    },
    [course, progressState.quizResults, buildQuizUrl],
  );

  if (!course || !lesson) {
    return (
      <div className="py-10">
        <EmptyState
          title={bilingualLabel('Không tìm thấy bài học thử', 'Trial lesson not found')}
          description={bilingualLabel('Bài học thử bạn mở không tồn tại. Hãy quay lại danh sách khóa học thử miễn phí.', 'This trial lesson could not be found. Return to the free trial catalog.')}
        >
          <Link className="button primary" to={ROUTES.TRIAL}>
            <BilingualText vi="Về trang khóa học thử" en="Back to trial courses" />
          </Link>
        </EmptyState>
      </div>
    );
  }

  const lessonLinkBuilder = (item) => `/trial/${course.slug}/lessons/${item.slug}`;

  return (
    <div className="lesson-learning-screen trial-lesson-screen w-full max-w-none space-y-4 transition-all duration-300">
      {/* TOP HEADER BAR — mirrors LessonLearningPage */}
      <header className="bg-white/95 backdrop-blur-md rounded-2xl border border-[#E8E5DF] p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs sticky top-2 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/trial/${course.slug}`}
            className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors no-underline shrink-0"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">
              <BilingualText vi="Giáo trình" en="Course" />
            </span>
          </Link>

          <div className="h-4 w-[1px] bg-stone-200 hidden sm:block shrink-0" />

          <div className="min-w-0 flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60 shrink-0">
              <BilingualText vi={`BÀI ${lesson.lessonOrder}`} en={`LESSON ${lesson.lessonOrder}`} />
            </span>
            <h1 className="text-sm sm:text-base font-extrabold text-stone-900 truncate tracking-tight m-0">
              <BilingualText vi={lesson.titleVi || lesson.title} en={lesson.title} />
            </h1>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-stone-100">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FFF7E8] border border-[#FED7AA] text-[#C2410C] text-[11px] font-extrabold">
            <Sparkles size={12} />
            <BilingualText vi="Học thử miễn phí" en="Free trial" />
          </span>

          <div
            className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-stone-50 border border-stone-200/60 text-xs font-medium text-stone-600"
            title={bilingualLabel(
              `${courseProgress.completedLessons}/${courseProgress.totalLessons} bài đã xong`,
              `${courseProgress.completedLessons}/${courseProgress.totalLessons} lessons completed`,
            )}
          >
            <CheckCircle2 size={14} className="text-emerald-600" />
            <span>
              {courseProgress.completedLessons}/{courseProgress.totalLessons}{' '}
              <span className="hidden lg:inline">
                <BilingualText vi="bài" en="lessons" />
              </span>
            </span>
            <div className="w-12 h-1.5 bg-stone-200 rounded-full overflow-hidden hidden sm:block ml-0.5">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${courseProgress.progressPercentage}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="lesson-roadmap-toggle lg:hidden ml-auto inline-flex !h-9 !w-9 !min-h-0 items-center justify-center !rounded-full !border !border-[#E8E5DF] !bg-white !p-0 !text-[#24382B] shadow-xs transition-all hover:!border-[#24382B] hover:!bg-[#24382B] hover:!text-white cursor-pointer"
            title={sidebarOpen ? bilingualLabel('Ẩn danh sách bài', 'Hide lesson list') : bilingualLabel('Hiện danh sách bài', 'Show lesson list')}
            aria-label={sidebarOpen ? bilingualLabel('Ẩn danh sách bài', 'Hide lesson list') : bilingualLabel('Hiện danh sách bài', 'Show lesson list')}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? <ChevronLeft size={16} strokeWidth={2.2} /> : <ChevronRight size={16} strokeWidth={2.2} />}
          </button>
        </div>
      </header>

      {/* MAIN LAYOUT — reuses real LessonSidebar + real LessonActivities */}
      <div className="relative">
        <div className="flex gap-4 items-start">
          {/* Desktop Course Roadmap Sidebar */}
          {sidebarOpen && (
            <aside className="w-80 shrink-0 hidden lg:block sticky top-20 self-start">
              <LessonSidebar
                lessons={sidebarLessons}
                courseId={course.slug}
                currentId={lesson.id}
                onClose={() => setSidebarOpen(false)}
                courseTitle={bilingualLabel(course.titleVi || course.title, course.title)}
                lessonLinkBuilder={lessonLinkBuilder}
              />
            </aside>
          )}

          {!sidebarOpen && (
            <aside className="hidden lg:flex w-10 shrink-0 sticky top-20 self-start justify-center pt-2">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lesson-roadmap-toggle inline-flex !h-9 !w-9 !min-h-0 items-center justify-center !rounded-full !border !border-[#E8E5DF] !bg-white !p-0 !text-[#24382B] shadow-sm transition-all hover:!border-[#24382B] hover:!bg-[#24382B] hover:!text-white cursor-pointer"
                title={bilingualLabel('Mở lộ trình khóa học', 'Show course roadmap')}
                aria-label={bilingualLabel('Mở lộ trình khóa học', 'Show course roadmap')}
                aria-expanded="false"
              >
                <ChevronRight size={17} strokeWidth={2.2} />
              </button>
            </aside>
          )}

          {/* Main Interactive Lesson Area */}
          <div className="flex-1 min-w-0 space-y-5">
            <LessonActivities
              lessonId={lesson.id}
              courseId={course.slug}
              previewLesson={hydratedLesson}
              trialMode={true}
              onCompleteActivity={handleCompleteActivity}
              onOpenQuiz={handleOpenQuiz}
              quizLinkBuilder={buildQuizUrl}
              renderQuizActivity={renderQuizActivity}
              nextLessonId={lesson.nextLessonId}
              onNextLesson={() => {
                if (lesson.nextLessonId) {
                  navigate(`/trial/${course.slug}/lessons/${lesson.nextLessonId}`);
                }
              }}
              fallback={
                <div className="card">
                  <LessonContent lesson={lesson} />
                </div>
              }
            />

            {/* Bottom Lesson Switcher & Next-Step Conversion Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 rounded-2xl bg-white border border-[#E8E5DF] shadow-xs">
              <div>
                {lesson.previousLessonId ? (
                  <Link
                    to={`/trial/${course.slug}/lessons/${lesson.previousLessonId}`}
                    className="inline-flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-[#253044] bg-[#FFF7E8] hover:bg-[#FFF2D6] border border-[#E8E5DF] no-underline"
                  >
                    <ArrowLeft size={14} />
                    <BilingualText vi="Bài trước" en="Previous lesson" />
                  </Link>
                ) : (
                  <Link
                    to={`/trial/${course.slug}`}
                    className="inline-flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-[#64748B] hover:text-[#253044] bg-stone-50 border border-stone-200 no-underline"
                  >
                    <ArrowLeft size={14} />
                    <BilingualText vi="Tổng quan khóa thử" en="Course overview" />
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {lesson.nextLessonId ? (
                  <Link
                    to={`/trial/${course.slug}/lessons/${lesson.nextLessonId}`}
                    className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#24382B] hover:bg-[#1a291f] shadow-xs no-underline"
                  >
                    <BilingualText vi="Bài học tiếp theo" en="Next lesson" />
                    <ArrowRight size={14} />
                  </Link>
                ) : otherCourse ? (
                  <Link
                    to={`/trial/${otherCourse.slug}`}
                    className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#24382B] hover:bg-[#1a291f] shadow-xs no-underline"
                  >
                    <BilingualText vi={`Thử khóa tiếp: ${otherCourse.titleVi}`} en={`Try next course: ${otherCourse.title}`} />
                    <ArrowRight size={14} />
                  </Link>
                ) : null}

                {!isAuthenticated && (
                  <Link
                    to={ROUTES.REGISTER}
                    state={{ from: '/onboarding/reason' }}
                    className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-xs sm:text-sm font-black text-white bg-[#FF7A00] hover:bg-[#EA580C] shadow-xs no-underline"
                  >
                    <BilingualText vi="Tạo tài khoản miễn phí" en="Create free account" />
                    <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile / Tablet Drawer for Sidebar */}
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="relative w-full max-w-xs sm:max-w-sm bg-white h-full shadow-2xl z-10 flex flex-col">
              <LessonSidebar
                lessons={sidebarLessons}
                courseId={course.slug}
                currentId={lesson.id}
                onClose={() => setSidebarOpen(false)}
                courseTitle={bilingualLabel(course.titleVi || course.title, course.title)}
                lessonLinkBuilder={lessonLinkBuilder}
                isDrawer
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default TrialLessonPage;
