/**
 * Thẻ lên cấp: sau khi qua bài kiểm tra, chọn khóa học cho cấp độ tiếp theo.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  FileCheck2,
  Lock,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { BuffaloMascot } from '@/shared/components/mascot/BuffaloMascot';
import { courseIdOf, inCourseOrder, withSequentialPathLocks } from '../utils/courseOrder';
import { isSameCourseId } from '../utils/roadmapPreview';
import { notifyRequiredCourse } from '../utils/requiredCourseNotice';
import { CourseTypeBadge, isRequiredCourse } from '@/shared/components/common/CourseTypeBadge';

// Tiêu đề / mô tả / nhãn cấp độ theo ngôn ngữ.
const titleOf = (item, language = 'vi') => (language === 'vi'
  ? (item?.titleVi || item?.title || item?.titleEn || '')
  : (item?.titleEn || item?.title || item?.titleVi || ''));

const descriptionOf = (item, language = 'vi') => (language === 'vi'
  ? (item?.descriptionVi || item?.description || item?.descriptionEn || '')
  : (item?.descriptionEn || item?.description || item?.descriptionVi || ''));

const levelBadgeOf = course => (course?.levelMin && course?.levelMax && course.levelMin !== course.levelMax
  ? `${course.levelMin}–${course.levelMax}`
  : (course?.level || ''));

// Thẻ lên cấp.
export function NextLevelProgressionCard({
  progression,
  activePath = [],
  roadmapCourseId,
  roadmapLoading = false,
  selectingCourseId = null,
  language = 'vi',
  saving = false,
  onSelectCourse,
  onCustomizePath,
  onAdvance,
  onJumpToAssessment,
  section = 'all',
}) {
  const orderedActivePath = useMemo(() => withSequentialPathLocks(activePath), [activePath]);
  const nextCourses = useMemo(
    () => inCourseOrder(progression?.nextCourses || []),
    [progression?.nextCourses]
  );
  const nearestNextCourses = useMemo(
    () => inCourseOrder(progression?.nearestNextCourses || []),
    [progression?.nearestNextCourses]
  );
  const remainingCourses = progression?.remainingCourses || [];
  const currentLevel = progression?.currentLevel || '';
  const nextLevel = progression?.nextLevel || null;
  const state = progression?.state || 'NOT_STARTED';
  const canAdvance = Boolean(progression?.canAdvance);

  const [selectedNextIds, setSelectedNextIds] = useState([]);

  const nextCourseKey = useMemo(
    () => nextCourses.map(item => item.id).join(','),
    [nextCourses]
  );

  useEffect(() => {
    setSelectedNextIds(nextCourses.map(item => item.id));
  }, [nextCourseKey, progression?.revision]);

  if (!progression || !currentLevel) return null;

  const selectedNextCourses = nextCourses.filter(course => isRequiredCourse(course) || selectedNextIds.includes(course.id));

  const toggleNextCourse = courseId => {
    // A required course of the next level always stays in the path.
    const requiredCourse = nextCourses.find(course => course.id === courseId && isRequiredCourse(course));
    if (requiredCourse) {
      notifyRequiredCourse(requiredCourse);
      return;
    }
    setSelectedNextIds(prev => (
      prev.includes(courseId)
        ? prev.filter(id => id !== courseId)
        : [...prev, courseId]
    ));
  };

  const handleAdvance = () => {
    if (!canAdvance || !selectedNextCourses.length || !onAdvance) return;
    onAdvance(progression.revision, selectedNextCourses);
  };

  const showChecklist = (section === 'all' || section === 'checklist') && orderedActivePath.length > 0;
  const hasNextLevelBlock = Boolean(
    (state === 'READY_TO_ADVANCE' && nextLevel)
    || (state === 'READY_FOR_ASSESSMENT' && nextLevel)
    || (state === 'IN_PROGRESS' && nextLevel)
    || (state === 'NEXT_LEVEL_UNAVAILABLE' && nextLevel)
    || state === 'MAX_LEVEL_COMPLETED'
  );
  const showNextLevel = (section === 'all' || section === 'next-level') && hasNextLevelBlock;

  if (!showChecklist && !showNextLevel) return null;

  return (
    <section
      className={`learning-path-progression ${section === 'checklist' ? 'learning-path-progression--checklist' : ''} ${section === 'next-level' ? 'learning-path-progression--next-level' : ''}`}
      aria-labelledby={showChecklist ? 'learning-path-active-checklist-heading' : undefined}
    >
      {/* Active Path Course & Quiz Checklist */}
      {showChecklist && (
        <div className="learning-path-active-checklist" id="learning-path-active-checklist">
          <div className="learning-path-subhead">
            <h3 id="learning-path-active-checklist-heading">
              <BookOpen size={15} />
              <BilingualText
                vi={`Tiến độ các khóa học trong lộ trình ${currentLevel} (${orderedActivePath.filter(c => c.courseCompleted).length}/${orderedActivePath.length} khóa)`}
                en={`${currentLevel} active path checklist (${orderedActivePath.filter(c => c.courseCompleted).length}/${orderedActivePath.length} courses)`}
              />
            </h3>
            {onCustomizePath && (
              <button
                type="button"
                className="secondary learning-path-customize-btn"
                disabled={saving}
                onClick={onCustomizePath}
              >
                <SlidersHorizontal size={13} />
                <BilingualText vi="Tùy chọn khóa học lộ trình" en="Customize path courses" />
              </button>
            )}
          </div>
          <ol className="learning-path-active-course-grid">
            {orderedActivePath.map((course, index) => {
              const cId = courseIdOf(course);
              const completed = Boolean(course.courseCompleted);
              const locked = Boolean(course.pathLocked);
              const isSelectedForRoadmap = isSameCourseId(roadmapCourseId, cId);
              const isLoadingThisRoadmap = roadmapLoading && isSameCourseId(selectingCourseId, cId);
              const hasQuiz = course.finalQuizId != null;
              const quizPassed = Boolean(course.finalQuizPassed);
              const lessonsDone = Boolean(course.allLessonsCompleted);
              const progressPct = Math.min(100, Math.max(0, Math.round(Number(course.progressPercentage) || 0)));
              const unlockTitle = language === 'vi'
                ? (course.unlockAfterTitleVi || course.unlockAfterTitle)
                : (course.unlockAfterTitle || course.unlockAfterTitleVi);

              return (
                <li
                  key={course.id}
                  className={`learning-path-active-course-item ${completed ? 'is-completed' : ''} ${locked ? 'is-locked' : ''} ${isSelectedForRoadmap ? 'is-focused' : ''}`}
                >
                  <span className="active-course-order" aria-hidden="true">
                    {completed ? <Check size={15} /> : locked ? <Lock size={14} /> : index + 1}
                  </span>

                  <div className="active-course-main">
                    <div className="active-course-title-wrap">
                      <div className="active-course-badges">
                        <span className="active-course-level">{levelBadgeOf(course)}</span>
                        <CourseTypeBadge course={course} showElective={false} />
                        {completed ? (
                          <span className="active-course-pill is-done">
                            <CheckCircle2 size={12} />
                            <BilingualText vi="Hoàn thành" en="Completed" />
                          </span>
                        ) : locked ? (
                          <span className="active-course-pill is-locked">
                            <Lock size={11} />
                            <BilingualText vi="Chưa mở khóa" en="Locked" />
                          </span>
                        ) : (
                          <span className="active-course-pill is-progress">
                            <BilingualText vi="Đang học" en="In progress" />
                          </span>
                        )}
                      </div>
                      <strong>{titleOf(course, language)}</strong>
                    </div>

                    <div className="active-course-progress-row">
                      <div className="learning-path-progress active-course-bar">
                        <span style={{ width: `${progressPct}%` }} />
                      </div>
                      <span className={`active-course-pct ${completed ? 'is-done' : locked ? 'is-locked' : 'is-progress'}`}>
                        {progressPct}%
                      </span>
                    </div>

                    <div className="active-course-requirements">
                      <span className={lessonsDone ? 'req-done' : 'req-pending'}>
                        {lessonsDone ? <Check size={12} /> : <BookOpen size={12} />}
                        <BilingualText
                          vi={`Bài học: ${course.completedLessons || 0}/${course.totalLessons || 0}`}
                          en={`Lessons: ${course.completedLessons || 0}/${course.totalLessons || 0}`}
                        />
                      </span>
                      {hasQuiz && (
                        <span className={quizPassed ? 'req-done' : 'req-pending'}>
                          {quizPassed ? <Check size={12} /> : <FileCheck2 size={12} />}
                          <BilingualText
                            vi={quizPassed ? 'Quiz cuối khóa: Đạt' : 'Quiz cuối khóa: Chưa đạt'}
                            en={quizPassed ? 'Course quiz: Passed' : 'Course quiz: Pending'}
                          />
                        </span>
                      )}
                    </div>

                    {locked && (
                      <p className="active-course-unlock-hint">
                        <Lock size={12} />
                        <BilingualText
                          vi={`Mở khi hoàn thành “${unlockTitle || 'khóa học trước'}”`}
                          en={`Opens after completing “${unlockTitle || 'the previous course'}”`}
                        />
                      </p>
                    )}
                  </div>

                  <div className="active-course-actions">
                    {onSelectCourse && (orderedActivePath.length > 1 || !isSelectedForRoadmap) && (
                      <button
                        type="button"
                        className={`active-course-focus-btn secondary ${isSelectedForRoadmap ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
                        disabled={saving || isLoadingThisRoadmap || isSelectedForRoadmap}
                        aria-pressed={isSelectedForRoadmap}
                        onClick={() => onSelectCourse(courseIdOf(course), course)}
                      >
                        <BilingualText
                          vi={isLoadingThisRoadmap ? 'Đang tải...' : isSelectedForRoadmap ? 'Đang xem roadmap' : locked ? 'Xem trước roadmap' : 'Xem roadmap'}
                          en={isLoadingThisRoadmap ? 'Loading...' : isSelectedForRoadmap ? 'Viewing roadmap' : locked ? 'Preview roadmap' : 'View roadmap'}
                        />
                      </button>
                    )}

                    {locked ? (
                      <span className="active-course-locked-cta" aria-disabled="true">
                        <Lock size={12} />
                        <BilingualText vi="Hoàn thành khóa trước" en="Complete previous course" />
                      </span>
                    ) : hasQuiz && lessonsDone && !quizPassed ? (
                      <Link className="active-course-go-link is-quiz" to={`/quizzes/${course.finalQuizId}`}>
                        <FileCheck2 size={13} />
                        <BilingualText vi="Làm quiz cuối khóa" en="Take course quiz" />
                        <ChevronRight size={13} />
                      </Link>
                    ) : course.nextLesson ? (
                      <Link className="active-course-go-link" to={`/courses/${course.id}/lessons/${course.nextLesson.id}`}>
                        <BilingualText vi="Học tiếp" en="Continue" />
                        <ChevronRight size={13} />
                      </Link>
                    ) : (
                      <Link className="active-course-go-link is-review" to={`/courses/${course.id}`}>
                        <BilingualText vi="Xem khóa học" en="Open course" />
                        <ChevronRight size={13} />
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Next-Level Recommendation Block */}
      {showNextLevel && state === 'READY_TO_ADVANCE' && nextLevel && (
        <div id="learning-path-next-path" className="learning-path-next-panel is-ready" role="status" tabIndex={-1}>
          <div className="learning-path-next-banner">
            <div className="learning-path-next-banner-copy">
              <span className="learning-path-unlocked-pill">
                <Trophy size={13} />
                <BilingualText
                  vi={`Đã mở lộ trình ${nextLevel}!`}
                  en={`${nextLevel} path unlocked!`}
                />
              </span>
              <h3>
                <BilingualText
                  vi={`Đề xuất lộ trình học mới cho trình độ ${nextLevel}`}
                  en={`Recommended new ${nextLevel} learning path`}
                />
              </h3>
              <p>
                <BilingualText
                  vi={`Bạn đã hoàn thành lộ trình ${currentLevel}. Hệ thống đề xuất ${nextCourses.length} khóa học ${nextLevel} phù hợp với mục tiêu của bạn. Bạn có thể chọn khóa muốn học hoặc bắt đầu toàn bộ lộ trình ngay.`}
                  en={`You completed your ${currentLevel} path. We recommend ${nextCourses.length} ${nextLevel} courses tailored to your goals. Customize your selection or start the full path now.`}
                />
              </p>
            </div>
            <div className="learning-path-next-mascot">
              <BuffaloMascot variant="happy" size="small" />
            </div>
          </div>

          <div className="learning-path-next-course-list">
            {nextCourses.map((course, index) => {
              const nextCourseId = courseIdOf(course);
              const required = isRequiredCourse(course);
              const checked = required || selectedNextIds.includes(course.id);
              const isPreviewingNext = isSameCourseId(roadmapCourseId, nextCourseId);
              const isLoadingNextRoadmap = roadmapLoading && isSameCourseId(selectingCourseId, nextCourseId);
              return (
                <div
                  key={nextCourseId}
                  className={`learning-path-next-course-card ${checked ? 'is-selected' : ''}`}
                >
                  <label className="next-course-checkbox-wrap">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={saving}
                      aria-disabled={saving || required}
                      title={required ? bilingualLabel('Khóa bắt buộc của cấp độ, luôn có trong lộ trình.', 'Required course of this level; it always stays in the path.') : undefined}
                      onChange={() => toggleNextCourse(course.id)}
                    />
                    <span className="next-course-index">{index + 1}</span>
                  </label>
                  <div className="next-course-body">
                    <div className="next-course-meta-row">
                      <span className="next-course-level-tag">{levelBadgeOf(course)}</span>
                      <CourseTypeBadge course={course} />
                      {course.goalMatch && (
                        <span className="next-course-goal-tag">
                          <Sparkles size={11} />
                          <BilingualText vi="Khớp mục tiêu" en="Matches goal" />
                        </span>
                      )}
                      {course.estimatedDuration > 0 && (
                        <span className="next-course-duration">
                          <Clock size={11} />
                          {course.estimatedDuration} <BilingualText vi="phút" en="min" />
                        </span>
                      )}
                    </div>
                    <strong>{titleOf(course, language)}</strong>
                    {descriptionOf(course, language) && <p>{descriptionOf(course, language)}</p>}
                  </div>
                  <div className="course-path-row-actions">
                    {onSelectCourse && (
                      <button
                        type="button"
                        className={`active-course-focus-btn secondary ${isPreviewingNext ? 'is-active' : ''}`}
                        disabled={saving || isLoadingNextRoadmap || isPreviewingNext}
                        aria-pressed={isPreviewingNext}
                        onClick={() => onSelectCourse(nextCourseId, course)}
                      >
                        <BilingualText
                          vi={isLoadingNextRoadmap ? 'Đang tải...' : isPreviewingNext ? 'Đang xem roadmap' : 'Xem roadmap'}
                          en={isLoadingNextRoadmap ? 'Loading...' : isPreviewingNext ? 'Viewing roadmap' : 'View roadmap'}
                        />
                      </button>
                    )}
                    <Link
                      to={`/courses/${nextCourseId}`}
                      className="next-course-detail-link"
                      aria-label={bilingualLabel(`Xem chi tiết ${titleOf(course, 'vi')}`, `View details for ${titleOf(course, 'en')}`)}
                    >
                      <ChevronRight size={17} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="learning-path-next-actions">
            <button
              type="button"
              className="learning-path-advance-btn"
              disabled={saving || selectedNextCourses.length === 0}
              onClick={handleAdvance}
            >
              <Compass size={16} />
              <BilingualText
                vi={`Bắt đầu lộ trình ${nextLevel} (${selectedNextCourses.length} khóa học)`}
                en={`Start ${nextLevel} path (${selectedNextCourses.length} courses)`}
              />
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {showNextLevel && state === 'READY_FOR_ASSESSMENT' && nextLevel && (
        <div className="learning-path-next-panel is-assessment-ready" role="status">
          <div className="learning-path-next-banner">
            <div className="learning-path-next-banner-copy">
              <span className="learning-path-ready-pill">
                <Award size={13} />
                <BilingualText vi="Sẵn sàng lên cấp!" en="Ready to level up!" />
              </span>
              <h3>
                <BilingualText
                  vi={`Đã hoàn thành toàn bộ khóa học ${currentLevel} — Làm bài tổng kết để mở khóa lộ trình ${nextLevel}`}
                  en={`All ${currentLevel} courses complete — Pass the final assessment to unlock ${nextLevel}`}
                />
              </h3>
              <p>
                <BilingualText
                  vi={nextCourses.length > 0
                    ? `Vượt qua bài kiểm tra tổng kết lộ trình để nhận ngay lộ trình đề xuất ${nextLevel} gồm ${nextCourses.length} khóa học.`
                    : `Vượt qua bài kiểm tra tổng kết lộ trình để xác nhận hoàn thành trình độ ${currentLevel}.`}
                  en={nextCourses.length > 0
                    ? `Pass the path final assessment to immediately unlock your recommended ${nextLevel} path (${nextCourses.length} courses).`
                    : `Pass the path final assessment to confirm completion of ${currentLevel}.`}
                />
              </p>
            </div>
            {onJumpToAssessment && (
              <button type="button" className="learning-path-advance-btn" onClick={onJumpToAssessment}>
                <Award size={15} />
                <BilingualText vi="Làm bài tổng kết ngay" en="Go to final assessment" />
                <ArrowRight size={14} />
              </button>
            )}
          </div>
          {nextCourses.length > 0 && (
            <div className="learning-path-next-preview-strip">
              <span className="preview-strip-label">
                <Sparkles size={12} />
                <BilingualText vi={`Xem trước lộ trình ${nextLevel} sắp mở khóa:`} en={`Upcoming ${nextLevel} path preview:`} />
              </span>
              <ul>
                {nextCourses.map(course => (
                  <li key={course.id}>
                    <span>{levelBadgeOf(course)}</span>
                    <strong>{titleOf(course, language)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {showNextLevel && state === 'IN_PROGRESS' && nextLevel && (
        <div className="learning-path-next-panel is-preview">
          <div className="learning-path-preview-head">
            <div>
              <h3>
                <Lock size={14} />
                <BilingualText
                  vi={`Đề xuất lộ trình tiếp theo (${nextLevel})`}
                  en={`Upcoming next-level path (${nextLevel})`}
                />
              </h3>
              <p>
                <BilingualText
                  vi={`Hoàn thành nốt ${remainingCourses.length} khóa học còn lại của lộ trình ${currentLevel} (bài học & quiz) để mở khóa đề xuất cấp ${nextLevel}.`}
                  en={`Finish the remaining ${remainingCourses.length} ${currentLevel} course(s) (lessons & quizzes) to unlock your ${nextLevel} path.`}
                />
              </p>
            </div>
          </div>

          {nextCourses.length > 0 ? (
            <div className="learning-path-next-preview-strip">
              <span className="preview-strip-label">
                <Sparkles size={12} />
                <BilingualText
                  vi={`${nextCourses.length} khóa học ${nextLevel} sẽ được đề xuất khi bạn lên cấp:`}
                  en={`${nextCourses.length} ${nextLevel} courses will be recommended when you advance:`}
                />
              </span>
              <ul>
                {nextCourses.map(course => (
                  <li key={course.id}>
                    <span>{levelBadgeOf(course)}</span>
                    <strong>{titleOf(course, language)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="learning-path-next-muted">
              <BilingualText
                vi={`Hiện chưa có khóa học ${nextLevel} nào được xuất bản. Bạn vẫn có thể hoàn thành ${currentLevel} để ghi nhận thành tích.`}
                en={`No published ${nextLevel} courses yet. You can still finish ${currentLevel} to record your milestone.`}
              />
            </p>
          )}
        </div>
      )}

      {showNextLevel && state === 'NEXT_LEVEL_UNAVAILABLE' && nextLevel && (
        <div className="learning-path-next-panel is-ready" role="status">
          <div className="learning-path-next-banner">
            <div className="learning-path-next-banner-copy">
              <span className="learning-path-unlocked-pill">
                <Trophy size={13} />
                <BilingualText vi={`Đã hoàn thành lộ trình ${currentLevel}!`} en={`Completed ${currentLevel} path!`} />
              </span>
              <h3>
                <BilingualText
                  vi={`Chưa có khóa học cấp ${nextLevel} được xuất bản`}
                  en={`No published ${nextLevel} courses available yet`}
                />
              </h3>
              <p>
                <BilingualText
                  vi={`Hệ thống không tạo khóa học giả. Bạn có thể khám phá các khóa học cấp cao hơn bên dưới hoặc mở Course Catalog.`}
                  en={`No placeholder courses are created. Explore higher-level options below or browse the Course Catalog.`}
                />
              </p>
            </div>
          </div>
          {nearestNextCourses.length > 0 && (
            <div className="learning-path-next-preview-strip">
              <span className="preview-strip-label">
                <BilingualText vi="Khóa học cấp cao hơn gần nhất:" en="Nearest higher-level courses:" />
              </span>
              <ul>
                {nearestNextCourses.map(course => (
                  <li key={course.id}>
                    <span>{levelBadgeOf(course)}</span>
                    <Link to={`/courses/${course.id}`}>{titleOf(course, language)}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="learning-path-next-actions">
            <Link className="learning-path-advance-btn" to={`/courses?level=${nextLevel}`}>
              <BilingualText vi={`Mở Course Catalog (${nextLevel})`} en={`Open Course Catalog (${nextLevel})`} />
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      )}

      {showNextLevel && state === 'MAX_LEVEL_COMPLETED' && (
        <div className="learning-path-next-panel is-ready" role="status">
          <div className="learning-path-next-banner">
            <div className="learning-path-next-banner-copy">
              <span className="learning-path-unlocked-pill">
                <Trophy size={13} />
                <BilingualText vi="Đỉnh cao tiếng Việt (C2)!" en="Vietnamese Mastery (C2)!" />
              </span>
              <h3>
                <BilingualText
                  vi="Chúc mừng bạn đã hoàn thành cấp độ cao nhất!"
                  en="Congratulations on completing the highest proficiency level!"
                />
              </h3>
              <p>
                <BilingualText
                  vi="Bạn có thể tiếp tục luyện giao tiếp cùng AI Tutor hoặc khám phá văn hóa Việt Nam."
                  en="You can keep practicing with AI Tutor or explore Vietnamese culture."
                />
              </p>
            </div>
            <div className="learning-path-next-mascot">
              <BuffaloMascot variant="happy" size="small" />
            </div>
          </div>
          <div className="learning-path-next-actions">
            <Link className="learning-path-advance-btn" to="/courses">
              <BilingualText vi="Khám phá thêm khóa học" en="Explore more courses" />
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

export default NextLevelProgressionCard;
