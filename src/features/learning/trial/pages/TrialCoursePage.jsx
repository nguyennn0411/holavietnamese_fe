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
    titleVi: 'Bài học ngắn & Minh họa',
    titleEn: 'Short lessons & Visuals',
    descVi: 'Mỗi bài khoảng 10 phút, tập trung vào một nội dung và có hình tóm tắt dễ nhớ.',
    descEn: 'Each lesson takes about 10 minutes, covers one topic and has a simple summary picture.',
  },
  {
    icon: Headphones,
    titleVi: 'Nghe mẫu & Hội thoại ngắn',
    titleEn: 'Audio samples & Short dialogues',
    descVi: 'Nghe từ và câu mẫu, rồi đọc theo từng câu trong hội thoại hằng ngày.',
    descEn: 'Listen to sample words and sentences, then repeat everyday dialogues line by line.',
  },
  {
    icon: Award,
    titleVi: 'Quiz cuối bài có giải thích chi tiết',
    titleEn: 'Lesson quizzes with explanations',
    descVi: 'Trả lời 4 câu hỏi dễ sau mỗi bài học, chấm điểm tức thì.',
    descEn: 'Answer 4 easy questions after each lesson and get instant bilingual explanations.',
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
  const totalQuestions = courses.reduce((sum, course) => sum + course.questionCount, 0);
  const passedQuizzes = courseProgresses.reduce((sum, item) => sum + item.progress.passedQuizzes, 0);
  const hasAnyProgress = totalCompletedActivities > 0 || passedQuizzes > 0;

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
              vi="Học thử 2 khóa ngắn cho người mới bắt đầu"
              en="Try 2 short courses for complete beginners"
            />
          </h1>

          <p className="text-sm sm:text-base text-[#5D5B50] leading-relaxed max-w-2xl m-0">
            <BilingualText
              vi="Chưa biết tiếng Việt cũng học được. Mỗi bài khoảng 10 phút, gồm nội dung ngắn, thẻ từ vựng và quiz 4 câu."
              en="No Vietnamese needed. Each lesson takes about 10 minutes: a short introduction, vocabulary flashcards and a 4-question quiz."
            />
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <Link
              to={`/trial/${courses[0]?.slug}/lessons/${courses[0]?.lessons?.[0]?.slug}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white font-bold text-xs sm:text-sm shadow-sm transition-all no-underline"
            >
              <BilingualText vi="Bắt đầu từ Khóa 1 (Chữ & thanh điệu)" en="Start Course 1 (Letters & tones)" />
              <ArrowRight size={15} />
            </Link>
            <Link
              to={`/trial/${courses[1]?.slug}/lessons/${courses[1]?.lessons?.[0]?.slug}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#FFF7E8] text-[#253044] border border-[#DECBB6] font-bold text-xs sm:text-sm shadow-2xs transition-all no-underline"
            >
              <BilingualText vi="Thử ngay Khóa 2 (Chào hỏi)" en="Jump to Course 2 (Greetings)" />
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
                state={{ from: '/onboarding/reason' }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF7A00] hover:bg-[#EA580C] text-white font-bold text-xs no-underline shadow-xs"
              >
                <BilingualText vi="Tạo tài khoản" en="Create account" />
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
            <BilingualText
              vi={`${courses.length} khóa học · ${totalLessons} bài học · ${totalQuestions} câu quiz`}
              en={`${courses.length} courses · ${totalLessons} lessons · ${totalQuestions} quiz questions`}
            />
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
            <BilingualText vi="Một bài học thử có gì?" en="What is inside a trial lesson?" />
          </h2>
          <p className="text-xs sm:text-sm text-[#64748B] m-0">
            <BilingualText
              vi="Hai khóa học mẫu ngắn, dễ và độc lập với các khóa học chính."
              en="The two trial courses are short, easy and separate from the main courses."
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
                state={{ from: '/onboarding/reason' }}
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
