/**
 * Thẻ khóa học trong danh sách: ảnh, cấp độ, tiến độ, nhãn gợi ý.
 */
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { CourseThumbnail } from '@/features/learning/course/components/CourseInfo';
import { useTextLanguage } from '@/shared/components/common/BilingualText';
import './course-card.css';

// Màu sắc nhận diện theo khung trình độ CEFR với độ tương phản hài hòa
const LEVEL_BADGES = {
  A1: 'bg-emerald-600/90 text-white border-emerald-400/40',
  A2: 'bg-teal-600/90 text-white border-teal-400/40',
  B1: 'bg-amber-600/90 text-white border-amber-400/40',
  B2: 'bg-purple-600/90 text-white border-purple-400/40',
  C1: 'bg-[#F97316]/90 text-white border-orange-300/40',
  C2: 'bg-rose-600/90 text-white border-rose-400/40',
};

function formatLocalizedDuration(course, language) {
  const numericMinutes = course?.estimatedMinutes ?? course?.estimatedDuration;
  if (numericMinutes != null && Number.isFinite(Number(numericMinutes))) {
    const mins = Math.max(0, Math.round(Number(numericMinutes)));
    return language === 'vi' ? `${mins} phút` : `${mins} mins`;
  }

  const rawLabel = typeof course?.durationLabel === 'string' ? course.durationLabel.trim() : '';
  if (rawLabel) {
    const minuteMatch = rawLabel.match(/^(\d+)\s*(min|mins|minute|minutes|phút|m)$/i);
    if (minuteMatch) {
      const mins = Number(minuteMatch[1]);
      return language === 'vi' ? `${mins} phút` : `${mins} mins`;
    }
    const hourMinuteMatch = rawLabel.match(/^(\d+)\s*(h|hr|hrs|hour|hours|giờ)(?:\s*(\d+)\s*(m|min|mins|phút))?$/i);
    if (hourMinuteMatch) {
      const hours = Number(hourMinuteMatch[1]);
      const mins = hourMinuteMatch[3] ? Number(hourMinuteMatch[3]) : 0;
      if (language === 'vi') {
        return mins > 0 ? `${hours} giờ ${mins} phút` : `${hours} giờ`;
      }
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
    return rawLabel;
  }

  return language === 'vi' ? '0 phút' : '0 mins';
}

export function CourseCard({
  course,
  enrollment,
  recommendationRank,
  onPreviewRoadmap,
  isPreviewingRoadmap = false,
  isLoadingRoadmap = false,
}) {
  const language = useTextLanguage();
  const isVi = language === 'vi';

  const isEnrolled = Boolean(enrollment?.isEnrolled);
  const isCompleted = enrollment?.status === 'COMPLETED';
  const isInProgress =
    isEnrolled &&
    !isCompleted &&
    (enrollment?.completedLessons > 0 ||
      enrollment?.progressPercentage > 0 ||
      enrollment?.status === 'IN_PROGRESS');
  const isEnrolledNotStarted = isEnrolled && !isCompleted && !isInProgress;
  const isRestricted = course?.status === 'ARCHIVED' || course?.isRestricted;

  const localizedTitle = isVi
    ? (course?.titleVi || course?.title || course?.titleEn || '')
    : (course?.titleEn || course?.title || course?.titleVi || '');

  const localizedDescription = isVi
    ? (course?.descriptionVi || course?.description || course?.descriptionEn || '')
    : (course?.descriptionEn || course?.description || course?.descriptionVi || '');

  const lessonCount = Number(course?.totalLessons ?? course?.lessonCount ?? 0);
  const lessonsLabel = isVi ? `${lessonCount} bài học` : `${lessonCount} lessons`;
  const pillLessonsLabel = isVi ? `${lessonCount} bài` : `${lessonCount} lessons`;
  const durationText = formatLocalizedDuration(course, language);

  // Trạng thái hiển thị huy hiệu góc phải trên ảnh thumbnail
  let statusBadge;
  if (isRestricted) {
    statusBadge = (
      <span className="learner-course-card__status-badge bg-white/95 text-[#64748B] border border-[#E2E8F0]">
        <Lock size={12} />
        <span>{isVi ? 'Tạm khóa' : 'Temporarily locked'}</span>
      </span>
    );
  } else if (isCompleted) {
    statusBadge = (
      <span className="learner-course-card__status-badge bg-white/95 text-emerald-700 border border-emerald-200">
        <CheckCircle2 size={13} className="text-emerald-600" />
        <span>{isVi ? 'Đã hoàn thành' : 'Completed'}</span>
      </span>
    );
  } else if (isInProgress) {
    statusBadge = (
      <span className="learner-course-card__status-badge bg-white/95 text-[#EA580C] border border-[#FED7AA]">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EA580C] opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#EA580C]" />
        </span>
        <span>{isVi ? 'Đang học' : 'In progress'}</span>
      </span>
    );
  } else if (isEnrolledNotStarted) {
    statusBadge = (
      <span className="learner-course-card__status-badge bg-white/95 text-[#2563EB] border border-[#BFDBFE]">
        <span>{isVi ? 'Đã đăng ký' : 'Enrolled'}</span>
      </span>
    );
  } else {
    statusBadge = (
      <span className="learner-course-card__status-badge bg-white/90 text-[#64748B] border border-[#E2E8F0]">
        <span>{isVi ? 'Chưa đăng ký' : 'Not enrolled'}</span>
      </span>
    );
  }

  const rawProgressPercent =
    enrollment?.progressPercentage ??
    (enrollment?.totalLessons && enrollment?.completedLessons
      ? Math.round((enrollment.completedLessons / enrollment.totalLessons) * 100)
      : 0);
  const progressPercent = Math.min(100, Math.max(0, Number(rawProgressPercent) || 0));

  const levelClass = LEVEL_BADGES[course?.level] || 'bg-[#FFF0DC] text-[#EA580C] border border-[#FED7AA]';
  const ctaLabel = isEnrolled
    ? (isCompleted ? (isVi ? 'Xem lại khóa học' : 'Review course') : (isVi ? 'Tiếp tục học' : 'Continue learning'))
    : (isVi ? 'Xem chi tiết' : 'View details');

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="learner-course-card group"
    >
      {/* 1. Thumbnail area with overlay badges */}
      <div className="learner-course-card__thumbnail">
        <CourseThumbnail course={course} />

        {/* Level badge floating */}
        <div className="learner-course-card__level-slot">
          <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md shadow-xs tracking-wider uppercase border backdrop-blur-sm ${levelClass}`}>
            {course?.level}
          </span>
        </div>

        {/* Enrollment status pill */}
        <div className="learner-course-card__status-slot">{statusBadge}</div>
      </div>

      {/* 2. Card body */}
      <div className="learner-course-card__body">
        {recommendationRank ? (
          <div className="learner-course-card__recommendation">
            {isVi
              ? `Đề xuất #${recommendationRank} · Phù hợp với mục tiêu`
              : `Pick #${recommendationRank} · Matches your goal`}
          </div>
        ) : null}

        {/* 3. Metadata row */}
        <div className="learner-course-card__metadata">
          <span>{lessonsLabel}</span>
          <span className="learner-course-card__metadata-dot" aria-hidden="true">•</span>
          <span>{durationText}</span>
        </div>

        {/* 4. Localized Course Title (2-line fixed slot) */}
        <h3 className="learner-course-card__title">
          <Link
            to={`/courses/${course.id}`}
            className="learner-course-card__title-link"
            title={localizedTitle}
            aria-label={localizedTitle}
          >
            {localizedTitle}
          </Link>
        </h3>

        {/* 5. Localized Course Description (3-line fixed slot) */}
        <p className="learner-course-card__description" title={localizedDescription || undefined}>
          {localizedDescription}
        </p>

        {/* 6. Learning progress section when enrolled */}
        {isEnrolled && (
          <div
            className={`learner-course-card__progress ${
              isCompleted ? 'learner-course-card__progress--completed' : ''
            }`}
          >
            <div className="learner-course-card__progress-header">
              <span className="learner-course-card__progress-label">
                {isVi ? 'Tiến độ học' : 'Learning progress'}
              </span>
              <span className="learner-course-card__progress-value">
                {progressPercent}%
              </span>
            </div>
            <div className="learner-course-card__progress-track">
              <div
                className={`learner-course-card__progress-fill ${
                  isCompleted ? 'learner-course-card__progress-fill--completed' : ''
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* 7. Divider and action footer */}
        <div className="learner-course-card__footer">
          <Link
            to={`/courses/${course.id}`}
            className={`learner-course-card__cta ${
              isEnrolled ? 'learner-course-card__cta--primary' : 'learner-course-card__cta--secondary'
            }`}
          >
            <span>{ctaLabel}</span>
            <ArrowRight size={13} className="learner-course-card__cta-icon" aria-hidden="true" />
          </Link>

          {onPreviewRoadmap ? (
            <button
              type="button"
              className={`active-course-focus-btn learner-course-card__roadmap-btn ${isPreviewingRoadmap ? 'is-active' : ''}`}
              disabled={isLoadingRoadmap || isPreviewingRoadmap}
              aria-pressed={isPreviewingRoadmap}
              onClick={() => onPreviewRoadmap(course)}
            >
              {isLoadingRoadmap
                ? (isVi ? 'Đang tải...' : 'Loading...')
                : isPreviewingRoadmap
                  ? (isVi ? 'Đang xem roadmap' : 'Viewing roadmap')
                  : (isVi ? 'Xem roadmap' : 'View roadmap')}
            </button>
          ) : (
            <span className="learner-course-card__pill">
              {course?.level} • {pillLessonsLabel}
            </span>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export default CourseCard;
