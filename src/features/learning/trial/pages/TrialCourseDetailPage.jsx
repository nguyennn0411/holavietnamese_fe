/**
 * Trang chi tiết khóa học thử.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  HelpCircle,
  Layers,
  MessageCircle,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/context/AuthContext';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { EmptyState } from '@/shared/components/common/Ui';
import { getTrialCourse, getTrialCourses } from '@/features/learning/trial/data/trialCourseRepository';
import {
  collectTrialSummaryForRegister,
  computeCourseProgress,
  computeLessonProgress,
  readTrialProgress,
  resetTrialProgress,
} from '@/features/learning/trial/data/trialProgressStorage';
import './trial-course.css';

// Định dạng thời lượng.
function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return bilingualLabel('0 phút', '0 min');
  if (minutes < 60) return bilingualLabel(`${minutes} phút`, `${minutes} min`);
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `${hours}h ${rem}m` : bilingualLabel(`${hours} giờ`, `${hours} hrs`);
}

// Tách danh sách kết quả đạt được.
function parseOutcomes(raw = '') {
  if (!raw) return [];
  if (raw.includes(' / ')) {
    const [viPart, enPart] = raw.split(' / ');
    const viItems = viPart.split(/[.;]/).map((s) => s.trim()).filter(Boolean);
    const enItems = (enPart || '').split(/[.;]/).map((s) => s.trim()).filter(Boolean);
    return viItems.map((vi, idx) => ({ vi, en: enItems[idx] || '' }));
  }
  return raw.split(/[.;]/).map((s) => s.trim()).filter(Boolean).map((vi) => ({ vi, en: '' }));
}

// Trang chi tiết.
export function TrialCourseDetailPage() {
  useTextLanguage();
  const { courseSlug } = useParams();
  const { isAuthenticated } = useAuth();
  const course = getTrialCourse(courseSlug);
  const otherCourses = getTrialCourses().filter((c) => c.slug !== course?.slug);
  const [progressState, setProgressState] = useState(() => readTrialProgress());

  useEffect(() => {
    const sync = () => setProgressState(readTrialProgress());
    window.addEventListener('hola:trial-progress-updated', sync);
    return () => window.removeEventListener('hola:trial-progress-updated', sync);
  }, []);

  const [expandedModules, setExpandedModules] = useState(() => new Set((course?.modules || []).map((m) => m.id)));

  useEffect(() => {
    if (course?.modules) {
      setExpandedModules(new Set(course.modules.map((m) => m.id)));
    }
  }, [course?.slug]);

  const outcomes = useMemo(() => parseOutcomes(course?.learningOutcomes), [course?.learningOutcomes]);

  if (!course) {
    return (
      <div className="py-10">
        <EmptyState
          title={bilingualLabel('Không tìm thấy khóa học thử', 'Trial course not found')}
          description={bilingualLabel('Khóa học thử bạn chọn không tồn tại. Hãy quay lại danh sách khóa học thử miễn phí.', 'The requested trial course does not exist. Return to the free trial catalog.')}
        >
          <Link className="button primary" to={ROUTES.TRIAL}>
            <BilingualText vi="Xem danh sách khóa học thử" en="Browse trial courses" />
          </Link>
        </EmptyState>
      </div>
    );
  }

  const courseProgress = computeCourseProgress(course, progressState);
  const resumeUrl = `/trial/${course.slug}/lessons/${courseProgress.resumeLessonSlug || course.lessons[0]?.slug}`;
  const finalQuiz = course.finalQuizKey ? course.quizzes?.[course.finalQuizKey] : null;
  const finalQuizResult = course.finalQuizKey ? progressState.quizResults?.[course.finalQuizKey] : null;
  const coverSrc = `${import.meta.env.BASE_URL}${(course.coverImage || '/design/hero/vietnam-pho-banner.jpg').replace(/^\//, '')}`;
  const trialAnswers = collectTrialSummaryForRegister(progressState);
  const isAllExpanded = course.modules.length > 0 && expandedModules.size >= course.modules.length;

  const toggleModule = (id) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (isAllExpanded) setExpandedModules(new Set());
    else setExpandedModules(new Set(course.modules.map((m) => m.id)));
  };

  return (
    <div className="course-detail-view w-full space-y-6">
      {/* Top Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={ROUTES.TRIAL}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#253044] transition-colors no-underline"
        >
          <ArrowLeft size={14} />
          <BilingualText vi="Tất cả khóa học thử" en="All trial courses" />
        </Link>

        {otherCourses[0] && (
          <Link
            to={`/trial/${otherCourses[0].slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#EA580C] hover:underline no-underline"
          >
            <BilingualText
              vi={`Xem khóa thử còn lại: ${otherCourses[0].titleVi}`}
              en={`Explore other trial course: ${otherCourses[0].title}`}
            />
            <ArrowRight size={13} />
          </Link>
        )}
      </div>

      {/* 2-column layout matching CourseDetailPage */}
      <div className="grid grid-cols-1 lg:grid-cols-[66fr_34fr] xl:grid-cols-[68fr_32fr] gap-8 items-start">
        {/* LEFT COLUMN */}
        <div className="w-full space-y-7">
          {/* Course Hero */}
          <section className="bg-gradient-to-br from-[#FFF7E8] via-[#FDFBF7] to-[#F7F0E3] rounded-3xl border border-[#E8E5DF] p-6 sm:p-9 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3.5 py-1 rounded-full bg-[#FF7A00] text-white font-extrabold text-xs uppercase tracking-wider shadow-xs">
                {course.level}
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF2D6] text-[#EA580C] border border-[#FFCD00]/60 font-bold text-xs">
                <Sparkles size={12} />
                <BilingualText vi="Khóa học thử miễn phí · Mở sẵn toàn bộ bài" en="Free trial course · All lessons open" />
              </span>
              {courseProgress.isCompleted && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs">
                  <CheckCircle2 size={13} />
                  <BilingualText vi="Đã hoàn thành học thử" en="Trial completed" />
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#253044] tracking-tight leading-tight m-0">
              <BilingualText vi={course.titleVi || course.title} en={course.title} />
            </h1>

            <p className="text-sm sm:text-base text-[#64748B] leading-relaxed m-0">
              <BilingualText vi={course.descriptionVi || course.description} en={course.description} />
            </p>

            <div className="pt-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/80 border border-[#E8E5DF]/70 text-xs font-semibold text-[#253044]">
                <BilingualText vi="Lộ trình chuẩn CEFR A1" en="CEFR A1 standard roadmap" />
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/80 border border-[#E8E5DF]/70 text-xs font-semibold text-[#253044]">
                <BilingualText vi="Flashcard âm thanh & Văn hóa" en="Audio flashcards & Culture" />
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/80 border border-[#E8E5DF]/70 text-xs font-semibold text-[#253044]">
                <BilingualText vi="Quiz cuối bài chấm tức thì" en="Instant graded quizzes" />
              </div>
            </div>
          </section>

          {/* Learning Outcomes */}
          {outcomes.length > 0 && (
            <section className="bg-white rounded-3xl border border-[#E8E5DF] p-6 sm:p-8 shadow-xs space-y-4">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-[#253044] m-0">
                  <BilingualText vi="Bạn sẽ học được gì từ khóa học này" en="What you will learn in this course" />
                </h2>
                <p className="text-xs text-[#64748B] mt-1 m-0">
                  <BilingualText vi="Chuẩn đầu ra cốt lõi sau khi hoàn thành khóa học thử." en="Core outcomes after completing this trial course." />
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {outcomes.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#FFF7E8] border border-[#E8E5DF]/70">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                    <span className="text-xs sm:text-sm font-semibold text-[#253044] leading-snug">
                      <BilingualText vi={item.vi} en={item.en || undefined} />
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Curriculum Accordions */}
          <section className="bg-white rounded-3xl border border-[#E8E5DF] p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8E5DF]/50 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <BookOpen size={20} className="text-[#FF7A00]" />
                  <h2 className="text-lg sm:text-xl font-black text-[#253044] m-0">
                    <BilingualText vi="Nội dung khóa học" en="Course curriculum" />
                  </h2>
                </div>
                <p className="text-xs text-[#64748B] mt-1 m-0">
                  <span><BilingualText vi={`${course.moduleCount} học phần`} en={`${course.moduleCount} modules`} /></span>
                  <span className="mx-1.5">•</span>
                  <span><BilingualText vi={`${course.totalLessons} bài học`} en={`${course.totalLessons} lessons`} /></span>
                  <span className="mx-1.5">•</span>
                  <span>{formatDuration(course.estimatedMinutes)}</span>
                </p>
              </div>

              {course.modules.length > 1 && (
                <button
                  type="button"
                  onClick={toggleAll}
                  className="course-action-expand-btn secondary self-start sm:self-center text-xs font-bold !text-[#EA580C] hover:!text-[#C2410C] py-2 px-3.5 rounded-xl !bg-[#FFF7E8] hover:!bg-[#FFEDD5] !border !border-[#FED7AA] hover:!border-[#FDBA74] cursor-pointer shadow-2xs"
                >
                  <BilingualText vi={isAllExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'} en={isAllExpanded ? 'Collapse all' : 'Expand all'} />
                </button>
              )}
            </div>

            <div className="space-y-4">
              {course.modules.map((mod, mIdx) => {
                const isExpanded = expandedModules.has(mod.id);
                const modLessons = mod.lessons || [];
                const modMinutes = modLessons.reduce((sum, l) => sum + (l.estimatedMinutes || 20), 0);
                const modCompleted = modLessons.filter((l) => computeLessonProgress(l, progressState).isCompleted).length;

                return (
                  <div
                    key={mod.id}
                    className={`rounded-2xl border overflow-hidden transition-all shadow-2xs ${
                      isExpanded ? 'border-[#FED7AA] bg-white' : 'border-[#E8E5DF] bg-[#FFFDF9] hover:border-[#FDBA74]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleModule(mod.id)}
                      aria-expanded={isExpanded}
                      className={`course-module-accordion-btn secondary group w-full flex items-center justify-between p-4 sm:p-5 text-left cursor-pointer transition-colors select-none !border-0 ${
                        isExpanded ? '!bg-[#FFF9F2] hover:!bg-[#FFF3E4]' : '!bg-[#FFFDF9] hover:!bg-[#FFF7E8]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 pr-2">
                        <span className="w-9 h-9 rounded-xl bg-[#FFF0DC] text-[#EA580C] font-black text-xs flex items-center justify-center shrink-0 border border-[#FED7AA]">
                          {mIdx + 1}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-extrabold text-[#EA580C] uppercase tracking-wider">
                              <BilingualText vi={`Học phần ${mIdx + 1}`} en={`Module ${mIdx + 1}`} />
                            </span>
                            {modLessons.length > 0 && modCompleted === modLessons.length && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                                <CheckCircle2 size={11} />
                                <BilingualText vi="Hoàn thành" en="Completed" />
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm sm:text-base font-extrabold text-[#253044] leading-snug m-0 mt-0.5">
                            <BilingualText vi={mod.titleVi || mod.title} en={mod.title} />
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-[#64748B] shrink-0">
                        <span className="hidden sm:inline font-semibold !text-[#475569]">
                          <BilingualText
                            vi={`${modLessons.length} bài`}
                            en={`${modLessons.length} ${modLessons.length === 1 ? 'lesson' : 'lessons'}`}
                          />
                        </span>
                        <span className="hidden md:inline !text-[#EA580C] font-bold">• {formatDuration(modMinutes)}</span>
                        <ChevronDown size={18} className={`!text-[#EA580C] transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="p-4 sm:p-5 space-y-2.5 border-t border-[#F3E8D8] bg-white">
                        {modLessons.map((lesson) => {
                          const lp = computeLessonProgress(lesson, progressState);
                          const quizAct = lesson.activities?.find((a) => a.activityType === 'QUIZ');
                          const quizRes = quizAct?.quizKey ? progressState.quizResults?.[quizAct.quizKey] : null;

                          return (
                            <Link
                              key={lesson.slug}
                              to={`/trial/${course.slug}/lessons/${lesson.slug}`}
                              className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-white hover:bg-[#FFF7E8] border border-[#EAE2D7] hover:border-[#FF7A00]/60 transition-all no-underline shadow-2xs"
                            >
                              <div className="flex items-start sm:items-center gap-3 min-w-0">
                                <span
                                  className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${
                                    lp.isCompleted
                                      ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                      : lp.completedCount > 0
                                      ? 'bg-[#FFF0DC] text-[#EA580C] border border-[#FED7AA]'
                                      : 'bg-stone-100 text-stone-700 group-hover:bg-[#FF7A00] group-hover:text-white transition-colors'
                                  }`}
                                >
                                  {lp.isCompleted ? <CheckCircle2 size={15} /> : lesson.lessonOrder}
                                </span>
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <strong className="text-sm font-extrabold text-[#253044] group-hover:text-[#EA580C] transition-colors">
                                      <BilingualText vi={lesson.titleVi || lesson.title} en={lesson.title} />
                                    </strong>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-bold">
                                      <MessageCircle size={10} />
                                      <BilingualText vi={`${lesson.activities?.length || 0} hoạt động`} en={`${lesson.activities?.length || 0} activities`} />
                                    </span>
                                    {quizRes && (
                                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${quizRes.passed ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                                        Quiz: {quizRes.bestScore ?? quizRes.scorePercent}%
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-[#64748B] line-clamp-1 m-0">
                                    <BilingualText vi={lesson.descriptionVi || lesson.description} en={lesson.description} />
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-11 sm:pl-0">
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B]">
                                  <Clock size={12} />
                                  {lesson.estimatedMinutes}m
                                </span>
                                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFF2D6] group-hover:bg-[#FF7A00] text-[#EA580C] group-hover:text-white font-bold text-xs transition-colors">
                                  <Play size={11} fill="currentColor" />
                                  <BilingualText
                                    vi={lp.isCompleted ? 'Ôn lại' : lp.completedCount > 0 ? 'Học tiếp' : 'Học thử'}
                                    en={lp.isCompleted ? 'Review' : lp.completedCount > 0 ? 'Continue' : 'Try lesson'}
                                  />
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Final Course Review Quiz Card */}
              {finalQuiz && (
                <div className="rounded-2xl border-2 border-dashed border-[#FED7AA] bg-gradient-to-r from-[#FFFDF9] to-[#FFF7E8] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#FF7A00] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Award size={20} />
                    </span>
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm sm:text-base font-black text-[#253044]">
                          <BilingualText vi={finalQuiz.titleVi || finalQuiz.title} en={finalQuiz.title} />
                        </strong>
                        {finalQuizResult && (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${finalQuizResult.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                            {finalQuizResult.bestScore ?? finalQuizResult.scorePercent}%
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#64748B] m-0">
                        <BilingualText
                          vi={`${finalQuiz.questionCount} câu hỏi tổng hợp toàn khóa · Điểm đạt ${finalQuiz.passingScore}%`}
                          en={`${finalQuiz.questionCount} comprehensive review questions · Pass at ${finalQuiz.passingScore}%`}
                        />
                      </p>
                    </div>
                  </div>
                  <Link
                    to={`/trial/${course.slug}/quizzes/${finalQuiz.quizKey}`}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#24382B] hover:bg-[#1a291f] text-white font-bold text-xs shrink-0 no-underline shadow-xs"
                  >
                    <BilingualText vi="Làm bài ôn tập cuối khóa" en="Take final review" />
                    <ArrowRight size={14} />
                  </Link>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT STICKY SIDEBAR */}
        <aside className="lg:sticky lg:top-24 space-y-5">
          <div className="bg-white rounded-3xl border border-[#E8E5DF] overflow-hidden shadow-sm">
            <div className="relative aspect-[16/10] bg-stone-900 overflow-hidden">
              <ContentImage src={coverSrc} alt={course.titleVi || course.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
              <span className="absolute bottom-3 left-3.5 px-2.5 py-1 rounded-lg bg-white/95 text-[#C2410C] font-extrabold text-[11px] shadow-xs">
                <BilingualText vi="Không cần đăng nhập" en="No login needed" />
              </span>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Progress Summary */}
              <div className="space-y-2 bg-[#FFF7E8]/80 p-3.5 rounded-2xl border border-[#EFE6D8]">
                <div className="flex items-center justify-between text-xs font-bold text-[#253044]">
                  <span><BilingualText vi="Tiến độ học thử" en="Trial progress" /></span>
                  <span className="text-[#EA580C] font-black">{courseProgress.progressPercentage}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-stone-200/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FDBA74] to-[#F97316] transition-all duration-500"
                    style={{ width: `${courseProgress.progressPercentage}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#64748B] m-0">
                  <BilingualText
                    vi={`${courseProgress.completedLessons}/${courseProgress.totalLessons} bài học · ${courseProgress.passedQuizzes}/${courseProgress.totalQuizzes} quiz đạt`}
                    en={`${courseProgress.completedLessons}/${courseProgress.totalLessons} lessons · ${courseProgress.passedQuizzes}/${courseProgress.totalQuizzes} quizzes passed`}
                  />
                </p>
              </div>

              {/* Primary CTA */}
              <Link
                to={resumeUrl}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-[#FF7A00] hover:bg-[#EA580C] text-white font-black text-sm shadow-md hover:shadow-lg transition-all no-underline"
              >
                <Play size={16} fill="white" />
                <BilingualText
                  vi={courseProgress.hasStarted ? 'Tiếp tục học thử' : 'Bắt đầu học thử ngay'}
                  en={courseProgress.hasStarted ? 'Continue trial course' : 'Start free trial now'}
                />
              </Link>

              {/* Quick Course Facts */}
              <ul className="space-y-2.5 text-xs text-[#475569] border-t border-[#F1E8DC] pt-4 list-none p-0 m-0">
                <li className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2"><BookOpen size={14} className="text-[#FF7A00]" /><BilingualText vi="Tổng bài học" en="Total lessons" /></span>
                  <strong className="text-[#253044]">{course.totalLessons}</strong>
                </li>
                <li className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2"><Layers size={14} className="text-emerald-600" /><BilingualText vi="Thẻ từ vựng Flashcard" en="Vocabulary flashcards" /></span>
                  <strong className="text-[#253044]">{course.vocabCount}</strong>
                </li>
                <li className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2"><HelpCircle size={14} className="text-[#C2410C]" /><BilingualText vi="Câu hỏi kiểm tra" en="Quiz questions" /></span>
                  <strong className="text-[#253044]">{course.questionCount}</strong>
                </li>
                <li className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2"><Clock size={14} className="text-[#64748B]" /><BilingualText vi="Thời lượng ước tính" en="Estimated time" /></span>
                  <strong className="text-[#253044]">{formatDuration(course.estimatedMinutes)}</strong>
                </li>
              </ul>

              {courseProgress.hasStarted && (
                <button
                  type="button"
                  onClick={() => setProgressState(resetTrialProgress(course))}
                  className="secondary w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl !bg-stone-50 hover:!bg-stone-100 !text-stone-600 !border !border-stone-200 font-bold text-xs cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <BilingualText vi="Đặt lại tiến độ khóa này" en="Reset this course progress" />
                </button>
              )}
            </div>
          </div>

          {/* Join CTA Card */}
          {!isAuthenticated && (
            <div className="rounded-3xl bg-[#24382B] text-white p-5 space-y-3 shadow-sm">
              <strong className="block text-sm font-black">
                <BilingualText vi="Muốn lưu tiến độ & học tiếp lên A2–C2?" en="Want to save progress & unlock A2–C2?" />
              </strong>
              <p className="text-xs text-emerald-100/85 leading-relaxed m-0">
                <BilingualText
                  vi="Đăng ký tài khoản miễn phí để nhận lộ trình cá nhân hóa, sổ tay từ vựng SRS và Gia sư AI 24/7."
                  en="Create a free account for a personalized roadmap, SRS vocabulary notebook, and 24/7 AI Tutor."
                />
              </p>
              <Link
                to={ROUTES.REGISTER}
                state={{ from: '/onboarding/reason', ...(trialAnswers ? { trialAnswers } : {}) }}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#FFF7E8] hover:bg-white text-[#24382B] font-extrabold text-xs no-underline transition-colors"
              >
                <BilingualText vi="Tạo tài khoản miễn phí" en="Create free account" />
                <ArrowRight size={13} />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default TrialCourseDetailPage;
