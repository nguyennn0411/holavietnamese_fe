/**
 * Trang lộ trình học: trình độ, gợi ý khóa học, áp dụng lộ trình, sơ đồ các chặng,
 * bài kiểm tra cuối cấp và lên cấp.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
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
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { useConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { BuffaloMascot } from '@/shared/components/mascot/BuffaloMascot';
import { useAuth } from '@/features/auth/context/AuthContext';
import { isCanceledRequest, useLearningPath } from '@/features/learning/learning-path/hooks/useLearningPath';
import { extractLearningPathLevel } from '@/shared/utils/userLevel';
import { clearActiveTest, readActiveTest } from '@/features/learning/shared/utils/activeTest';
import { NextLevelProgressionCard } from '../components/NextLevelProgressionCard';
import { PathFinalAssessment } from '../components/PathFinalAssessment';
import { ApplyPathDialog } from '../components/ApplyPathDialog';
import { courseIdOf, inCourseOrder, lockRoadmapStages, withSequentialPathLocks } from '../utils/courseOrder';
import { needsLearningPathOnboarding } from '../utils/onboardingGate';
import { onboardingService } from '@/features/onboarding/services/onboardingService';
import { goalOption } from '@/features/learning/learning-path/constants/goalOptions';
import '@/features/learning/learning-path/styles/learning-path-simple.css';

/** Goal ids (travel, culture…) shown with their names. */
const goalNames = (ids, lang) => (ids || [])
  .map(id => goalOption(id))
  .filter(Boolean)
  .map(g => (lang === 'en' ? g.labelEn : g.labelVi))
  .join(', ');

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// Nhãn nguồn gợi ý và lý do gợi ý.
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

// Nhãn trạng thái lộ trình.
function pathStatusLabel(path) {
  if (path?.pathStatus === 'COMPLETED') return ['Đã hoàn thành', 'Completed'];
  if (path?.roadmapPreview) return ['Bản xem trước', 'Preview'];
  if (path?.activeCourse) return ['Đang áp dụng', 'Active'];
  return ['Chưa áp dụng lộ trình', 'No active path'];
}

// Khung chờ khi đang tải.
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

// Màn yêu cầu chọn trình độ trước.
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

function PlacementSyncRecovery({ data, user, fetchProfile, updateCurrentUser, reload }) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const retry = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    setFailed(false);
    try {
      const synced = await onboardingService.syncProgress(data, user);
      if (!synced?.success || synced.path?.requiresLevel) throw new Error('Placement sync is incomplete');
      await reload();
      const profile = await fetchProfile();
      if (!profile?.onboardingCompleted) throw new Error('Profile verification failed');
      updateCurrentUser?.({ onboardingCompleted: true, targetLevel: synced.level });
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }, [data, user, fetchProfile, updateCurrentUser, reload, saving]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    retry();
  }, [retry]);

  return <main className="learning-path-simple-page">
    <section className="learning-path-simple-card learning-path-state" role="status">
      <h1><BilingualText vi="Đang khôi phục kết quả kiểm tra" en="Restoring your placement result" /></h1>
      <p><BilingualText
        vi={failed ? 'Chưa đồng bộ được kết quả. Bài làm vẫn được lưu; hãy thử lại.' : 'Vui lòng chờ xác nhận kết quả đã lưu trên hệ thống.'}
        en={failed ? 'Your result has not synced yet. Your answers are saved; please try again.' : 'Please wait while we verify your saved result.'}
      /></p>
      {failed && <button type="button" onClick={retry} disabled={saving}>
        <RefreshCw size={15} /><BilingualText vi="Thử đồng bộ lại" en="Retry sync" />
      </button>}
    </section>
  </main>;
}

// Sơ đồ các chặng của lộ trình.
function Roadmap({ stages, courseId, course, language, onLockedClick }) {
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
        const rawState = item.state || 'LOCKED';
        const canAccess = Boolean(course?.isEnrolled) && !course?.pathLocked
          && item.canAccess !== false && rawState !== 'LOCKED';
        const state = (!canAccess && rawState !== 'COMPLETED') ? 'LOCKED' : rawState;
        const defaultLockReason = !course?.isEnrolled
          ? 'ENROLLMENT_REQUIRED'
          : course?.pathLocked
            ? 'PATH_COURSE_LOCKED'
            : (item.milestone ? 'FINAL_ASSESSMENT_LOCKED' : 'LESSON_LOCKED');

        let icon;
        if (item.milestone) {
          icon = state === 'COMPLETED'
            ? <Award size={18} />
            : state === 'LOCKED'
              ? <Lock size={14} />
              : <Trophy size={16} />;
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
              {item.assessment && state === 'AVAILABLE' && canAccess && (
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
                {item.assessment && canAccess && state === 'AVAILABLE' ? (
                  <Link to={`/quizzes/${item.assessment.id}`}>{milestone}</Link>
                ) : item.assessment && state !== 'COMPLETED' ? (
                  <button
                    type="button"
                    className="learning-path-locked-action"
                    onClick={() => onLockedClick(item.assessment.lockReason || defaultLockReason)}
                  >
                    {milestone}
                  </button>
                ) : (
                  milestone
                )}
              </div>
            </li>
          );
        }

        const content = (
          <div className="learning-path-lesson-box">
            <div className="learning-path-lesson-head">
              <small>{item.moduleTitle}</small>
              {state === 'IN_PROGRESS' && (
                <span className="learning-path-lesson-state is-in-progress">
                  <BilingualText vi="Đang học" en="In progress" />
                </span>
              )}
              {state === 'COMPLETED' && (
                <span className="learning-path-lesson-state is-completed">
                  <Check size={12} />
                  <BilingualText vi="Hoàn thành" en="Completed" />
                </span>
              )}
            </div>
            <strong>{titleOf(item, language)}</strong>
            <p>{descriptionOf(item, language)}</p>
          </div>
        );

        return (
          <li key={item.id} className={`is-${state.toLowerCase().replace('_', '-')}`}>
            <span>{icon}</span>
            <div>
              {canAccess
                ? <Link to={`/courses/${courseId}/lessons/${item.id}`}>{content}</Link>
                : (
                  <button
                    type="button"
                    className="learning-path-locked-action"
                    onClick={() => onLockedClick(item.lockReason || defaultLockReason)}
                  >
                    {content}
                  </button>
                )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// Trang lộ trình học.
export function LearningPathPage() {
  const language = useTextLanguage();
  const { user, fetchProfile, updateCurrentUser } = useAuth();
  const location = useLocation();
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
  const closePathPicker = useCallback(() => setPickingPath(false), []);
  const exactCourses = useMemo(
    () => inCourseOrder(recommendation.courses || []),
    [recommendation.courses],
  );
  const nearestCourses = useMemo(
    () => inCourseOrder(recommendation.nearestCourses || []),
    [recommendation.nearestCourses],
  );
  const activePath = useMemo(
    () => withSequentialPathLocks(path.data?.activePath || []),
    [path.data?.activePath],
  );
  const rawRoadmapCourse = path.data?.roadmapCourse;
  const roadmapCourse = useMemo(() => {
    if (!rawRoadmapCourse) return null;
    return activePath.find(course => course.id === rawRoadmapCourse.id) || rawRoadmapCourse;
  }, [activePath, rawRoadmapCourse]);
  const roadmapStages = useMemo(
    () => (roadmapCourse?.pathLocked ? lockRoadmapStages(path.data?.roadmap) : path.data?.roadmap),
    [path.data?.roadmap, roadmapCourse?.pathLocked],
  );

  const userSelectedCourseRef = useRef(null);
  const autoSelectedCourseRef = useRef(null);
  useEffect(() => {
    if (userSelectedCourseRef.current != null || path.loading || path.saving || !roadmapCourse?.pathLocked) return;
    const firstUnlocked = activePath.find(course => !course.pathLocked && !course.courseCompleted)
      || activePath.find(course => !course.pathLocked);
    if (firstUnlocked && firstUnlocked.id !== roadmapCourse.id && autoSelectedCourseRef.current !== firstUnlocked.id) {
      autoSelectedCourseRef.current = firstUnlocked.id;
      path.selectCourse(firstUnlocked.id);
    }
  }, [activePath, path, roadmapCourse]);

  const selectRoadmapCourse = (courseId) => {
    userSelectedCourseRef.current = courseId;
    return path.selectCourse(courseId);
  };

  const explainRoadmapLock = (reason) => {
    if (reason === 'ENROLLMENT_REQUIRED' || !roadmapCourse?.isEnrolled) {
      toast.info(bilingualLabel(
        'Bạn chưa đăng ký khóa học này. Hãy áp dụng lộ trình hoặc đăng ký khóa học để bắt đầu học.',
        'You have not enrolled in this course yet. Apply the learning path or enroll in the course to start learning.'
      ));
    } else if (reason === 'PATH_COURSE_LOCKED' || roadmapCourse?.pathLocked) {
      toast.info(bilingualLabel(
        `Hãy hoàn thành “${roadmapCourse?.unlockAfterTitleVi || roadmapCourse?.unlockAfterTitle || 'khóa học trước'}” để mở khóa khóa học này.`,
        `Complete “${roadmapCourse?.unlockAfterTitle || 'the previous course'}” to unlock this course.`
      ));
    } else if (reason === 'FINAL_ASSESSMENT_LOCKED') {
      toast.info(bilingualLabel(
        'Hãy hoàn thành các hoạt động học bắt buộc trước khi làm bài kiểm tra cuối khóa.',
        'Complete the required course activities before taking the final assessment.'
      ));
    } else {
      toast.info(bilingualLabel(
        'Hãy hoàn thành các bài học trước để mở khóa bài này.',
        'Complete the preceding lessons to unlock this lesson.'
      ));
    }
  };

  const [selectedRecommendedIds, setSelectedRecommendedIds] = useState([]);
  useEffect(() => {
    const recIds = recommendedPath.map(courseIdOf);
    if (!recIds.length) {
      setSelectedRecommendedIds([]);
      return;
    }
    const activeIdSet = new Set(activePath.map(courseIdOf));
    const matchingActive = recIds.filter(id => activeIdSet.has(id));
    setSelectedRecommendedIds(matchingActive.length > 0 ? matchingActive : recIds);
  }, [recommendedPath, activePath]);

  const selectedRecommendedCourses = useMemo(
    () => recommendedPath.filter(course => selectedRecommendedIds.includes(courseIdOf(course))),
    [recommendedPath, selectedRecommendedIds],
  );
  const allRecommendedSelected = recommendedPath.length > 0
    && selectedRecommendedCourses.length === recommendedPath.length;

  const progress = path.data?.progress || {};
  const assessment = path.data?.finalAssessment;
  const progression = path.data?.progression;
  const [statusVi, statusEn] = pathStatusLabel(path.data);
  const trialResult = path.data?.trialResult;
  // Path courses are learned one by one; courses waiting for an earlier one are not "in progress".
  const lockedPathIds = new Set(activePath.filter(course => course.pathLocked).map(course => course.id));
  const continueLearning = (path.data?.continueLearning || []).filter(item => !lockedPathIds.has(item.id));
  const nextMilestone = roadmapStages?.find(module => module.milestone?.state !== 'COMPLETED');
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
  const pendingPlacement = onboardingService.readGuestProgress(user);
  if (pendingPlacement?.placementTestCompleted && pendingPlacement?.placementResult
      && (path.data.requiresLevel || user?.onboardingCompleted !== true)) {
    return <PlacementSyncRecovery data={pendingPlacement} user={user}
      fetchProfile={fetchProfile} updateCurrentUser={updateCurrentUser} reload={path.reload} />;
  }
  if (needsLearningPathOnboarding(user, path.data)) {
    return (
      <Navigate
        to="/onboarding/reason"
        replace
        state={{ from: location.pathname + location.search, onboardingGate: true }}
      />
    );
  }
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

  // Opens the picker: the learner keeps all recommended courses or only some of them.
  const applyRecommendedPath = () => {
    if (recommendedPath.length) setPickingPath(true);
  };

  // True when these courses are exactly the path already applied (re-applying changes nothing).
  const isActivePathSelection = (courses) => {
    const applied = new Set(activePath.map(courseIdOf));
    return applied.size > 0 && courses.length === applied.size
      && courses.every(course => applied.has(courseIdOf(course)));
  };

  const toggleRecommendedCourse = (id) => {
    setSelectedRecommendedIds(prev => (
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    ));
  };

  const toggleAllRecommendedCourses = () => {
    setSelectedRecommendedIds(
      allRecommendedSelected ? [] : recommendedPath.map(courseIdOf),
    );
  };

  const confirmPathSelection = (courses) => {
    const changingPath = activePath.length > 0;
    const chosenIds = new Set(courses.map(courseIdOf));
    const removedCourses = activePath.filter(course => !chosenIds.has(courseIdOf(course)));
    const activeTest = readActiveTest();
    const hasOpenAssessment = assessment?.status === 'IN_PROGRESS'
      || (activeTest?.kind === 'assessment' && activeTest.id === String(assessment?.revision));

    return confirm({
      title: changingPath
        ? bilingualLabel('Bạn có muốn thay đổi các khóa học đã chọn?', 'Do you want to change your selected courses?')
        : bilingualLabel('Áp dụng các khóa học đã chọn?', 'Apply the selected courses?'),
      description: changingPath
        ? bilingualLabel(
          'Tiến độ đã học của từng khóa vẫn được giữ, kể cả các khóa bị bỏ khỏi lộ trình. Điều kiện mở bài kiểm tra tổng kết sẽ được tính theo danh sách khóa mới.',
          'Your progress in each course is saved, including courses removed from the path. Eligibility for the final assessment will be based on the new course list.',
        )
        : bilingualLabel(
          'Bạn sẽ học theo thứ tự bên dưới. Khóa tiếp theo sẽ mở khi bạn hoàn thành khóa trước.',
          'You will study in the order below. Each course opens after you complete the previous one.',
        ),
      details: (
        <div className="space-y-3">
          {changingPath && hasOpenAssessment && (
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
              <BilingualText
                vi="Lượt làm bài kiểm tra tổng kết đang dở sẽ bị hủy khi bạn xác nhận. Bạn có thể bắt đầu bài kiểm tra theo lộ trình mới khi đủ điều kiện."
                en="Confirming this change will cancel your current final assessment attempt. You can take the assessment for the updated path once you meet its requirements."
              />
            </div>
          )}
          {removedCourses.length > 0 && (
            <div>
              <h3 className="mb-1 text-sm font-semibold"><BilingualText vi="Khóa bị bỏ khỏi lộ trình" en="Courses removed from the path" /></h3>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {removedCourses.map(course => <li key={courseIdOf(course)}>{titleOf(course, language)}</li>)}
              </ul>
            </div>
          )}
          <div>
            <h3 className="mb-1 text-sm font-semibold"><BilingualText vi="Thứ tự học sau khi áp dụng" en="Course order after applying" /></h3>
            <ol className="learning-path-confirm-list">
              {courses.map((course, index) => (
                <li key={courseIdOf(course)}>
                  <span>{index + 1}</span>
                  <div><strong>{titleOf(course, language)}</strong></div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ),
      confirmLabel: changingPath
        ? bilingualLabel('Xác nhận thay đổi', 'Confirm changes')
        : bilingualLabel('Áp dụng lộ trình', 'Apply path'),
      cancelLabel: changingPath
        ? bilingualLabel('Giữ lộ trình hiện tại', 'Keep current path')
        : bilingualLabel('Hủy', 'Cancel'),
      tone: 'warning',
    });
  };

  const applyChosenCourses = async (courses, fromPicker = false) => {
    if (!courses.length || isActivePathSelection(courses) || path.saving) return;
    if ((!fromPicker || activePath.length > 0) && !await confirmPathSelection(courses)) return;

    if (fromPicker) closePathPicker();
    userSelectedCourseRef.current = null;
    autoSelectedCourseRef.current = null;
    try {
      const updated = await path.applyPath(courses.map(courseIdOf));
      if (assessment?.revision != null && updated?.finalAssessment?.revision !== assessment.revision) {
        clearActiveTest('assessment', assessment.revision);
      }
    } catch (reason) {
      // Show why the server refused (e.g. a course still in progress); the page also keeps it inline.
      if (reason?.message && !isCanceledRequest(reason)) toast.error(reason.message);
      return;
    }
    revealActiveChecklist();
  };

  const applyInlineSelectedCourses = () => applyChosenCourses(selectedRecommendedCourses);

  const advanceToNextPath = async (revision, chosenCourses = []) => {
    const targetCourses = inCourseOrder(chosenCourses.length ? chosenCourses : (progression?.nextCourses || []));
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
                  {activePath.length > 0 ? <SlidersHorizontal size={16} /> : <Compass size={16} />}
                  <BilingualText
                    vi={activePath.length > 0
                      ? `Tùy chọn khóa học lộ trình (${activePath.length}/${recommendedPath.length} khóa)`
                      : `Chọn khóa học & áp dụng lộ trình (${recommendedPath.length} khóa)`}
                    en={activePath.length > 0
                      ? `Customize path courses (${activePath.length}/${recommendedPath.length})`
                      : `Choose courses & apply path (${recommendedPath.length} courses)`}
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
              onSelectCourse={selectRoadmapCourse}
              onCustomizePath={recommendedPath.length > 0 ? applyRecommendedPath : undefined}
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
                      vi="Chọn các khóa học bạn muốn đưa vào lộ trình. Bạn sẽ học lần lượt theo thứ tự: hoàn thành khóa trước để mở khóa tiếp theo."
                      en="Choose which courses to apply to your path. Courses unlock sequentially once the preceding course is completed."
                    />
                  </p>
                </div>
                <div className="learning-path-course-path-toolbar">
                  <span>
                    <BilingualText
                      vi={`Đã chọn ${selectedRecommendedCourses.length}/${recommendedPath.length} khóa học`}
                      en={`${selectedRecommendedCourses.length}/${recommendedPath.length} selected`}
                    />
                  </span>
                  <button
                    type="button"
                    className="secondary learning-path-course-path-toggle"
                    disabled={path.saving}
                    onClick={toggleAllRecommendedCourses}
                  >
                    {allRecommendedSelected
                      ? <BilingualText vi="Bỏ chọn tất cả" en="Clear all" />
                      : <BilingualText vi="Chọn tất cả" en="Select all" />}
                  </button>
                </div>
              </div>
              <ol>
                {recommendedPath.map((course) => {
                  const id = courseIdOf(course);
                  const checked = selectedRecommendedIds.includes(id);
                  const selectedOrder = checked ? selectedRecommendedCourses.indexOf(course) + 1 : null;
                  const inActivePath = activePath.some(activeCourse => courseIdOf(activeCourse) === id);
                  return (
                    <li key={id} className={checked ? 'is-selected' : 'is-off'}>
                      <label className="course-path-select-label">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={path.saving}
                          onChange={() => toggleRecommendedCourse(id)}
                        />
                        <span className="course-path-check" aria-hidden="true">
                          {checked ? <Check size={13} strokeWidth={3} /> : null}
                        </span>
                        <span className="course-path-order">{selectedOrder ?? '–'}</span>
                      </label>
                      <div>
                        <div className="course-path-meta">
                          <small>
                            {course.levelMin === course.levelMax || !course.levelMin ? course.level : `${course.levelMin}–${course.levelMax}`}
                          </small>
                          {inActivePath && (
                            <span className="course-path-active-tag">
                              <BilingualText vi="Đang trong lộ trình" en="In active path" />
                            </span>
                          )}
                        </div>
                        <strong>{titleOf(course, language)}</strong>
                        <p>{descriptionOf(course, language)}</p>
                      </div>
                      <Link
                        to={`/courses/${id}`}
                        aria-label={bilingualLabel(`Xem ${titleOf(course, 'vi')}`, `View ${titleOf(course, 'en')}`)}
                      >
                        <ChevronRight size={18} />
                      </Link>
                    </li>
                  );
                })}
              </ol>
              <div className="learning-path-course-path-actions">
                <button
                  type="button"
                  className="learning-path-apply-selected-btn"
                  disabled={path.saving || selectedRecommendedCourses.length === 0 || isActivePathSelection(selectedRecommendedCourses)}
                  onClick={applyInlineSelectedCourses}
                >
                  <Compass size={15} />
                  {isActivePathSelection(selectedRecommendedCourses) ? (
                    <BilingualText vi="Đã áp dụng lộ trình này" en="Path already applied" />
                  ) : (
                    <BilingualText
                      vi={`Áp dụng lộ trình đã chọn (${selectedRecommendedCourses.length} khóa học)`}
                      en={`Apply selected path (${selectedRecommendedCourses.length} ${selectedRecommendedCourses.length === 1 ? 'course' : 'courses'})`}
                    />
                  )}
                  <ArrowRight size={14} />
                </button>
              </div>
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
                      onClick={() => selectRoadmapCourse(course.id)}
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
                <div className="learning-path-locked-note__lead">
                  <span className="learning-path-locked-note__icon" aria-hidden="true">
                    <Lock size={15} />
                  </span>
                  <span className="learning-path-locked-note__text">
                    <BilingualText
                      vi={`Khóa học này sẽ mở khi bạn hoàn thành “${roadmapCourse.unlockAfterTitleVi || roadmapCourse.unlockAfterTitle || 'khóa học trước'}” (học hết bài và qua bài kiểm tra cuối khóa).`}
                      en={`This course opens once you complete “${roadmapCourse.unlockAfterTitle || 'the previous course'}” (all lessons and its final assessment).`}
                    />
                  </span>
                </div>
              </div>
            )}
            {roadmapCourse && !roadmapCourse.isEnrolled && (
              <div className="learning-path-locked-note learning-path-locked-note--enrollment" role="status">
                <div className="learning-path-locked-note__lead">
                  <span className="learning-path-locked-note__icon" aria-hidden="true">
                    <Lock size={15} />
                  </span>
                  <span className="learning-path-locked-note__text">
                    <BilingualText
                      vi="Bạn chưa đăng ký khóa học này. Hãy áp dụng lộ trình hoặc đăng ký khóa học để bắt đầu học."
                      en="You have not enrolled in this course yet. Apply the learning path or enroll in the course to start learning."
                    />
                  </span>
                </div>
                <div className="learning-path-locked-note__actions">
                  {recommendedPath.some(item => courseIdOf(item) === roadmapCourse.id) && (
                    <button
                      type="button"
                      className="learning-path-locked-note__apply-btn"
                      onClick={() => setPickingPath(true)}
                    >
                      <BilingualText vi="Áp dụng lộ trình" en="Apply learning path" />
                    </button>
                  )}
                  <Link
                    to={`/courses/${roadmapCourse.id}`}
                    className="learning-path-locked-note__enroll-btn"
                  >
                    <BilingualText vi="Đăng ký khóa học" en="Enroll in course" />
                  </Link>
                </div>
              </div>
            )}
            <Roadmap stages={roadmapStages} courseId={roadmapCourse?.id} course={roadmapCourse}
              language={language} onLockedClick={explainRoadmapLock} />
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
                  <button key={item.id} onClick={() => applyChosenCourses([item])} disabled={path.saving}>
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
          initialSelectedIds={activePath.map(courseIdOf)}
          appliedIds={activePath.map(courseIdOf)}
          inProgressIds={activePath.filter(c => Boolean(c.courseInProgress || (c.courseStarted && !c.courseCompleted))).map(courseIdOf)}
          completedIds={activePath.filter(c => Boolean(c.courseCompleted)).map(courseIdOf)}
          saving={path.saving}
          onConfirm={courses => applyChosenCourses(courses, true)}
          onClose={closePathPicker}
        />
      )}
    </>
  );
}

export default LearningPathPage;
