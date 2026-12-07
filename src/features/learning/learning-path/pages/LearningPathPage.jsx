import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Circle,
  Compass,
  Lock,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { useConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { BuffaloMascot } from '@/shared/components/mascot/BuffaloMascot';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useLearningPath } from '@/features/learning/learning-path/hooks/useLearningPath';
import { extractLearningPathLevel } from '@/shared/utils/userLevel';
import { NextLevelProgressionCard } from '../components/NextLevelProgressionCard';
import { PathFinalAssessment } from '../components/PathFinalAssessment';
import { ApplyPathDialog } from '../components/ApplyPathDialog';
import { goalOption } from '@/features/learning/learning-path/constants/goalOptions';
import '@/features/learning/learning-path/styles/learning-path-simple.css';

/** Goal ids (travel, culture…) shown with their names. */
const goalNames = (ids, lang) => (ids || [])
  .map(id => goalOption(id))
  .filter(Boolean)
  .map(g => (lang === 'en' ? g.labelEn : g.labelVi))
  .join(', ');

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const SOURCE_LABELS = {
  USER_CONFIRMED: ['Người học xác nhận', 'Confirmed by learner'],
  PLACEMENT: ['Bài kiểm tra đầu vào', 'Placement test'],
  PROFILE: ['Hồ sơ cá nhân', 'User profile'],
  ONBOARDING: ['Onboarding', 'Onboarding'],
};

const REASON_LABELS = {
  LEVEL_AND_GOAL_MATCH: ['Khớp trình độ và mục tiêu', 'Matches level and goal'],
  LEVEL_MATCH: ['Khớp trình độ hiện tại', 'Matches current level'],
  NEAREST_LEVEL: ['Trình độ gần nhất hiện có', 'Nearest available level'],
};

const titleOf = (item, language = 'vi') => language === 'vi'
  ? (item?.titleVi || item?.title || item?.titleEn || '')
  : (item?.titleEn || item?.title || item?.titleVi || '');
const descriptionOf = (item, language = 'vi') => language === 'vi'
  ? (item?.descriptionVi || item?.description || item?.descriptionEn || '')
  : (item?.descriptionEn || item?.description || item?.descriptionVi || '');
const courseIdOf = item => item?.courseId ?? item?.id;

const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const levelIndexOf = course => {
  const index = LEVEL_ORDER.indexOf(String(course?.levelMin || course?.level || '').toUpperCase());
  return index < 0 ? LEVEL_ORDER.length : index;
};
/** Lower level first, then the number in the title ("A2.1 …" before "A2.2 …", "A2.10" after "A2.9"). */
const inCourseOrder = courses => [...courses].sort((a, b) => (
  levelIndexOf(a) - levelIndexOf(b)
  || String(a?.title || '').localeCompare(String(b?.title || ''), 'en', { numeric: true, sensitivity: 'base' })
  || String(a?.code || '').localeCompare(String(b?.code || ''), 'en', { numeric: true, sensitivity: 'base' })
  || Number(courseIdOf(a)) - Number(courseIdOf(b))
));

function pathStatusLabel(path) {
  if (path?.pathStatus === 'COMPLETED') return ['Đã hoàn thành', 'Completed'];
  if (path?.roadmapPreview) return ['Bản xem trước', 'Preview'];
  if (path?.activeCourse) return ['Đang áp dụng', 'Active'];
  return ['Chưa áp dụng lộ trình', 'No active path'];
}

function LearningPathSkeleton() {
  return (
    <main className="learning-path-simple-page" aria-busy="true">
      <section className="learning-path-simple-card learning-path-skeleton">
        <div />
        <div />
        <div />
        <div />
      </section>
    </main>
  );
}

function LevelRequired({ saving, onSave }) {
  const [level, setLevel] = useState('');
  return (
    <main className="learning-path-simple-page">
      <section className="learning-path-simple-card learning-path-state">
        <div className="learning-path-state-mascot">
          <BuffaloMascot variant="thinking" size="medium" />
        </div>
        <BookOpen size={28} />
        <h1><BilingualText vi="Hãy xác định trình độ hiện tại" en="Choose your current level" /></h1>
        <p>
          <BilingualText
            vi="Chúng tôi chưa có đủ dữ liệu để kết luận trình độ của bạn. Chọn một mức hoặc làm bài kiểm tra đầu vào."
            en="We do not have enough information to determine your level. Choose one or take the placement test."
          />
        </p>
        <div className="learning-path-level-tabs">
          {LEVELS.map(item => (
            <button
              type="button"
              key={item}
              className={level === item ? 'is-active' : ''}
              onClick={() => setLevel(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="learning-path-state-actions">
          <button disabled={!level || saving} onClick={() => onSave(level)}>
            <BilingualText vi="Xác nhận trình độ" en="Confirm level" />
          </button>
          <Link to="/onboarding/placement-test">
            <BilingualText vi="Làm bài kiểm tra đầu vào" en="Take placement test" />
          </Link>
        </div>
      </section>
    </main>
  );
}

function Roadmap({ stages, courseId, language }) {
  if (!stages?.length) {
    return (
      <div className="learning-path-empty">
        <BilingualText
          vi="Khóa học này chưa có module và bài học được xuất bản."
          en="This course has no published modules or lessons yet."
        />
      </div>
    );
  }

  return (
    <ol>
      {stages.flatMap(module => [
        ...(module.lessons || []).map(lesson => ({ ...lesson, moduleTitle: titleOf(module, language) })),
        {
          id: `milestone-${module.id}`,
          milestone: true,
          moduleTitle: titleOf(module, language),
          state: module.milestone?.state || 'LOCKED',
          assessment: module.assessment,
        },
      ]).map(item => {
        const state = item.state || 'LOCKED';
        let icon;
        if (item.milestone) {
          icon = state === 'COMPLETED' ? <Award size={18} /> : <Trophy size={16} />;
        } else {
          icon = state === 'COMPLETED'
            ? <Check size={16} />
            : state === 'LOCKED'
              ? <Lock size={14} />
              : state === 'IN_PROGRESS'
                ? <Circle size={15} fill="currentColor" />
                : <BookOpen size={15} />;
        }

        if (item.milestone) {
          const milestone = (
            <div className="learning-path-milestone-box">
              <div className="learning-path-milestone-top">
                <span className="learning-path-milestone-badge">
                  <Trophy size={13} />
                  <BilingualText vi="Cột mốc" en="Milestone" />
                </span>
                {state === 'COMPLETED' && (
                  <span className="learning-path-milestone-done">
                    <Check size={13} />
                    <BilingualText vi="Đã đạt" en="Passed" />
                  </span>
                )}
              </div>
              <strong>{titleOf(item.assessment, language) || `${item.moduleTitle} · Checkpoint`}</strong>
              <p>
                <BilingualText
                  vi="Hoàn thành các bài học trong giai đoạn để mở khóa đánh giá."
                  en="Complete this stage's lessons to unlock its assessment."
                />
              </p>
              {item.assessment && state === 'AVAILABLE' && (
                <span className="learning-path-milestone-cta">
                  <BilingualText vi="Làm bài đánh giá ngay" en="Take assessment now" />
                  <ChevronRight size={14} />
                </span>
              )}
            </div>
          );

          return (
            <li key={item.id} className={`is-${state.toLowerCase().replace('_', '-')} is-milestone`}>
              <span>{icon}</span>
              <div>
                {item.assessment && state === 'AVAILABLE' ? (
                  <Link to={`/quizzes/${item.assessment.id}`}>{milestone}</Link>
                ) : (
                  milestone
                )}
              </div>
            </li>
          );
        }

        const content = (
          <div className="learning-path-lesson-box">
            <small>{item.moduleTitle}</small>
            <strong>{titleOf(item, language)}</strong>
            <p>{descriptionOf(item, language)}</p>
          </div>
        );

        return (
          <li key={item.id} className={`is-${state.toLowerCase().replace('_', '-')}`}>
            <span>{icon}</span>
            <div>
              {state === 'LOCKED' ? content : <Link to={`/courses/${courseId}/lessons/${item.id}`}>{content}</Link>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function LearningPathPage() {
  const language = useTextLanguage();
  const { fetchProfile, updateCurrentUser } = useAuth();
  const path = useLearningPath();
  const { confirm, confirmationDialog } = useConfirmDialog();
  const preferences = path.data?.preferences || {};
  const recommendation = path.data?.recommendation || {};
  // Shown and applied in course order, also while an older backend still returns goal order.
  const recommendedPath = useMemo(
    () => inCourseOrder(recommendation.recommendedPath || []),
    [recommendation.recommendedPath],
  );
  const [pickingPath, setPickingPath] = useState(false);
  const exactCourses = recommendation.courses || [];
  const nearestCourses = recommendation.nearestCourses || [];
  const activePath = path.data?.activePath || [];
  const roadmapCourse = path.data?.roadmapCourse;
  const progress = path.data?.progress || {};
  const assessment = path.data?.finalAssessment;
  const progression = path.data?.progression;
  const [statusVi, statusEn] = pathStatusLabel(path.data);
  const trialResult = path.data?.trialResult;
  // Path courses are learned one by one; courses waiting for an earlier one are not "in progress".
  const lockedPathIds = new Set(activePath.filter(course => course.pathLocked).map(course => course.id));
  const continueLearning = (path.data?.continueLearning || []).filter(item => !lockedPathIds.has(item.id));
  const nextMilestone = path.data?.roadmap?.find(module => module.milestone?.state !== 'COMPLETED');
  const source = SOURCE_LABELS[preferences?.levelSource] || ['Chưa xác định', 'Not determined'];

  const catalogPath = useMemo(() => {
    const query = new URLSearchParams();
    if (preferences?.level) query.set('level', preferences.level);
    const firstGoal = preferences?.learningGoals?.[0];
    if (firstGoal) query.set('goal', firstGoal);
    return `/courses?${query}`;
  }, [preferences]);

  if (path.error && !path.data) {
    return (
      <main className="learning-path-simple-page">
        <section className="learning-path-simple-card learning-path-state" role="alert">
          <h1><BilingualText vi="Không thể tải Learning Path" en="Unable to load Learning Path" /></h1>
          <p>{path.error}</p>
          <button onClick={path.reload}>
            <RefreshCw size={15} />
            <BilingualText vi="Thử lại" en="Retry" />
          </button>
        </section>
      </main>
    );
  }

  if (path.loading) return <LearningPathSkeleton />;
  if (!path.data) return <LearningPathSkeleton/>;
  if (path.data?.requiresLevel) {
    return (
      <LevelRequired
        saving={path.saving}
        onSave={async (selected) => {
          const updated = await path.updatePreferences({ level: selected, levelSource: 'USER_CONFIRMED' });
          const nextLevel = extractLearningPathLevel(updated) || selected;
          updateCurrentUser?.({ targetLevel: nextLevel });
          fetchProfile?.().catch(() => {});
        }}
      />
    );
  }

  // After applying, bring the learner to the course checklist so the change is visible.
  // The checklist renders once the refreshed path arrives, so wait for it briefly.
  const revealActiveChecklist = () => {
    let attempts = 0;
    const tryScroll = () => {
      const target = document.getElementById('learning-path-active-checklist');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      attempts += 1;
      if (attempts < 20) window.setTimeout(tryScroll, 100);
    };
    window.requestAnimationFrame(tryScroll);
  };

  const applyCourse = async course => {
    if (!await confirm({
      title: bilingualLabel('Áp dụng khóa học này?', 'Use this course?'),
      description: bilingualLabel(
        `“${titleOf(course, 'vi')}” sẽ trở thành lộ trình hiện tại. Tiến độ các khóa học trước vẫn được giữ nguyên.`,
        `“${titleOf(course, 'en')}” will become your active path. Progress in previous courses will be preserved.`
      ),
      confirmLabel: bilingualLabel('Áp dụng khóa học', 'Use course'),
      cancelLabel: bilingualLabel('Hủy', 'Cancel'),
      tone: 'warning',
    })) return;
    await path.apply(courseIdOf(course));
    revealActiveChecklist();
  };

  // Opens the picker: the learner keeps all recommended courses or only some of them.
  const applyRecommendedPath = () => {
    if (recommendedPath.length) setPickingPath(true);
  };

  const applyChosenCourses = async (courses) => {
    if (!courses.length) return;
    setPickingPath(false);
    await path.applyPath(courses.map(courseIdOf));
    revealActiveChecklist();
  };

  const advanceToNextPath = async (revision, chosenCourses = []) => {
    const targetCourses = chosenCourses.length ? chosenCourses : (progression?.nextCourses || []);
    const nextLevel = progression?.nextLevel || assessment?.nextLevel || '';
    if (!targetCourses.length || !nextLevel) return;
    if (!await confirm({
      title: bilingualLabel(
        `Chuyển sang lộ trình cấp ${nextLevel} (${targetCourses.length} khóa học)?`,
        `Start your ${nextLevel} path (${targetCourses.length} courses)?`
      ),
      description: bilingualLabel(
        `Trình độ của bạn sẽ được nâng lên ${nextLevel} và áp dụng các khóa học dưới đây. Toàn bộ tiến độ ở lộ trình trước vẫn được giữ nguyên.`,
        `Your level will advance to ${nextLevel} with the courses below. All progress from your previous path will be preserved.`
      ),
      details: (
        <ol className="learning-path-confirm-list">
          {targetCourses.map((course, index) => (
            <li key={courseIdOf(course)}>
              <span>{index + 1}</span>
              <div>
                <small>{course.levelMin === course.levelMax ? course.level : `${course.levelMin}–${course.levelMax}`}</small>
                <strong>{titleOf(course, language)}</strong>
              </div>
            </li>
          ))}
        </ol>
      ),
      confirmLabel: bilingualLabel(`Bắt đầu lộ trình ${nextLevel}`, `Start ${nextLevel} path`),
      cancelLabel: bilingualLabel('Hủy', 'Cancel'),
      tone: 'warning',
    })) return;
    const updated = await path.advance(revision, targetCourses.map(courseIdOf));
    const resolvedNextLevel = extractLearningPathLevel(updated) || nextLevel;
    updateCurrentUser?.({ targetLevel: resolvedNextLevel });
    fetchProfile?.().catch(() => {});
  };

  const jumpToAssessment = () => {
    document.getElementById('path-final-heading')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <>
      <main className="learning-path-simple-page">
        <section className="learning-path-simple-card">
          {/* Header */}
          <header className="learning-path-simple-header">
            <div>
              <strong>
                <BookOpen size={18} className="learning-path-header-icon" />
                Hola Vietnamese
              </strong>
              <span><BilingualText vi="Học tập cá nhân hóa" en="Personalized Learning" /></span>
            </div>
          </header>

          {path.error && <div className="learning-path-inline-error" role="alert">{path.error}</div>}

          {/* Intro */}
          <div className="learning-path-simple-intro">
            <span className="learning-path-simple-kicker">
              <Sparkles size={12} />
              <BilingualText vi="Lộ trình cá nhân hóa" en="Personalized path" />
            </span>
            <h1><BilingualText vi="Hành trình tiếng Việt của bạn" en="Your Vietnamese Journey" /></h1>
            <p>
              <BilingualText
                vi="Lộ trình sử dụng khóa học, module, bài học và đánh giá đã xuất bản."
                en="Your path uses published courses, modules, lessons, and assessments."
              />
            </p>
          </div>

          {/* Hero Section with Nghé Mascot & Level Showcase */}
          <section className="learning-path-personalized-hero">
            <div className="learning-path-hero-main">
              <div className="learning-path-hero-badge-wrap">
                <span className="learning-path-level-pill">
                  <Sparkles size={13} />
                  <strong>{preferences.level || '—'}</strong>
                </span>
                <span className="learning-path-status-badge">
                  <BilingualText vi={statusVi} en={statusEn} />
                </span>
              </div>

              <h2>
                {roadmapCourse
                  ? titleOf(roadmapCourse, language)
                  : <BilingualText vi="Chưa có khóa học phù hợp" en="No matching course yet" />}
              </h2>

              <p className="learning-path-hero-meta">
                <BilingualText
                  vi={`Mục tiêu: ${goalNames(preferences.learningGoals, 'vi') || 'Chưa cập nhật'} · ${preferences.dailyStudyMinutes || '—'} phút/ngày`}
                  en={`Goals: ${goalNames(preferences.learningGoals, 'en') || 'Not set'} · ${preferences.dailyStudyMinutes || '—'} min/day`}
                />
              </p>

              {progression?.canAdvance && progression?.nextCourses?.length > 0 ? (
                <button
                  className="learning-path-hero-cta is-level-up"
                  disabled={path.saving}
                  onClick={() => advanceToNextPath(progression.revision, progression.nextCourses)}
                >
                  <Trophy size={16} />
                  <BilingualText
                    vi={`Lên cấp ${progression.nextLevel} · Bắt đầu ${progression.nextCourses.length} khóa học mới`}
                    en={`Advance to ${progression.nextLevel} · Start ${progression.nextCourses.length} new courses`}
                  />
                  <ArrowRight size={15} />
                </button>
              ) : recommendedPath.length > 0 && (
                <button
                  className="learning-path-hero-cta"
                  disabled={path.saving}
                  onClick={applyRecommendedPath}
                >
                  <Compass size={16} />
                  <BilingualText
                    vi={`Áp dụng lộ trình ${recommendedPath.length} khóa học`}
                    en={`Apply ${recommendedPath.length}-course path`}
                  />
                  <ArrowRight size={15} />
                </button>
              )}
            </div>

            {/* Companion Mascot */}
            <div className="learning-path-hero-mascot">
              <BuffaloMascot variant="welcome" size="medium" />
            </div>

            {/* Quick Metrics */}
            <dl className="learning-path-hero-dl">
              <div>
                <dt><BilingualText vi="Trình độ" en="Level" /></dt>
                <dd>{preferences.level || '—'}</dd>
              </div>
              <div>
                <dt><BilingualText vi="Nguồn xác định" en="Level source" /></dt>
                <dd><BilingualText vi={source[0]} en={source[1]} /></dd>
              </div>
              <div>
                <dt><BilingualText vi="Trạng thái" en="Status" /></dt>
                <dd>
                  <BilingualText vi={statusVi} en={statusEn} />
                </dd>
              </div>
            </dl>
          </section>

          {/* Progress Card */}
          <section className="learning-path-progress-card">
            <div className="learning-path-section-heading">
              <div>
                <h2><BilingualText vi="Tiến độ Learning Path" en="Learning Path Progress" /></h2>
                <p>
                  <BilingualText
                    vi={`${progress.completedLessons || 0}/${progress.totalLessons || 0} bài thực tế đã hoàn thành trong active path.`}
                    en={`${progress.completedLessons || 0}/${progress.totalLessons || 0} real lessons completed in the active path.`}
                  />
                </p>
              </div>
              <strong className="learning-path-percent-badge">{progress.percentage || 0}%</strong>
            </div>

            <div className="learning-path-progress">
              <span style={{ width: `${progress.percentage || 0}%` }} />
            </div>

            <dl className="learning-path-simple-stats">
              <div>
                <dt>{progress.completedLessons || 0}</dt>
                <dd><BilingualText vi="Bài hoàn thành" en="Completed" /></dd>
              </div>
              <div>
                <dt>{progress.inProgressLessons || 0}</dt>
                <dd><BilingualText vi="Đang học" en="In progress" /></dd>
              </div>
              <div>
                <dt className="is-text">{nextMilestone ? titleOf(nextMilestone, language) : '—'}</dt>
                <dd><BilingualText vi="Cột mốc tiếp theo" en="Next milestone" /></dd>
              </div>
            </dl>
          </section>

          {trialResult && (
            <section className="learning-path-progress-card" aria-label={bilingualLabel('Kết quả học thử', 'Trial course result')}>
              <strong><BilingualText
                vi={`Kết quả học thử đã lưu · ${trialResult.correctAnswers}/${trialResult.totalQuestions} câu đúng`}
                en={`Saved trial course result · ${trialResult.correctAnswers}/${trialResult.totalQuestions} correct`}
              /></strong>
            </section>
          )}

          {progression && (
            <NextLevelProgressionCard
              progression={progression}
              activePath={activePath}
              roadmapCourseId={roadmapCourse?.id}
              language={language}
              saving={path.saving}
              onSelectCourse={courseId => path.selectCourse(courseId)}
              onAdvance={advanceToNextPath}
              onJumpToAssessment={jumpToAssessment}
            />
          )}

          {assessment && path.data.pathStatus !== 'NOT_STARTED' && (
            <PathFinalAssessment
              key={assessment.revision}
              assessment={assessment}
              updatePath={path.updatePath}
              onAdvance={advanceToNextPath}
            />
          )}

          {/* Continue Learning */}
          {continueLearning.length > 0 && (
            <section className="learning-path-continue">
              <div className="learning-path-section-heading">
                <h2><BilingualText vi="Tiếp tục học" en="Continue Learning" /></h2>
              </div>
              <div className="learning-path-continue-list">
                {continueLearning.map(item => (
                  <article key={item.id}>
                    <div>
                      <span className="learning-path-status">
                        <BilingualText vi="Đang học" en="In progress" />
                      </span>
                      <strong>{titleOf(item, language)}</strong>
                      <p>
                        {item.completedLessons}/{item.totalLessons}{' '}
                        <BilingualText vi="bài đã hoàn thành" en="lessons completed" />
                      </p>
                    </div>
                    <div className="learning-path-progress">
                      <span style={{ width: `${item.progressPercentage || 0}%` }} />
                    </div>
                    {item.nextLesson ? (
                      <Link to={`/courses/${item.id}/lessons/${item.nextLesson.id}`}>
                        <BilingualText vi="Tiếp tục" en="Continue" />
                        <ChevronRight size={14} />
                      </Link>
                    ) : (
                      <Link to={`/courses/${item.id}`}>
                        <BilingualText vi="Mở khóa học" en="Open course" />
                      </Link>
                    )}
                  </article>
                ))}
              </div>

              {recommendedPath.length > 0 && (
                <div className="learning-path-suggestion">
                  <strong><BilingualText vi="Lộ trình đề xuất" en="Recommended path" /></strong>
                  <p>
                    <BilingualText
                      vi={`Gồm ${recommendedPath.length} khóa học theo thứ tự. Tiến độ các khóa cũ vẫn được giữ nguyên.`}
                      en={`Includes ${recommendedPath.length} courses in sequence. Existing course progress will be preserved.`}
                    />
                  </p>
                  <button disabled={path.saving} onClick={applyRecommendedPath}>
                    <BilingualText vi="Chọn khóa học & áp dụng lộ trình" en="Choose courses & apply path" />
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Recommended Course Path (Sequence) */}
          {recommendedPath.length > 0 && (
            <section className="learning-path-course-path">
              <div className="learning-path-section-heading">
                <div>
                  <h2><BilingualText vi="Lộ trình khóa học được đề xuất" en="Recommended course path" /></h2>
                  <p>
                    <BilingualText
                      vi="Hoàn thành các khóa học theo thứ tự để đạt mục tiêu đã chọn."
                      en="Complete these courses in order to reach your selected goals."
                    />
                  </p>
                </div>
              </div>
              <ol>
                {recommendedPath.map((course, index) => (
                  <li key={courseIdOf(course)}>
                    <span>{index + 1}</span>
                    <div>
                      <small>
                        {course.levelMin === course.levelMax ? course.level : `${course.levelMin}–${course.levelMax}`}
                      </small>
                      <strong>{titleOf(course, language)}</strong>
                      <p>{descriptionOf(course, language)}</p>
                    </div>
                    <Link
                      to={`/courses/${courseIdOf(course)}`}
                      aria-label={bilingualLabel(`Xem ${titleOf(course, 'vi')}`, `View ${titleOf(course, 'en')}`)}
                    >
                      <ChevronRight size={18} />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* Interactive Roadmap */}
          <section className="learning-path-roadmap">
            <div className="learning-path-section-heading">
              <div>
                <h2><BilingualText vi="Lộ trình tương tác" en="Interactive Roadmap" /></h2>
                <p>
                  {roadmapCourse ? titleOf(roadmapCourse, language) : <BilingualText vi="Chưa có lộ trình khả dụng" en="No path available" />}
                  {path.data?.roadmapPreview && <> · <BilingualText vi="Bản xem trước" en="Preview" /></>}
                </p>
              </div>
              {roadmapCourse && (
                <Link to={`/courses/${roadmapCourse.id}`}>
                  <BilingualText vi="Chi tiết khóa học" en="Course details" />
                  <ArrowRight size={14} />
                </Link>
              )}
            </div>
            {activePath.length > 1 && (
              <div className="learning-path-roadmap-tabs" role="tablist" aria-label={bilingualLabel('Chọn khóa học trong lộ trình', 'Choose a course on your path')}>
                {activePath.map((course, index) => {
                  const selected = roadmapCourse?.id === course.id;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className={`roadmap-course-tab ${selected ? 'is-selected' : ''} ${course.courseCompleted ? 'is-done' : ''} ${course.pathLocked ? 'is-locked' : ''}`}
                      disabled={path.saving || selected}
                      onClick={() => path.selectCourse(course.id)}
                      title={course.pathLocked ? bilingualLabel('Mở khi hoàn thành khóa học trước', 'Opens after the previous course') : undefined}
                    >
                      <span>{course.courseCompleted ? <Check size={12} /> : course.pathLocked ? <Lock size={11} /> : index + 1}</span>
                      <strong>{titleOf(course, language)}</strong>
                    </button>
                  );
                })}
              </div>
            )}
            {roadmapCourse?.pathLocked && (
              <div className="learning-path-locked-note" role="status">
                <Lock size={15} />
                <BilingualText
                  vi={`Khóa học này sẽ mở khi bạn hoàn thành “${roadmapCourse.unlockAfterTitleVi || roadmapCourse.unlockAfterTitle || 'khóa học trước'}” (học hết bài và qua bài kiểm tra cuối khóa).`}
                  en={`This course opens once you complete “${roadmapCourse.unlockAfterTitle || 'the previous course'}” (all lessons and its final assessment).`}
                />
              </div>
            )}
            <Roadmap stages={path.data?.roadmap} courseId={roadmapCourse?.id} language={language} />
          </section>

          {/* Recommended Courses Catalog List */}
          <section className="learning-path-courses">
            <div className="learning-path-section-heading">
              <div>
                <h2><BilingualText vi="Khóa học đề xuất" en="Recommended Courses" /></h2>
                <p>
                  <BilingualText
                    vi="Xếp hạng theo trình độ, mục tiêu, điều kiện tiên quyết và trạng thái xuất bản."
                    en="Ranked by level, goals, prerequisites, and publication status."
                  />
                </p>
              </div>
              <Link to={catalogPath}>
                <BilingualText vi="Mở Course Catalog" en="Open Course Catalog" />
                <ArrowRight size={14} />
              </Link>
            </div>

            {exactCourses.length ? (
              <div className="learning-path-course-list">
                {exactCourses.map(item => (
                  <button key={item.id} onClick={() => applyCourse(item)} disabled={path.saving}>
                    <span>{item.levelMin === item.levelMax ? item.level : `${item.levelMin}–${item.levelMax}`}</span>
                    <strong>{titleOf(item, language)}</strong>
                    <small>
                      <BilingualText vi="Áp dụng" en="Apply" />
                      <ChevronRight size={13} />
                    </small>
                  </button>
                ))}
              </div>
            ) : (
              <div className="learning-path-empty">
                <strong><BilingualText vi="Chưa có khóa học phù hợp chính xác" en="No exact matching course" /></strong>
                <p>
                  <BilingualText
                    vi="Không tạo dữ liệu giả. Bạn có thể xem các lựa chọn gần nhất bên dưới hoặc mở Course Catalog."
                    en="No placeholder course is created. Review the nearest options below or open Course Catalog."
                  />
                </p>
                {nearestCourses.length > 0 && (
                  <div className="learning-path-course-list">
                    {nearestCourses.map(item => {
                      const reason = REASON_LABELS[item.recommendationReason] || REASON_LABELS.NEAREST_LEVEL;
                      return (
                        <Link key={item.id} to={`/courses/${item.id}`}>
                          <span>{item.level}</span>
                          <strong>{titleOf(item, language)}</strong>
                          <small><BilingualText vi={reason[0]} en={reason[1]} /></small>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </section>
      </main>
      {confirmationDialog}
      {pickingPath && (
        <ApplyPathDialog
          courses={recommendedPath}
          courseIdOf={courseIdOf}
          titleOf={titleOf}
          saving={path.saving}
          onConfirm={applyChosenCourses}
          onClose={() => setPickingPath(false)}
        />
      )}
    </>
  );
}

export default LearningPathPage;
