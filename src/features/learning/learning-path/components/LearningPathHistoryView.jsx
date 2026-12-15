/**
 * Read-only review view for a previously completed CEFR proficiency level.
 */
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  History,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';

const CEFR_LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

export function normalizeCourseLevel(course) {
  const candidates = [
    course?.level,
    course?.cefrLevel,
    course?.levelMin,
    course?.levelMax,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const upper = String(raw).trim().toUpperCase();
    if (CEFR_LEVELS.has(upper)) return upper;
    const match = upper.match(/\b(A1|A2|B1|B2|C1|C2)\b/);
    if (match) return match[1];
  }
  return '';
}

export function selectLatestCompletedAssessment(completedAssessments = [], targetLevel) {
  if (!targetLevel || !Array.isArray(completedAssessments)) return null;
  const matches = completedAssessments.filter(
    item => item?.level && String(item.level).trim().toUpperCase() === targetLevel
  );
  if (!matches.length) return null;

  return [...matches].sort((a, b) => {
    const timeA = Date.parse(a?.completedAt || a?.finishedAt || '') || 0;
    const timeB = Date.parse(b?.completedAt || b?.finishedAt || '') || 0;
    if (timeA !== timeB) return timeB - timeA;
    const revA = Number(a?.revision) || 0;
    const revB = Number(b?.revision) || 0;
    return revB - revA;
  })[0];
}

function formatCompletedDate(value, isVi) {
  if (!value) return '';
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(isVi ? 'vi-VN' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

const titleOf = (item, language) => (
  language === 'vi'
    ? (item?.titleVi || item?.title || item?.titleEn || '')
    : (item?.titleEn || item?.title || item?.titleVi || '')
);

export function LearningPathHistoryView({
  viewLevel,
  currentLevel,
  isCompletedLevel = true,
  completedAssessment,
  courses = [],
  catalogCourses = [],
  loading = false,
  error = '',
  onRetryFetch,
  onReturnToCurrent,
  language = 'vi',
}) {
  const isVi = language === 'vi';
  const displayCourses = isCompletedLevel ? courses : catalogCourses;
  const completedCoursesCount = courses.filter(c => c.status === 'COMPLETED').length;
  const totalCompletedLessons = courses.reduce((sum, c) => sum + (Number(c.completedLessons) || 0), 0);
  const totalLessons = courses.reduce((sum, c) => sum + (Number(c.totalLessons) || 0), 0);

  const scoreValue = completedAssessment?.score != null
    ? Math.min(100, Math.max(0, Math.round(Number(completedAssessment.score) || 0)))
    : null;
  const ringRadius = 45;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = scoreValue != null ? ringCircumference * (1 - scoreValue / 100) : ringCircumference;
  const completedDateText = formatCompletedDate(
    completedAssessment?.completedAt || completedAssessment?.finishedAt,
    isVi
  );

  return (
    <div className="learning-path-history-view" aria-live="polite">
      {/* Compact Read-Only Review Banner */}
      <div className={`learning-path-history-banner ${isCompletedLevel ? 'is-completed-mode' : 'is-review-mode'}`} role="status">
        <div className="learning-path-history-banner__copy">
          <span className="learning-path-history-banner__icon" aria-hidden="true">
            {isCompletedLevel ? <History size={18} /> : <BookOpen size={18} />}
          </span>
          <div>
            <strong>
              <BilingualText
                vi={isCompletedLevel
                  ? `Bạn đang xem lại trình độ ${viewLevel}. Trình độ hiện tại của bạn vẫn là ${currentLevel}.`
                  : `Bạn đang xem kiến thức ôn tập trình độ ${viewLevel}. Trình độ hiện tại của bạn vẫn là ${currentLevel}.`}
                en={isCompletedLevel
                  ? `You are reviewing level ${viewLevel}. Your current proficiency remains ${currentLevel}.`
                  : `You are reviewing study materials for level ${viewLevel}. Your current proficiency remains ${currentLevel}.`}
              />
            </strong>
            <p>
              <BilingualText
                vi={isCompletedLevel
                  ? 'Chế độ chỉ đọc: việc xem lại lịch sử không làm thay đổi tiến độ hay lộ trình hiện tại.'
                  : `Bạn chưa có bản ghi hoàn thành bài kiểm tra tổng kết cho trình độ ${viewLevel}. Bạn có thể xem và ôn tập các khóa học phù hợp bên dưới mà không ảnh hưởng đến lộ trình ${currentLevel}.`}
                en={isCompletedLevel
                  ? 'Read-only view: reviewing a past level does not change your current progress or active path.'
                  : `You do not have a verified final assessment completion record for level ${viewLevel}. You can browse and review available ${viewLevel} courses below without affecting your ${currentLevel} path.`}
              />
            </p>
          </div>
        </div>
        <button
          type="button"
          className="path-assessment-nav-btn path-assessment-nav-btn--primary"
          onClick={onReturnToCurrent}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <BilingualText vi="Quay về lộ trình hiện tại" en="Return to current path" />
        </button>
      </div>

      {/* Section A — Learning Achievements (only for verified completed levels) */}
      {isCompletedLevel && (
        <section className="learning-path-kpi-grid" aria-label={bilingualLabel(`Thành tích ở trình độ ${viewLevel}`, `Achievements at level ${viewLevel}`)}>
          <article className="learning-path-kpi-card">
            <div className="learning-path-kpi-card__head">
              <span className="learning-path-kpi-card__icon is-green" aria-hidden="true">
                <CheckCircle2 size={17} />
              </span>
              <span className="learning-path-kpi-card__label">
                <BilingualText vi={`Khóa học đã hoàn thành (${viewLevel})`} en={`Completed courses (${viewLevel})`} />
              </span>
            </div>
            <strong className="learning-path-kpi-card__value">
              {loading ? '—' : courses.length > 0 ? `${completedCoursesCount}/${courses.length}` : completedCoursesCount}
            </strong>
            <small>
              <BilingualText
                vi={courses.length > 0 ? `${courses.length} khóa học đã ghi danh` : 'Dựa trên dữ liệu ghi danh hiện có'}
                en={courses.length > 0 ? `${courses.length} enrolled course(s)` : 'Based on recorded enrollments'}
              />
            </small>
          </article>

          <article className="learning-path-kpi-card">
            <div className="learning-path-kpi-card__head">
              <span className="learning-path-kpi-card__icon is-orange" aria-hidden="true">
                <BookOpen size={17} />
              </span>
              <span className="learning-path-kpi-card__label">
                <BilingualText vi="Bài học đã hoàn thành" en="Completed lessons" />
              </span>
            </div>
            <strong className="learning-path-kpi-card__value">
              {loading ? '—' : totalLessons > 0 ? `${totalCompletedLessons}/${totalLessons}` : totalCompletedLessons}
            </strong>
            <small>
              <BilingualText
                vi={`Tổng hợp từ các khóa học ${viewLevel} đã tham gia`}
                en={`Aggregated across enrolled ${viewLevel} courses`}
              />
            </small>
          </article>

          <article className="learning-path-kpi-card">
            <div className="learning-path-kpi-card__head">
              <span className="learning-path-kpi-card__icon is-green" aria-hidden="true">
                <Trophy size={17} />
              </span>
              <span className="learning-path-kpi-card__label">
                <BilingualText vi={`Đánh giá trình độ ${viewLevel}`} en={`${viewLevel} assessment`} />
              </span>
            </div>
            <strong className="learning-path-kpi-card__value">
              {scoreValue != null ? `${scoreValue}%` : (isVi ? 'Đã đạt' : 'Passed')}
            </strong>
            <small>
              <BilingualText vi="Đã xác nhận vượt qua bài tổng kết" en="Verified final assessment passed" />
            </small>
          </article>
        </section>
      )}

      {/* Unified Historical Courses & Assessment Container */}
      <section className="learning-path-unified-card" aria-labelledby="learning-path-history-heading">
        <header className="learning-path-unified-card__header">
          <h2 id="learning-path-history-heading">
            <BilingualText
              vi={isCompletedLevel ? `Tổng quan học tập trình độ ${viewLevel}` : `Kiến thức ôn tập trình độ ${viewLevel}`}
              en={isCompletedLevel ? `Level ${viewLevel} Learning Summary` : `Level ${viewLevel} Review Materials`}
            />
          </h2>
        </header>

        {/* Section B — Previously Enrolled or Published Courses */}
        <div className="learning-path-progression learning-path-progression--checklist">
          <div className="learning-path-active-checklist">
            <div className="learning-path-subhead">
              <h3>
                <BookOpen size={15} />
                <BilingualText
                  vi={isCompletedLevel ? `Các khóa học đã học ở trình độ ${viewLevel}` : `Các khóa học trình độ ${viewLevel}`}
                  en={isCompletedLevel ? `Courses studied at level ${viewLevel}` : `Courses for level ${viewLevel}`}
                />
              </h3>
            </div>

            {loading ? (
              <div className="learning-path-history-state" role="status">
                <p>
                  <BilingualText
                    vi={`Đang tải danh sách khóa học trình độ ${viewLevel}...`}
                    en={`Loading ${viewLevel} course history...`}
                  />
                </p>
              </div>
            ) : error ? (
              <div className="learning-path-history-state is-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <div>
                  <p>{error}</p>
                  {onRetryFetch && (
                    <button
                      type="button"
                      className="path-assessment-nav-btn path-assessment-nav-btn--secondary"
                      onClick={onRetryFetch}
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                      <BilingualText vi="Thử tải lại" en="Retry" />
                    </button>
                  )}
                </div>
              </div>
            ) : displayCourses.length === 0 ? (
              <div className="learning-path-history-state">
                <p>
                  <BilingualText
                    vi={isCompletedLevel
                      ? `Chưa tìm thấy khóa học đã ghi danh thuộc trình độ ${viewLevel}.`
                      : `Hiện chưa có khóa học được xuất bản cho trình độ ${viewLevel}.`}
                    en={isCompletedLevel
                      ? `No enrolled courses were found for level ${viewLevel}.`
                      : `No published courses were found for level ${viewLevel}.`}
                  />
                </p>
              </div>
            ) : (
              <ol className="learning-path-active-course-grid">
                {displayCourses.map((course, index) => {
                  const completed = course.status === 'COMPLETED';
                  const enrolled = course.isEnrolled !== false;
                  const progressPct = Math.min(100, Math.max(0, Math.round(Number(course.progressPercentage) || 0)));
                  const totalCourseLessons = Number(course.totalLessons) || 0;
                  const doneCourseLessons = Number(course.completedLessons) || 0;
                  const hasQuizInfo = course.finalQuizPassed != null;

                  return (
                    <li
                      key={course.id}
                      className={`learning-path-active-course-item ${completed ? 'is-completed' : ''}`}
                    >
                      <span className="active-course-order" aria-hidden="true">
                        {completed ? <Check size={15} /> : index + 1}
                      </span>

                      <div className="active-course-main">
                        <div className="active-course-title-wrap">
                          <div className="active-course-badges">
                            {course.level && <span className="active-course-level">{course.level}</span>}
                            <span className={`active-course-pill ${completed ? 'is-done' : enrolled ? 'is-progress' : 'is-locked'}`}>
                              {completed ? (
                                <>
                                  <CheckCircle2 size={12} />
                                  <BilingualText vi="Hoàn thành" en="Completed" />
                                </>
                              ) : enrolled ? (
                                <BilingualText vi="Đã ghi danh" en="Enrolled" />
                              ) : (
                                <BilingualText vi="Chưa đăng ký" en="Not enrolled" />
                              )}
                            </span>
                          </div>
                          <strong>{titleOf(course, language)}</strong>
                        </div>

                        {enrolled && (
                          <div className="active-course-progress-row">
                            <div className="learning-path-progress active-course-bar">
                              <span style={{ width: `${progressPct}%` }} />
                            </div>
                            <span className={`active-course-pct ${completed ? 'is-done' : 'is-progress'}`}>
                              {progressPct}%
                            </span>
                          </div>
                        )}

                        {(totalCourseLessons > 0 || hasQuizInfo) && (
                          <div className="active-course-requirements">
                            {totalCourseLessons > 0 && (
                              <span className={enrolled && doneCourseLessons >= totalCourseLessons ? 'req-done' : 'req-pending'}>
                                <BookOpen size={12} />
                                <BilingualText
                                  vi={enrolled ? `Bài học: ${doneCourseLessons}/${totalCourseLessons}` : `${totalCourseLessons} bài học`}
                                  en={enrolled ? `Lessons: ${doneCourseLessons}/${totalCourseLessons}` : `${totalCourseLessons} lessons`}
                                />
                              </span>
                            )}
                            {hasQuizInfo && (
                              <span className={course.finalQuizPassed ? 'req-done' : 'req-pending'}>
                                <FileCheck2 size={12} />
                                <BilingualText
                                  vi={course.finalQuizPassed ? 'Quiz cuối khóa: Đạt' : 'Quiz cuối khóa: Chưa đạt'}
                                  en={course.finalQuizPassed ? 'Course quiz: Passed' : 'Course quiz: Pending'}
                                />
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="active-course-actions">
                        <Link className="active-course-go-link is-review" to={`/courses/${course.id}`}>
                          <BilingualText
                            vi={enrolled ? 'Ôn lại khóa học' : 'Xem khóa học'}
                            en={enrolled ? 'Review course' : 'View course'}
                          />
                          <ChevronRight size={13} />
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        {isCompletedLevel && <hr className="learning-path-unified-divider" />}

        {/* Section C — Previous-Level Assessment Result (only for verified completed levels) */}
        {isCompletedLevel && (completedAssessment ? (
          <section className="path-assessment-summary has-result is-passed" aria-labelledby="history-assessment-heading">
            <div
              className="path-assessment-summary__ring"
              role="img"
              aria-label={isVi ? `Điểm đánh giá trình độ ${viewLevel}: ${scoreValue ?? 0}%` : `${viewLevel} assessment score: ${scoreValue ?? 0}%`}
            >
              <svg viewBox="0 0 112 112" className="path-assessment-summary__ring-svg" aria-hidden="true">
                <circle cx="56" cy="56" r={ringRadius} className="path-assessment-summary__ring-track" />
                {scoreValue != null && scoreValue > 0 && (
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    className="path-assessment-summary__ring-arc is-passed"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                )}
              </svg>
              <div className="path-assessment-summary__ring-center">
                <strong>{scoreValue != null ? `${scoreValue}%` : '—'}</strong>
                <span>{isVi ? 'Đã đạt' : 'Passed'}</span>
              </div>
            </div>

            <div className="path-assessment-summary__main">
              <div className="path-assessment-summary__head">
                <div>
                  <div className="path-assessment-summary__flow">
                    <span className="flow-level">{viewLevel}</span>
                    <span className="flow-stage">
                      <BilingualText vi="Kết quả đánh giá đã hoàn thành" en="Completed assessment record" />
                    </span>
                  </div>
                  <h2 id="history-assessment-heading">
                    <BilingualText
                      vi={`Bài kiểm tra tổng kết trình độ ${viewLevel}`}
                      en={`Level ${viewLevel} Final Assessment`}
                    />
                  </h2>
                </div>
              </div>

              <div className="path-assessment-summary__body">
                <p className="path-assessment-summary__success">
                  <BilingualText
                    vi={`Bạn đã vượt qua bài kiểm tra tổng kết trình độ ${viewLevel}${scoreValue != null ? ` với kết quả ${scoreValue}%` : ''}.`}
                    en={`You passed the ${viewLevel} final assessment${scoreValue != null ? ` with ${scoreValue}%` : ''}.`}
                  />
                </p>
                {completedDateText && (
                  <p className="learning-path-history-date">
                    <Calendar size={13} aria-hidden="true" />
                    <span>
                      <BilingualText
                        vi={`Ngày hoàn thành: ${completedDateText}`}
                        en={`Completed on: ${completedDateText}`}
                      />
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="path-assessment-summary__aside">
              <div className="path-assessment-summary__pills">
                <span className="path-assessment-summary__threshold">
                  <ShieldCheck size={13} aria-hidden="true" />
                  {isVi ? `Trình độ: ${viewLevel}` : `Level: ${viewLevel}`}
                </span>
                <span className="path-assessment-summary__badge is-done">
                  <Award size={13} aria-hidden="true" />
                  <span>{isVi ? 'Đã đạt' : 'Passed'}</span>
                </span>
              </div>
            </div>
          </section>
        ) : (
          <div className="learning-path-history-state">
            <p>
              <BilingualText
                vi={`Chưa có dữ liệu tóm tắt bài kiểm tra tổng kết cho trình độ ${viewLevel}.`}
                en={`No assessment summary record is available for level ${viewLevel}.`}
              />
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}

export default LearningPathHistoryView;
