import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, Headphones, Layers, Sparkles } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { TRIAL_COURSE_SUMMARIES } from '@/features/learning/trial/data/trialCourseSummaries';
import { readTrialProgress } from '@/features/learning/trial/data/trialProgressStorage';
import { TrialCourseCard } from '@/features/learning/trial/components/TrialCourseCard';

function computeSummaryProgress(course, progressState) {
  const prefix = `${course.code}-`;
  const completedActivities = Object.keys(progressState?.completedActivities || {}).filter((id) =>
    id.startsWith(prefix),
  ).length;
  const completedQuizzes = Object.keys(progressState?.quizResults || {}).filter((key) =>
    key.startsWith(prefix),
  ).length;
  const totalActivities = course.totalActivities || 1;
  const doneCount = Math.min(totalActivities, completedActivities);
  const progressPercentage = Math.round((doneCount / totalActivities) * 100);
  const lastVisitedSlug = progressState?.lastVisited?.[course.slug] || null;
  const approxCompletedLessons = Math.min(
    course.totalLessons,
    Math.floor((doneCount / totalActivities) * course.totalLessons),
  );

  return {
    completedLessons: approxCompletedLessons,
    totalLessons: course.totalLessons,
    completedActivities: doneCount,
    totalActivities,
    progressPercentage,
    resumeLessonSlug: lastVisitedSlug || course.firstLessonSlug,
    hasStarted: doneCount > 0 || completedQuizzes > 0 || Boolean(lastVisitedSlug),
    isCompleted: doneCount >= totalActivities && totalActivities > 0,
  };
}

const PREVIEW_FEATURES = [
  { icon: Layers, vi: 'Flashcard kèm 6 thanh điệu', en: 'Flashcards + 6 tones' },
  { icon: BookOpen, vi: 'Bài đọc văn hóa & minh họa', en: 'Culture lessons + visuals' },
  { icon: Headphones, vi: 'Nghe phát âm tiếng Việt', en: 'Vietnamese audio TTS' },
  { icon: Award, vi: 'Quiz chấm điểm tức thì', en: 'Instant graded quizzes' },
];

export function GuestTrialCoursesSection() {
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

  return (
    <section
      id="trial-courses"
      tabIndex={-1}
      className="guest-home__section guest-home__trial-courses"
      aria-labelledby="guest-trial-courses-title"
    >
      <div className="guest-home__container space-y-6">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFF2D6] text-[#9B3127] border border-[#FED7AA] text-xs font-extrabold tracking-wide">
              <Sparkles size={13} className="text-[#EA580C]" aria-hidden="true" />
              <BilingualText
                vi="Học thử miễn phí · Không cần tạo tài khoản"
                en="Free trial courses · No account needed"
              />
            </span>

            <h2 id="guest-trial-courses-title">
              <BilingualText
                vi="Học thử 2 khóa A1 trọn vẹn để làm quen với web"
                en="Try 2 complete A1 courses before you join"
              />
            </h2>

            <p className="guest-home__section-lead">
              <BilingualText
                vi="Trải nghiệm đúng lộ trình, giáo trình, thẻ từ vựng và bài kiểm tra thực tế của HolaVietnamese ngay trên trang chủ — giúp bạn biết rõ mình sẽ học được gì khi tham gia."
                en="Experience the real HolaVietnamese curriculum, vocabulary flashcards, cultural visuals and graded quizzes right away so you know exactly what you will learn."
              />
            </p>
          </div>

          <Link
            to={ROUTES.TRIAL}
            className="guest-home__button guest-home__button--outline self-start lg:self-end shrink-0 gap-2"
          >
            <BilingualText vi="Mở trung tâm học thử" en="Open trial hub" />
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {/* 4 Highlight Pills showing what's inside each real lesson */}
        <ul className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 list-none p-0 m-0">
          {PREVIEW_FEATURES.map(({ icon: Icon, vi, en }) => (
            <li
              key={vi}
              className="flex items-center gap-2.5 rounded-2xl bg-white border border-[#E5D9C8] px-3.5 py-2.5 text-xs font-bold text-[#25352E] shadow-[0_2px_8px_rgba(73,35,19,0.03)]"
            >
              <span className="w-7 h-7 rounded-lg bg-[#FFF2D6] text-[#9B3127] flex items-center justify-center shrink-0">
                <Icon size={14} aria-hidden="true" />
              </span>
              <BilingualText vi={vi} en={en} />
            </li>
          ))}
        </ul>

        {/* 2 Easy A1 Trial Courses Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {TRIAL_COURSE_SUMMARIES.map((course, index) => (
            <TrialCourseCard
              key={course.slug}
              course={course}
              progress={computeSummaryProgress(course, progressState)}
              index={index}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default GuestTrialCoursesSection;
