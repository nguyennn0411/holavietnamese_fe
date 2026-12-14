/**
 * Thẻ khóa học thử (cho khách).
 */
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  Layers,
  Play,
  Sparkles,
} from 'lucide-react';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';

export function TrialCourseCard({ course, progress = null, index = 0, compact = false }) {
  const hasStarted = Boolean(progress?.hasStarted);
  const isCompleted = Boolean(progress?.isCompleted);
  const progressPercent = progress?.progressPercentage ?? 0;
  const resumeLessonSlug = progress?.resumeLessonSlug || course.firstLessonSlug || course.lessons?.[0]?.slug;
  const startLessonUrl = resumeLessonSlug
    ? `/trial/${course.slug}/lessons/${resumeLessonSlug}`
    : `/trial/${course.slug}`;
  const detailUrl = `/trial/${course.slug}`;
  const previewLessons = course.previewLessons || (course.lessons || []).slice(0, 3);
  const remainingCount = Math.max(0, (course.totalLessons || 0) - previewLessons.length);
  const coverSrc = `${import.meta.env.BASE_URL}${(course.coverImage || '/design/hero/vietnam-pho-banner.jpg').replace(/^\//, '')}`;

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="trial-course-card-item group relative flex flex-col bg-white border border-[#E5D9C8] rounded-3xl overflow-hidden shadow-[0_12px_32px_rgba(73,35,19,0.06)] hover:shadow-[0_18px_40px_rgba(73,35,19,0.11)] hover:border-[#FDBA74] transition-all duration-200"
    >
      {/* Thumbnail Banner */}
      <div className="relative overflow-hidden aspect-[16/9] bg-stone-900 shrink-0">
        <ContentImage
          src={coverSrc}
          alt={course.titleVi || course.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/25 pointer-events-none" />

        {/* Top Badges */}
        <div className="absolute top-3.5 left-3.5 right-3.5 z-10 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="px-2.5 py-1 text-[11px] font-black rounded-lg bg-emerald-600/95 text-white border border-emerald-400/40 shadow-xs uppercase tracking-wider">
              {course.level}
            </span>
            <span className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-white/95 text-[#C2410C] border border-orange-200/70 shadow-xs backdrop-blur-sm">
              <BilingualText vi={course.difficultyVi || 'Dễ · Nhập môn'} en={course.difficultyEn || 'Easy · Beginner'} />
            </span>
          </div>

          {isCompleted ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50/95 text-emerald-800 border border-emerald-200 shadow-xs backdrop-blur-sm">
              <CheckCircle2 size={13} className="text-emerald-600" />
              <BilingualText vi="Đã hoàn thành" en="Completed" />
            </span>
          ) : hasStarted ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-white/95 text-[#EA580C] border border-[#FED7AA] shadow-xs backdrop-blur-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EA580C] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#EA580C]" />
              </span>
              <BilingualText vi={`Đang học · ${progressPercent}%`} en={`In progress · ${progressPercent}%`} />
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#FFF7E8]/95 text-[#C2410C] border border-[#FED7AA] shadow-xs backdrop-blur-sm">
              <Sparkles size={12} />
              <BilingualText vi="Miễn phí học thử" en="Free trial" />
            </span>
          )}
        </div>

        {/* Bottom Overlay Course Code + Quick Stats */}
        <div className="absolute bottom-3 left-3.5 right-3.5 z-10 flex items-end justify-between gap-2 text-white">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
            <BilingualText
              vi={course.badgeVi || `Khóa học thử #${index + 1}`}
              en={course.badgeEn || `Trial Course #${index + 1}`}
            />
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-black/45 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-white/15">
            <Clock size={12} className="text-amber-300" />
            <BilingualText vi={`${course.estimatedMinutes} phút`} en={`${course.estimatedMinutes} min`} />
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between gap-5">
        <div className="space-y-4">
          {/* Title & Description */}
          <div className="space-y-1.5">
            <h3 className="text-lg sm:text-xl font-black text-[#253044] group-hover:text-[#C2410C] transition-colors leading-snug m-0">
              <Link to={detailUrl} className="no-underline text-inherit hover:underline">
                <BilingualText vi={course.titleVi || course.title} en={course.title} />
              </Link>
            </h3>
            <p className="text-xs sm:text-sm text-[#5D5B50] leading-relaxed m-0">
              <BilingualText vi={course.highlightVi || course.descriptionVi} en={course.highlightEn || course.description} />
            </p>
          </div>

          {/* Metrics Pills */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#FFFDF8] border border-[#EFE6D8] px-2.5 py-2 text-center">
              <span className="flex items-center justify-center gap-1 text-xs font-black text-[#253044]">
                <BookOpen size={13} className="text-[#EA580C]" />
                {course.totalLessons}
              </span>
              <span className="block text-[10px] font-semibold text-[#64748B]">
                <BilingualText vi="Bài học" en="Lessons" />
              </span>
            </div>
            <div className="rounded-xl bg-[#FFFDF8] border border-[#EFE6D8] px-2.5 py-2 text-center">
              <span className="flex items-center justify-center gap-1 text-xs font-black text-[#253044]">
                <Layers size={13} className="text-emerald-700" />
                {course.vocabCount}
              </span>
              <span className="block text-[10px] font-semibold text-[#64748B]">
                <BilingualText vi="Flashcard" en="Flashcards" />
              </span>
            </div>
            <div className="rounded-xl bg-[#FFFDF8] border border-[#EFE6D8] px-2.5 py-2 text-center">
              <span className="flex items-center justify-center gap-1 text-xs font-black text-[#253044]">
                <HelpCircle size={13} className="text-[#C2410C]" />
                {course.questionCount}
              </span>
              <span className="block text-[10px] font-semibold text-[#64748B]">
                <BilingualText vi="Câu quiz" en="Quiz Qs" />
              </span>
            </div>
          </div>

          {/* The trial hub keeps the lesson preview; the landing page uses the compact demo-style card. */}
          {!compact && <div className="space-y-2 rounded-2xl bg-[#FFFDF8] border border-[#EFE6D8] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-[#C2410C]">
              <span><BilingualText vi="Nội dung sẽ học thử" en="Sample lessons inside" /></span>
              <span className="text-[#64748B] font-bold normal-case">
                <BilingualText vi={`${course.moduleCount} học phần`} en={`${course.moduleCount} modules`} />
              </span>
            </div>
            <ul className="space-y-1.5 list-none p-0 m-0">
              {previewLessons.map((lesson) => (
                <li key={lesson.slug}>
                  <Link
                    to={`/trial/${course.slug}/lessons/${lesson.slug}`}
                    className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#253044] bg-white hover:bg-[#FFF5E8] border border-[#EFE6D8]/80 hover:border-[#FDBA74] transition-colors no-underline"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-[#FFF0DC] text-[#EA580C] font-black text-[10px] flex items-center justify-center shrink-0">
                        {lesson.lessonOrder}
                      </span>
                      <span className="truncate">
                        <BilingualText vi={lesson.titleVi || lesson.title} en={lesson.title} />
                      </span>
                    </span>
                    <span className="text-[11px] text-[#64748B] shrink-0">{lesson.estimatedMinutes}m</span>
                  </Link>
                </li>
              ))}
            </ul>
            {remainingCount > 0 && (
              <Link
                to={detailUrl}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C2410C] hover:underline pt-0.5 pl-1 no-underline"
              >
                <BilingualText
                  vi={`+ ${remainingCount} bài học khác & bài ôn tập cuối khóa →`}
                  en={`+ ${remainingCount} more lessons & final review quiz →`}
                />
              </Link>
            )}
          </div>}

          {/* Progress Bar if Started */}
          {hasStarted && (
            <div className="space-y-1.5 bg-[#FFF8EE] p-3 rounded-xl border border-[#FED7AA]/60">
              <div className="flex items-center justify-between text-xs font-bold text-[#253044]">
                <span>
                  <BilingualText
                    vi={`Đã học ${progress.completedLessons}/${progress.totalLessons} bài`}
                    en={`Completed ${progress.completedLessons}/${progress.totalLessons} lessons`}
                  />
                </span>
                <span className="text-[#EA580C]">{progressPercent}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#E8DDD0] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isCompleted ? 'bg-emerald-600' : 'bg-gradient-to-r from-[#FDBA74] to-[#F97316]'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA Buttons */}
        <div className="pt-3 border-t border-[#F1E8DC] flex flex-wrap items-center gap-2.5">
          <Link
            to={startLessonUrl}
            className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white font-bold text-xs sm:text-sm shadow-xs hover:shadow transition-all no-underline"
          >
            <Play size={14} fill="currentColor" aria-hidden="true" />
            <BilingualText
              vi={hasStarted ? 'Tiếp tục học thử' : 'Vào học thử ngay'}
              en={hasStarted ? 'Continue trial' : 'Start free trial'}
            />
          </Link>

          <Link
            to={detailUrl}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFFDF8] hover:bg-[#FFF5E8] text-[#253044] border border-[#DECBB6] font-bold text-xs sm:text-sm transition-all no-underline"
          >
            <BilingualText vi="Xem giáo trình" en="Curriculum" />
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

export default TrialCourseCard;
