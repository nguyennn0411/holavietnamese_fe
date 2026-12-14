/**
 * Trang danh sách khóa học thử cho khách.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  Headphones,
  Layers,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/context/AuthContext';
import { Artwork } from '@/shared/components/common/Ui';
import { BilingualText, useTextLanguage } from '@/shared/components/common/BilingualText';
import { getTrialCourses } from '@/features/learning/trial/data/trialCourseRepository';
import {
  collectTrialSummaryForRegister,
  computeCourseProgress,
  readTrialProgress,
  resetTrialProgress,
} from '@/features/learning/trial/data/trialProgressStorage';
import { TrialCourseCard } from '@/features/learning/trial/components/TrialCourseCard';
import './trial-course.css';

const EXPERIENCE_PILLARS = [
  {
    icon: Layers,
    titleVi: 'Flashcard từ vựng & 6 thanh điệu',
    titleEn: 'Vocabulary flashcards & 6 tones',
    descVi: 'Lật thẻ từ vựng trọng tâm, nhận diện thanh điệu tự động và nghe phát âm tiếng Việt ngay trong bài.',
    descEn: 'Flip key vocabulary cards with automatic Vietnamese tone badges and native-paced pronunciation.',
  },
  {
    icon: BookOpen,
    titleVi: 'Ngữ cảnh văn hóa & Minh họa',
    titleEn: 'Cultural context & Infographics',
    descVi: 'Mỗi bài gắn với tình huống đời thực tại lớp học, gia đình, chợ Việt Nam kèm ảnh minh họa phóng to.',
    descEn: 'Every lesson pairs real Vietnamese classroom, family and market scenes with zoomable lesson visuals.',
  },
  {
    icon: Headphones,
    titleVi: 'Nghe mẫu & Thực hành vận dụng',
    titleEn: 'Audio samples & Guided practice',
    descVi: 'Nghe câu tiếng Việt mẫu, làm bài tập đối chiếu và luyện đóng vai giao tiếp tự nhiên.',
    descEn: 'Listen to model Vietnamese passages, check guided tasks, and rehearse polite real-life exchanges.',
  },
  {
    icon: Award,
    titleVi: 'Quiz cuối bài có giải thích chi tiết',
    titleEn: 'Lesson quizzes with explanations',
    descVi: 'Kiểm tra ngay 6 câu hỏi hiểu ngữ liệu sau mỗi bài học và ôn tập cuối khóa, chấm điểm tức thì.',
    descEn: 'Test your comprehension after every lesson plus a final review with instant bilingual explanations.',
  },
];

// Trang khóa học thử.
export function TrialCoursePage() {
  useTextLanguage();
  const { isAuthenticated } = useAuth();
  const courses = getTrialCourses();
  const [progressState, setProgressState] = useState(() => readTrialProgress());

  useEffect(() => {
    const sync = () => setProgressState(readTrialProgress());
    window.addEventListener('hola:trial-progress-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('hola:trial-progress-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const courseProgresses = courses.map((course) => ({
    course,
    progress: computeCourseProgress(course, progressState),
  }));

  const totalCompletedActivities = courseProgresses.reduce((sum, item) => sum + item.progress.completedActivities, 0);
  const totalActivities = courseProgresses.reduce((sum, item) => sum + item.progress.totalActivities, 0);
  const totalCompletedLessons = courseProgresses.reduce((sum, item) => sum + item.progress.completedLessons, 0);
  const totalLessons = courseProgresses.reduce((sum, item) => sum + item.progress.totalLessons, 0);
  const passedQuizzes = courseProgresses.reduce((sum, item) => sum + item.progress.passedQuizzes, 0);
  const hasAnyProgress = totalCompletedActivities > 0 || passedQuizzes > 0;
  const trialAnswers = collectTrialSummaryForRegister(progressState);

  function handleResetAll() {
    setProgressState(resetTrialProgress(null));
  }

  return (
    <div className="trial-hub-page w-full max-w-none space-y-8">
      {/* Hero Header */}
      <section className="relative overflow-hidden rounded-2xl bg-white border border-[#EAE0D2] p-6 sm:p-8 md:p-9 shadow-[0_2px_10px_rgba(31,42,46,0.035)]">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-[0.045] pointer-events-none overflow-hidden hidden md:block select-none">
          <Artwork kind="dong-son" className="w-full h-full object-contain object-right" />
        </div>

        <div className="relative z-10 max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/90 border border-[#FDBA74]/60 text-[#C2410C] text-xs font-extrabold tracking-wide shadow-2xs">
            <Sparkles size={13} className="text-[#EA580C]" />
            <BilingualText
              vi="Học thử miễn phí · Không cần tạo tài khoản"
              en="Free trial courses · No account required"
            />
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#253044] tracking-tight leading-tight m-0">
            <BilingualText
              vi="Trải nghiệm 2 khóa học A1 trọn vẹn trước khi tham gia"
              en="Experience 2 complete A1 courses before you join"
            />
          </h1>

          <p className="text-sm sm:text-base text-[#5D5B50] leading-relaxed max-w-2xl m-0">
            <BilingualText
              vi="Làm quen trực tiếp với giao diện bài học, thẻ từ vựng Flashcard, minh họa ngữ cảnh văn hóa và hệ thống bài kiểm tra của HolaVietnamese qua 2 khóa sơ cấp A1 dễ tiếp cận nhất."
              en="Try HolaVietnamese firsthand with our two easiest A1 courses: real interactive lessons, vocabulary flashcards with audio, cultural infographics, and graded quizzes."
            />
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <Link
              to={`/trial/${courses[0]?.slug}/lessons/${courses[0]?.lessons?.[0]?.slug}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white font-bold text-xs sm:text-sm shadow-sm transition-all no-underline"
            >
              <BilingualText vi="Bắt đầu từ Khóa 1 (Âm & Chữ A1)" en="Start Course 1 (A1 Sounds & Letters)" />
              <ArrowRight size={15} />
            </Link>
            <Link
              to={`/trial/${courses[1]?.slug}/lessons/${courses[1]?.lessons?.[0]?.slug}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#FFF7E8] text-[#253044] border border-[#DECBB6] font-bold text-xs sm:text-sm shadow-2xs transition-all no-underline"
            >
              <BilingualText vi="Thử ngay Khóa 2 (Chào hỏi A1.1)" en="Jump to Course 2 (A1.1 Greetings)" />
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* Active Guest Trial Progress Banner */}
      {hasAnyProgress && (
        <section
          className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-white to-[#FFF7E8] p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
          role="status"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
              <CheckCircle2 size={15} className="text-emerald-600" />
              <BilingualText vi="Tiến độ học thử của bạn trên trình duyệt này" en="Your trial progress on this browser" />
            </div>
            <p className="text-sm font-bold text-[#253044] m-0">
              <BilingualText
                vi={`Đã hoàn thành ${totalCompletedActivities}/${totalActivities} hoạt động · ${totalCompletedLessons}/${totalLessons} bài học · ${passedQuizzes} bài quiz đạt chuẩn.`}
                en={`Completed ${totalCompletedActivities}/${totalActivities} activities · ${totalCompletedLessons}/${totalLessons} lessons · ${passedQuizzes} passed quizzes.`}
              />
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isAuthenticated ? (
              <Link
                to={ROUTES.LEARNING_PATH}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF7A00] hover:bg-[#EA580C] text-white font-bold text-xs no-underline shadow-xs"
              >
                <BilingualText vi="Mở lộ trình học chính thức" en="Open my learning path" />
                <ArrowRight size={14} />
              </Link>
            ) : (
              <Link
                to={ROUTES.REGISTER}
                state={{ from: '/onboarding/reason', ...(trialAnswers ? { trialAnswers } : {}) }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF7A00] hover:bg-[#EA580C] text-white font-bold text-xs no-underline shadow-xs"
              >
                <BilingualText vi="Tạo tài khoản để lưu tiến độ" en="Create account to save progress" />
                <ArrowRight size={14} />
              </Link>
            )}
            <button
              type="button"
              onClick={handleResetAll}
              className="secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl !bg-white hover:!bg-stone-100 !text-stone-700 !border !border-stone-300 font-bold text-xs cursor-pointer"
            >
              <RotateCcw size={13} />
              <BilingualText vi="Đặt lại" en="Reset" />
            </button>
          </div>
        </section>
      )}

      {/* 2 Trial Courses Grid */}
      <section aria-labelledby="trial-courses-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 id="trial-courses-heading" className="text-xl sm:text-2xl font-black text-[#253044] m-0">
              <BilingualText vi="Chọn khóa học thử trình độ A1 (Dễ)" en="Choose a beginner A1 trial course" />
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-1 m-0">
              <BilingualText
                vi="Mọi bài học trong 2 khóa học thử đều được mở sẵn để bạn tự do trải nghiệm toàn bộ lộ trình mẫu."
                en="Every lesson inside both trial courses is unlocked so you can freely explore the full learning experience."
              />
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full bg-[#FFF7E8] border border-[#FED7AA] text-[#EA580C] text-xs font-extrabold">
            <BilingualText vi="2 khóa học · 12 bài học · 84 câu quiz" en="2 courses · 12 lessons · 84 quiz questions" />
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {courseProgresses.map(({ course, progress }, index) => (
            <TrialCourseCard key={course.slug} course={course} progress={progress} index={index} />
          ))}
        </div>
      </section>

      {/* What guests experience inside each trial lesson */}
      <section className="rounded-3xl bg-white border border-[#E5D9C8] p-6 sm:p-8 shadow-2xs space-y-5">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-black text-[#253044] m-0">
            <BilingualText vi="Cấu trúc 1 bài học trên HolaVietnamese có gì?" en="What is inside every HolaVietnamese lesson?" />
          </h2>
          <p className="text-xs sm:text-sm text-[#64748B] m-0">
            <BilingualText
              vi="Khóa học thử dùng đúng giao diện và giáo trình biên soạn chuẩn CEFR giống hệt khi bạn trở thành học viên chính thức."
              en="Trial courses use the exact same lesson workspace and CEFR-aligned curriculum you get after joining."
            />
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {EXPERIENCE_PILLARS.map(({ icon: Icon, titleVi, titleEn, descVi, descEn }) => (
            <div key={titleVi} className="rounded-2xl bg-[#FFFDF8] border border-[#EFE6D8] p-4 space-y-2">
              <span className="w-9 h-9 rounded-xl bg-[#FFF0DC] text-[#EA580C] border border-[#FED7AA] flex items-center justify-center">
                <Icon size={17} />
              </span>
              <h3 className="text-sm font-extrabold text-[#253044] m-0">
                <BilingualText vi={titleVi} en={titleEn} />
              </h3>
              <p className="text-xs text-[#64748B] leading-relaxed m-0">
                <BilingualText vi={descVi} en={descEn} />
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Full Platform Unlock Banner */}
      <section className="rounded-2xl bg-white border border-[#EAE0D2] text-[#1F2A2E] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_2px_10px_rgba(31,42,46,0.035)]">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#F97316]">
            <Compass size={14} />
            <BilingualText vi="Khi tham gia HolaVietnamese" en="When you join HolaVietnamese" />
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[#1F2A2E] m-0">
            <BilingualText
              vi="Mở khóa toàn bộ lộ trình A1 – C2, Gia sư AI & Sổ tay từ vựng cá nhân"
              en="Unlock the full A1–C2 curriculum, AI Tutor & personal vocabulary notebook"
            />
          </h2>
          <div className="flex flex-wrap gap-3 pt-1 text-xs text-[#5B5950] font-semibold">
            <span className="inline-flex items-center gap-1.5"><Bot size={14} className="text-[#F97316]" /><BilingualText vi="Đóng vai hội thoại AI 24/7" en="24/7 AI Roleplay Tutor" /></span>
            <span className="inline-flex items-center gap-1.5"><Layers size={14} className="text-[#F97316]" /><BilingualText vi="Lưu từ & ôn tập ngắt quãng SRS" en="Save words & SRS review" /></span>
            <span className="inline-flex items-center gap-1.5"><Award size={14} className="text-[#F97316]" /><BilingualText vi="Theo dõi chuỗi ngày học & XP" en="Daily streak & XP tracking" /></span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isAuthenticated ? (
            <Link
              to={ROUTES.COURSES}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white font-black text-sm no-underline"
            >
              <BilingualText vi="Khám phá tất cả khóa học" en="Browse all courses" />
              <ArrowRight size={15} />
            </Link>
          ) : (
            <>
              <Link
                to={ROUTES.REGISTER}
                state={{ from: '/onboarding/reason', ...(trialAnswers ? { trialAnswers } : {}) }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white font-black text-sm no-underline"
              >
                <BilingualText vi="Tạo tài khoản miễn phí" en="Create free account" />
                <ArrowRight size={15} />
              </Link>
              <Link
                to={ROUTES.LOGIN}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#FFF6EA] text-[#1F2A2E] border border-[#DECBB6] font-bold text-sm no-underline"
              >
                <BilingualText vi="Đăng nhập" en="Sign in" />
              </Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default TrialCoursePage;
