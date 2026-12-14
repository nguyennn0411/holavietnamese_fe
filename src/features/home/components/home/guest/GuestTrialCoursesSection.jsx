/**
 * Khu khóa học thử cho khách (hiện tiến độ đã học thử).
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { TRIAL_COURSE_SUMMARIES } from '@/features/learning/trial/data/trialCourseSummaries';
import { readTrialProgress } from '@/features/learning/trial/data/trialProgressStorage';
import { TrialCourseCard } from '@/features/learning/trial/components/TrialCourseCard';

// Tính tiến độ học thử của một khóa.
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

// Khu khóa học thử.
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
            <span className="guest-home__eyebrow">
              <BilingualText
                vi="Bắt đầu từ hôm nay"
                en="Start today"
              />
            </span>

            <h2 id="guest-trial-courses-title">
              <BilingualText
                vi="Chọn khóa học đầu tiên của bạn."
                en="Find your first course."
              />
            </h2>

            <p className="guest-home__section-lead">
              <BilingualText
                vi="Hai khóa học A1 miễn phí, với bài học, từ vựng và câu hỏi thực hành."
                en="Two free A1 courses with lessons, vocabulary and practice questions."
              />
            </p>
          </div>

          <Link
            to="/#learning-path"
            className="guest-home__button guest-home__button--outline self-start lg:self-end shrink-0 gap-2"
          >
            <BilingualText vi="Xem toàn bộ lộ trình" en="View learning path" />
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {/* 2 Easy A1 Trial Courses Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {TRIAL_COURSE_SUMMARIES.map((course, index) => (
            <TrialCourseCard
              key={course.slug}
              course={course}
              progress={computeSummaryProgress(course, progressState)}
              index={index}
              compact
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default GuestTrialCoursesSection;
