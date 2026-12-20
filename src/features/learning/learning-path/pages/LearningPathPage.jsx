/**
 * Trang lộ trình học: trình độ, gợi ý khóa học, áp dụng lộ trình, sơ đồ các chặng,
 * bài kiểm tra cuối cấp và lên cấp.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  Compass,
  FileCheck2,
  Layers,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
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
import { notifyRequiredCourse, notifyRequiredCoursesKept } from '../utils/requiredCourseNotice';
import { CourseTypeBadge, isRequiredCourse } from '@/shared/components/common/CourseTypeBadge';
import {
  LearningPathHistoryView,
  normalizeCourseLevel,
  selectLatestCompletedAssessment,
} from '../components/LearningPathHistoryView';
import { CourseCard } from '@/features/learning/course/components/CourseCard';
import { courseService } from '@/features/learning/course/api/courseService';
import { learnerService } from '@/features/learning/api/learnerService';
import { courseIdOf, inCourseOrder, lockRoadmapStages, withSequentialPathLocks } from '../utils/courseOrder';
import { calculateOnboardingProgress, resolveResumeStep, useOnboarding } from '@/features/onboarding/context/OnboardingContext';
import { isSameCourseId } from '../utils/roadmapPreview';
import { onboardingService } from '@/features/onboarding/services/onboardingService';
import { goalOption } from '@/features/learning/learning-path/constants/goalOptions';
import '@/features/learning/learning-path/styles/learning-path-simple.css';
import '@/features/learning/learning-path/styles/learning-path-dashboard.css';

/** Goal ids (travel, culture…) shown with their names. */
const goalNames = (ids, lang) => (ids || [])
  .map(id => goalOption(id))
  .filter(Boolean)
  .map(g => (lang === 'en' ? g.labelEn : g.labelVi))
  .join(', ');

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// Nhãn lý do gợi ý.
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
  const { data: onboardingData } = useOnboarding();
  const onboardingProgress = calculateOnboardingProgress(onboardingData);
  const resumeStep = resolveResumeStep(onboardingData);
  return (
    <main className="learning-path-simple-page">
      <section className="learning-path-simple-card learning-path-state">
        <div className="learning-path-state-mascot">
          <BuffaloMascot variant="thinking" size="medium" />
        </div>
        <BookOpen size={28} />
        <h1><BilingualText vi="Xác định trình độ của bạn" en="Discover your Vietnamese level" /></h1>
        <p>
          <BilingualText
            vi="Hãy chọn trình độ hiện tại hoặc hoàn thành thiết lập nhanh để nhận lộ trình học tiếng Việt phù hợp với bạn."
            en="Choose your current level or complete a quick setup to get a personalized Vietnamese learning path."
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
          <Link to={onboardingProgress.hasDraft ? resumeStep : '/onboarding/reason'}>
            {onboardingProgress.hasDraft ? (
              <BilingualText
                vi={`Tiếp tục thiết lập (${onboardingProgress.completedCount}/${onboardingProgress.totalSteps})`}
                en={`Continue setup (${onboardingProgress.completedCount}/${onboardingProgress.totalSteps})`}
              />
            ) : (
              <BilingualText vi="Xác định trình độ" en="Determine my level" />
            )}
          </Link>
          <Link to="/">
            <BilingualText vi="Về trang chủ" en="Back to homepage" />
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

// Sơ đồ các chặng của lộ trình (nhóm theo module có thể đóng/mở).
function Roadmap({ stages, courseId, course, language, onLockedClick }) {
  const isVi = language === 'vi';
  const [expandedModules, setExpandedModules] = useState({});

  const defaultOpenModuleId = useMemo(() => {
    if (!stages?.length) return null;
    const activeModule = stages.find(mod => {
      const lessons = mod.lessons || [];
      const hasActiveLesson = lessons.some(lesson => {
        const raw = lesson.state || 'LOCKED';
        const accessible = Boolean(course?.isEnrolled) && !course?.pathLocked && lesson.canAccess !== false && raw !== 'LOCKED';
        return accessible && (raw === 'IN_PROGRESS' || raw === 'AVAILABLE');
      });
      const milestoneRaw = mod.milestone?.state || 'LOCKED';
      const hasActiveMilestone = Boolean(course?.isEnrolled) && !course?.pathLocked && milestoneRaw === 'AVAILABLE';
      return hasActiveLesson || hasActiveMilestone;
    });
    return (activeModule || stages[0])?.id ?? null;
  }, [stages, course?.isEnrolled, course?.pathLocked]);

  useEffect(() => {
    if (defaultOpenModuleId == null) {
      setExpandedModules({});
      return;
    }
    setExpandedModules({ [defaultOpenModuleId]: true });
  }, [courseId, defaultOpenModuleId]);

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

  const toggleModule = (moduleId) => {
    setExpandedModules(prev => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  let runningLessonNumber = 0;

  return (
    <div className="learning-path-modules">
      {stages.map((module, modIndex) => {
        const lessons = module.lessons || [];
        const completedLessons = lessons.filter(l => (l.state || 'LOCKED') === 'COMPLETED').length;
        const milestoneStateRaw = module.milestone?.state || 'LOCKED';
        const isCourseAccessible = Boolean(course?.isEnrolled) && !course?.pathLocked;
        const allDone = lessons.length > 0
          && completedLessons === lessons.length
          && (!module.assessment || milestoneStateRaw === 'COMPLETED');
        const hasActive = isCourseAccessible && (
          lessons.some(l => ['IN_PROGRESS', 'AVAILABLE'].includes(l.state))
          || milestoneStateRaw === 'AVAILABLE'
        );
        const modStateClass = allDone ? 'is-completed' : hasActive ? 'is-active' : 'is-locked';
        const isOpen = Boolean(expandedModules[module.id]);

        const items = [
          ...lessons.map(lesson => {
            runningLessonNumber += 1;
            return { ...lesson, lessonNumber: runningLessonNumber, moduleTitle: titleOf(module, language) };
          }),
          {
            id: `milestone-${module.id}`,
            milestone: true,
            moduleTitle: titleOf(module, language),
            state: milestoneStateRaw,
            assessment: module.assessment,
          },
        ];

        return (
          <section key={module.id} className={`learning-path-module ${modStateClass} ${isOpen ? 'is-open' : ''}`}>
            <button
              type="button"
              className="learning-path-module__toggle"
              aria-expanded={isOpen}
              onClick={() => toggleModule(module.id)}
            >
              <span className="learning-path-module__badge" aria-hidden="true">
                {allDone ? <Check size={14} /> : modStateClass === 'is-locked' ? <Lock size={13} /> : modIndex + 1}
              </span>
              <span className="learning-path-module__info">
                <small>
                  {isVi ? `Học phần ${modIndex + 1}` : `Module ${modIndex + 1}`}
                  {' · '}
                  {isVi
                    ? `${completedLessons}/${lessons.length} bài học`
                    : `${completedLessons}/${lessons.length} lessons`}
                </small>
                <strong>{titleOf(module, language)}</strong>
              </span>
              <span className="learning-path-module__status-pill">
                {allDone
                  ? (isVi ? 'Hoàn thành' : 'Done')
                  : hasActive
                    ? (isVi ? 'Đang học' : 'Active')
                    : !course?.isEnrolled
                      ? (isVi ? 'Xem trước' : 'Preview')
                      : (isVi ? 'Đã khóa' : 'Locked')}
              </span>
              <span className="learning-path-module__chevron" aria-hidden="true">
                {isOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
              </span>
            </button>

            {isOpen && (
              <div className="learning-path-module__body">
                <ol>
                  {items.map(item => {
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
                        ? <Award size={17} />
                        : state === 'LOCKED'
                          ? <Lock size={14} />
                          : <Trophy size={15} />;
                    } else {
                      icon = state === 'COMPLETED'
                        ? <Check size={15} />
                        : state === 'LOCKED'
                          ? <Lock size={14} />
                          : state === 'IN_PROGRESS'
                            ? <Circle size={14} fill="currentColor" />
                            : <BookOpen size={14} />;
                    }

                    if (item.milestone) {
                      const milestone = (
                        <div className="learning-path-milestone-box">
                          <div className="learning-path-milestone-top">
                            <span className="learning-path-milestone-badge">
                              <Trophy size={13} aria-hidden="true" />
                              <BilingualText vi="Cột mốc" en="Milestone" />
                            </span>
                            {state === 'COMPLETED' && (
                              <span className="learning-path-milestone-done">
                                <Check size={13} aria-hidden="true" />
                                <BilingualText vi="Đã đạt" en="Passed" />
                              </span>
                            )}
                          </div>
                          <strong>{titleOf(item.assessment, language) || `${item.moduleTitle} · Checkpoint`}</strong>
                          <p>
                            <BilingualText
                              vi="Hoàn thành các bài học trong học phần để mở khóa đánh giá."
                              en="Complete this module's lessons to unlock its assessment."
                            />
                          </p>
                          {item.assessment && state === 'AVAILABLE' && canAccess && (
                            <span className="learning-path-milestone-cta">
                              <BilingualText vi="Làm bài đánh giá ngay" en="Take assessment now" />
                              <ChevronRight size={14} aria-hidden="true" />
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
                          <small>
                            {isVi ? `Bài ${item.lessonNumber}` : `Lesson ${item.lessonNumber}`}
                          </small>
                          {state === 'IN_PROGRESS' && (
                            <span className="learning-path-lesson-state is-in-progress">
                              <BilingualText vi="Đang học" en="In progress" />
                            </span>
                          )}
                          {state === 'COMPLETED' && (
                            <span className="learning-path-lesson-state is-completed">
                              <Check size={12} aria-hidden="true" />
                              <BilingualText vi="Hoàn thành" en="Completed" />
                            </span>
                          )}
                          {state === 'AVAILABLE' && (
                            <span className="learning-path-lesson-state is-available">
                              <BilingualText vi="Sẵn sàng" en="Available" />
                            </span>
                          )}
                        </div>
                        <strong>{titleOf(item, language)}</strong>
                        {descriptionOf(item, language) && <p>{descriptionOf(item, language)}</p>}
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
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

// Trang lộ trình học.
export function LearningPathPage() {
  const language = useTextLanguage();
  const { user, fetchProfile, updateCurrentUser } = useAuth();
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
  const exactCourseIds = useMemo(
    () => exactCourses.map(courseIdOf).filter(id => id != null),
    [exactCourses],
  );
  const exactCourseIdsKey = exactCourseIds.join(',');
  const [recommendedMetaReload, setRecommendedMetaReload] = useState(0);
  const [recommendedMeta, setRecommendedMeta] = useState({
    loading: false,
    loadedKey: '',
    error: null,
    catalogById: new Map(),
    enrollmentById: new Map(),
  });

  useEffect(() => {
    if (exactCourseIds.length === 0) {
      setRecommendedMeta({
        loading: false,
        loadedKey: '',
        error: null,
        catalogById: new Map(),
        enrollmentById: new Map(),
      });
      return undefined;
    }

    let cancelled = false;
    setRecommendedMeta(prev => ({ ...prev, loading: true, error: null }));

    Promise.all([
      courseService.list(),
      Promise.all(
        exactCourseIds.map(async (courseId) => {
          try {
            const enrollment = await courseService.enrollmentStatus(courseId);
            return [String(courseId), enrollment];
          } catch (error) {
            if (error?.status === 401) return [String(courseId), null];
            throw error;
          }
        }),
      ),
    ])
      .then(([catalogCourses, enrollmentEntries]) => {
        if (cancelled) return;
        const catalogById = new Map();
        (catalogCourses || []).forEach((course) => {
          const cid = courseIdOf(course);
          if (cid != null) catalogById.set(String(cid), course);
        });
        const enrollmentById = new Map(enrollmentEntries);
        setRecommendedMeta({
          loading: false,
          loadedKey: exactCourseIdsKey,
          error: null,
          catalogById,
          enrollmentById,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setRecommendedMeta(prev => ({
          ...prev,
          loading: false,
          error: error?.message || bilingualLabel(
            'Không thể tải trạng thái đăng ký và tiến độ khóa học.',
            'Unable to load course enrollment status and progress.',
          ),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [exactCourseIdsKey, path.data, recommendedMetaReload]);
  const nearestCourses = useMemo(
    () => inCourseOrder(recommendation.nearestCourses || []),
    [recommendation.nearestCourses],
  );
  const activePath = useMemo(
    () => withSequentialPathLocks(path.data?.activePath || []),
    [path.data?.activePath],
  );
  const activeCourseMap = useMemo(() => {
    const map = new Map();
    activePath.forEach(course => map.set(courseIdOf(course), course));
    return map;
  }, [activePath]);
  const rawRoadmapCourse = path.data?.roadmapCourse;
  const roadmapCourse = useMemo(() => {
    if (!rawRoadmapCourse) return null;
    const activeMatch = activePath.find(course => isSameCourseId(course, rawRoadmapCourse));
    if (activeMatch) return { ...rawRoadmapCourse, ...activeMatch };
    const recMatch = recommendedPath.find(course => isSameCourseId(course, rawRoadmapCourse))
      || exactCourses.find(course => isSameCourseId(course, rawRoadmapCourse));
    return recMatch ? { ...recMatch, ...rawRoadmapCourse } : rawRoadmapCourse;
  }, [activePath, recommendedPath, exactCourses, rawRoadmapCourse]);
  const roadmapStages = useMemo(
    () => (
      roadmapCourse?.pathLocked || (roadmapCourse && !roadmapCourse.isEnrolled)
        ? lockRoadmapStages(path.data?.roadmap)
        : path.data?.roadmap
    ),
    [path.data?.roadmap, roadmapCourse],
  );
  const roadmapTabCourses = useMemo(() => {
    if (activePath.length > 0) {
      if (roadmapCourse && !activePath.some(course => isSameCourseId(course, roadmapCourse))) {
        return [...activePath, roadmapCourse];
      }
      return activePath;
    }
    if (recommendedPath.length > 0) return recommendedPath;
    return exactCourses;
  }, [activePath, recommendedPath, exactCourses, roadmapCourse]);

  const userSelectedCourseRef = useRef(null);
  const autoSelectedCourseRef = useRef(null);
  useEffect(() => {
    if (userSelectedCourseRef.current != null || path.loading || path.saving || path.roadmapLoading || !roadmapCourse?.pathLocked) return;
    const firstUnlocked = activePath.find(course => !course.pathLocked && !course.courseCompleted)
      || activePath.find(course => !course.pathLocked);
    if (firstUnlocked && !isSameCourseId(firstUnlocked, roadmapCourse) && !isSameCourseId(autoSelectedCourseRef.current, firstUnlocked)) {
      autoSelectedCourseRef.current = courseIdOf(firstUnlocked);
      path.selectCourse(courseIdOf(firstUnlocked), firstUnlocked).catch(() => {});
    }
  }, [activePath, path, roadmapCourse]);

  useEffect(() => {
    if (userSelectedCourseRef.current != null || path.loading || path.saving || path.roadmapLoading || roadmapCourse) return;
    const fallbackInitial = activePath[0] || recommendedPath[0] || exactCourses[0] || null;
    const fallbackId = courseIdOf(fallbackInitial);
    if (fallbackId != null && !isSameCourseId(autoSelectedCourseRef.current, fallbackId)) {
      autoSelectedCourseRef.current = fallbackId;
      path.selectCourse(fallbackId, fallbackInitial).catch(() => {});
    }
  }, [activePath, recommendedPath, exactCourses, path, roadmapCourse]);

  const selectRoadmapCourse = (courseId, course = null) => {
    userSelectedCourseRef.current = courseId;
    return path.selectCourse(courseId, course).catch(() => {});
  };

  const roadmapSectionRef = useRef(null);
  const pendingRoadmapScrollCourseIdRef = useRef(null);
  const selectRoadmapCourseAndScroll = (courseId, course = null) => {
    pendingRoadmapScrollCourseIdRef.current = courseId;
    return selectRoadmapCourse(courseId, course);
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
  const recommendedIdsKey = useMemo(
    () => recommendedPath.map(course => String(courseIdOf(course))).join(','),
    [recommendedPath],
  );
  const activeIdsKey = useMemo(
    () => activePath.map(course => String(courseIdOf(course))).join(','),
    [activePath],
  );
  useEffect(() => {
    const recIds = recommendedPath.map(courseIdOf);
    if (!recIds.length) {
      setSelectedRecommendedIds([]);
      return;
    }
    const activeIdSet = new Set(activePath.map(course => String(courseIdOf(course))));
    const matchingActive = recIds.filter(id => activeIdSet.has(String(id)));
    // Required courses of the level are always part of the path.
    const requiredIds = recommendedPath.filter(isRequiredCourse).map(courseIdOf);
    setSelectedRecommendedIds(matchingActive.length > 0
      ? [...new Set([...matchingActive, ...requiredIds])]
      : recIds);
    // Only reset selection when the recommended or applied course ID set actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recommendedIdsKey, activeIdsKey]);

  const selectedRecommendedCourses = useMemo(
    () => recommendedPath.filter(course => selectedRecommendedIds.includes(courseIdOf(course))),
    [recommendedPath, selectedRecommendedIds],
  );
  const allRecommendedSelected = recommendedPath.length > 0
    && selectedRecommendedCourses.length === recommendedPath.length;

  const [assessmentOpen, setAssessmentOpen] = useState(false);
  const assessmentControlRef = useRef(null);

  const progress = path.data?.progress || {};
  const assessment = path.data?.finalAssessment;
  const progression = path.data?.progression;
  const trialResult = path.data?.trialResult;
  // Path courses are learned one by one; courses waiting for an earlier one are not "in progress".
  const lockedPathIds = new Set(activePath.filter(course => course.pathLocked).map(course => course.id));
  const continueLearning = (path.data?.continueLearning || []).filter(item => !lockedPathIds.has(item.id));
  const currentAccessibleCourse = activePath.find(course => !course.pathLocked && !course.courseCompleted)
    || continueLearning[0]
    || activePath.find(course => !course.pathLocked)
    || null;
  const completedCoursesCount = activePath.filter(course => Boolean(course.courseCompleted)).length;
  const verifiedCompletedLevels = useMemo(() => {
    const set = new Set();
    (progression?.completedAssessments || []).forEach(item => {
      if (item?.level) set.add(item.level);
    });
    if (
      progression?.currentLevel
      && ['READY_TO_ADVANCE', 'MAX_LEVEL_COMPLETED', 'NEXT_LEVEL_UNAVAILABLE'].includes(progression?.state)
    ) {
      set.add(progression.currentLevel);
    }
    return set;
  }, [progression]);

  const catalogPath = useMemo(() => {
    const query = new URLSearchParams();
    if (preferences?.level) query.set('level', preferences.level);
    const firstGoal = preferences?.learningGoals?.[0];
    if (firstGoal) query.set('goal', firstGoal);
    return `/courses?${query}`;
  }, [preferences]);

  const currentLevel = preferences.level || progression?.currentLevel || '';
  const [viewLevel, setViewLevel] = useState(null);
  const [historyState, setHistoryState] = useState({
    userId: null,
    loaded: false,
    loading: false,
    error: '',
    courses: [],
    catalogCourses: [],
  });
  const historyRequestIdRef = useRef(0);
  const prevUserIdRef = useRef(user?.id ?? null);
  const prevCurrentLevelRef = useRef(currentLevel);

  useEffect(() => {
    const activeUserId = user?.id ?? null;
    if (prevUserIdRef.current !== activeUserId) {
      prevUserIdRef.current = activeUserId;
      historyRequestIdRef.current += 1;
      setViewLevel(null);
      setHistoryState({
        userId: activeUserId,
        loaded: false,
        loading: false,
        error: '',
        courses: [],
        catalogCourses: [],
      });
    }
  }, [user?.id]);

  useEffect(() => {
    if (currentLevel && prevCurrentLevelRef.current !== currentLevel) {
      prevCurrentLevelRef.current = currentLevel;
      setViewLevel(currentLevel);
    }
  }, [currentLevel]);

  const activeViewLevel = viewLevel || currentLevel;
  const activeViewIndex = LEVELS.indexOf(activeViewLevel);
  const currentLevelIndex = LEVELS.indexOf(currentLevel);
  const isLowerReviewLevel = Boolean(
    activeViewLevel
    && currentLevel
    && activeViewIndex >= 0
    && currentLevelIndex > 0
    && activeViewIndex < currentLevelIndex
  );
  const isHistoricalView = Boolean(
    !assessmentOpen
    && activeViewLevel
    && currentLevel
    && activeViewLevel !== currentLevel
    && (verifiedCompletedLevels.has(activeViewLevel) || isLowerReviewLevel)
  );

  const fetchHistoricalCourses = useCallback(async () => {
    const activeUserId = user?.id ?? null;
    const reqId = historyRequestIdRef.current + 1;
    historyRequestIdRef.current = reqId;
    setHistoryState(prev => ({
      ...prev,
      userId: activeUserId,
      loading: true,
      error: '',
    }));

    const [overviewRes, myCoursesRes, catalogRes] = await Promise.allSettled([
      learnerService.getMyLearningOverview(),
      courseService.myCourses(),
      courseService.list(),
    ]);

    if (historyRequestIdRef.current !== reqId || (user?.id ?? null) !== activeUserId) {
      return;
    }

    const overviewOk = overviewRes.status === 'fulfilled';
    const myCoursesOk = myCoursesRes.status === 'fulfilled';
    if (!overviewOk && !myCoursesOk) {
      setHistoryState({
        userId: activeUserId,
        loaded: false,
        loading: false,
        error: bilingualLabel(
          'Không thể tải dữ liệu khóa học đã học. Vui lòng thử lại.',
          'Could not load enrolled course history. Please try again.'
        ),
        courses: [],
        catalogCourses: [],
      });
      return;
    }

    const overview = overviewOk ? overviewRes.value : {};
    const myCoursesRaw = myCoursesOk ? myCoursesRes.value : [];
    const catalogRaw = catalogRes.status === 'fulfilled' ? catalogRes.value : [];
    const myCoursesList = Array.isArray(myCoursesRaw) ? myCoursesRaw : (myCoursesRaw?.content || []);
    const overviewCourses = Array.isArray(overview?.enrolledCourses) ? overview.enrolledCourses : [];
    const catalogList = Array.isArray(catalogRaw) ? catalogRaw : (catalogRaw?.content || []);

    const catalogMap = new Map();
    catalogList.forEach((c) => {
      if (c?.id) catalogMap.set(String(c.id), c);
    });

    const courseMap = new Map();
    myCoursesList.forEach((c) => {
      const id = c.courseId || c.id;
      if (!id) return;
      const key = String(id);
      const cat = catalogMap.get(key);
      const progressPercentage = Number(c.progressPercentage) || 0;
      const completedLessons = Number(c.completedLessons) || 0;
      const totalLessons = Number(c.totalLessons || cat?.lessonCount || cat?.lesson_count || 0);
      const isCompleted = c.status === 'COMPLETED';
      const verifiedLevel = normalizeCourseLevel(cat) || normalizeCourseLevel(c);
      courseMap.set(key, {
        id,
        title: cat?.title || c.title,
        titleVi: cat?.titleVi || cat?.title_vi || c.titleVi || c.title,
        titleEn: cat?.titleEn || cat?.title_en || c.titleEn || c.title,
        level: verifiedLevel,
        totalLessons,
        completedLessons,
        progressPercentage,
        status: isCompleted ? 'COMPLETED' : (progressPercentage > 0 || c.lastAccessedLessonId ? 'IN_PROGRESS' : 'NOT_STARTED'),
        finalQuizPassed: c.finalQuizPassed ?? null,
      });
    });

    overviewCourses.forEach((c) => {
      const id = c.id || c.courseId;
      if (!id) return;
      const key = String(id);
      const cat = catalogMap.get(key);
      const progressPercentage = Number(c.progress || c.progressPercentage) || 0;
      const isCompleted = c.status === 'COMPLETED';
      const verifiedLevel = normalizeCourseLevel(cat) || normalizeCourseLevel(c);
      if (!courseMap.has(key)) {
        courseMap.set(key, {
          id,
          title: cat?.title || c.title,
          titleVi: cat?.titleVi || cat?.title_vi || c.titleVi || c.title,
          titleEn: cat?.titleEn || cat?.title_en || c.titleEn || c.title,
          level: verifiedLevel,
          totalLessons: Number(c.totalLessons || cat?.lessonCount || 0),
          completedLessons: Number(c.completedLessons) || 0,
          progressPercentage,
          status: isCompleted ? 'COMPLETED' : (progressPercentage > 0 || c.lastAccessedLessonId ? 'IN_PROGRESS' : 'NOT_STARTED'),
          finalQuizPassed: c.finalQuizPassed ?? null,
        });
      }
    });

    const catalogCourses = catalogList
      .filter(c => c?.id)
      .map((c) => {
        const key = String(c.id);
        const enrolled = courseMap.get(key);
        if (enrolled) {
          return { ...enrolled, isEnrolled: true };
        }
        return {
          id: c.id,
          title: c.title,
          titleVi: c.titleVi || c.title_vi || c.title,
          titleEn: c.titleEn || c.title_en || c.title,
          level: normalizeCourseLevel(c),
          totalLessons: Number(c.lessonCount || c.lesson_count || c.totalLessons || 0),
          completedLessons: 0,
          progressPercentage: 0,
          status: 'NOT_STARTED',
          finalQuizPassed: null,
          isEnrolled: false,
        };
      });

    setHistoryState({
      userId: activeUserId,
      loaded: true,
      loading: false,
      error: '',
      courses: Array.from(courseMap.values()),
      catalogCourses,
    });
  }, [user?.id]);

  useEffect(() => {
    if (!isHistoricalView) return;
    if (historyState.loaded || historyState.loading || historyState.error) return;
    fetchHistoricalCourses();
  }, [isHistoricalView, historyState.loaded, historyState.loading, historyState.error, fetchHistoricalCourses]);

  const historicalAssessment = useMemo(
    () => (isHistoricalView ? selectLatestCompletedAssessment(progression?.completedAssessments, activeViewLevel) : null),
    [isHistoricalView, progression?.completedAssessments, activeViewLevel]
  );

  const historicalCourses = useMemo(
    () => (isHistoricalView ? historyState.courses.filter(c => c.level === activeViewLevel) : []),
    [isHistoricalView, historyState.courses, activeViewLevel]
  );

  const historicalCatalogCourses = useMemo(
    () => (isHistoricalView ? historyState.catalogCourses.filter(c => c.level === activeViewLevel) : []),
    [isHistoricalView, historyState.catalogCourses, activeViewLevel]
  );

  useEffect(() => {
    const targetCourseId = pendingRoadmapScrollCourseIdRef.current;
    if (targetCourseId == null || assessmentOpen || isHistoricalView) return;
    if (!roadmapCourse || !isSameCourseId(roadmapCourse, targetCourseId)) return;
    pendingRoadmapScrollCourseIdRef.current = null;
    const prefersReducedMotion = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.requestAnimationFrame(() => {
      roadmapSectionRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }, [roadmapCourse, assessmentOpen, isHistoricalView]);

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
    const requiredCourse = recommendedPath.find(course => courseIdOf(course) === id && isRequiredCourse(course));
    if (requiredCourse) {
      notifyRequiredCourse(requiredCourse);
      return;
    }
    setSelectedRecommendedIds(prev => (
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    ));
  };

  const toggleAllRecommendedCourses = () => {
    if (allRecommendedSelected && recommendedPath.some(isRequiredCourse)) notifyRequiredCoursesKept();
    setSelectedRecommendedIds(
      allRecommendedSelected
        ? recommendedPath.filter(isRequiredCourse).map(courseIdOf)
        : recommendedPath.map(courseIdOf),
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

  const focusNextLevelPanel = () => {
    const target = document.getElementById('learning-path-next-path');
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const triggerAssessmentStart = () => {
    if (assessmentControlRef.current?.start) {
      assessmentControlRef.current.start();
    } else {
      document.getElementById('path-final-heading')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const isVi = language === 'vi';
  const heroLevels = progression?.levels?.length ? progression.levels : LEVELS;
  const canTakeAssessment = Boolean(
    assessment
    && path.data.pathStatus !== 'NOT_STARTED'
    && ['AVAILABLE', 'IN_PROGRESS', 'NEEDS_REVIEW'].includes(assessment.status)
  );
  const canAdvanceNextLevel = Boolean(
    progression?.canAdvance
    && progression?.nextCourses?.length > 0
    && progression?.nextLevel
  );
  const assessmentInHeroAction = canTakeAssessment && !canAdvanceNextLevel;
  const isMaxLevelDone = progression?.state === 'MAX_LEVEL_COMPLETED';
  const isNextLevelUnavailable = progression?.state === 'NEXT_LEVEL_UNAVAILABLE';
  const overallProgressPct = Math.min(100, Math.max(0, Number(progress.percentage) || 0));
  const pathFullyCompleted = isMaxLevelDone || isNextLevelUnavailable || canAdvanceNextLevel;

  return (
    <>
      <main className={`learning-path-simple-page ${assessmentOpen ? 'is-assessment-open' : ''}`}>
        <div className="learning-path-dashboard-shell">
          {!assessmentOpen && path.error && (
            <div className="learning-path-inline-error" role="alert">{path.error}</div>
          )}

          {/* 1. Page Heading & Customize Action */}
          {!assessmentOpen && (
            <header className="learning-path-page-topbar">
              <div>
                <span className="learning-path-simple-kicker">
                  <Sparkles size={12} aria-hidden="true" />
                  <BilingualText vi="Lộ trình học cá nhân hóa" en="Personalized Learning Path" />
                </span>
                <h1>
                  <BilingualText vi="Hành trình tiếng Việt của bạn" en="Your Vietnamese Journey" />
                </h1>
              </div>
              {recommendedPath.length > 0 && (
                <button
                  type="button"
                  className="learning-path-customize-btn"
                  disabled={path.saving}
                  onClick={applyRecommendedPath}
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <BilingualText vi="Tùy chỉnh lộ trình" en="Customize path" />
                </button>
              )}
            </header>
          )}

          {/* 2. Personalized Learning Hero */}
          {!assessmentOpen && (
            <section className="learning-path-hero-card" aria-label={bilingualLabel('Tổng quan lộ trình', 'Learning path overview')}>
              <div className="learning-path-hero-card__top">
                <div className="learning-path-hero-card__copy">
                  <p className="learning-path-hero-card__desc">
                    {isVi
                      ? 'Theo dõi tiến độ thực tế, hoàn thành từng khóa học theo thứ tự và mở khóa cấp độ CEFR tiếp theo.'
                      : 'Track real progress, complete courses in sequence, and unlock your next CEFR proficiency level.'}
                  </p>

                  <div className="learning-path-hero-chips">
                    <span className="learning-path-hero-chip is-level">
                      <TrendingUp size={13} aria-hidden="true" />
                      <strong>{currentLevel || '—'}</strong>
                    </span>
                    <span className="learning-path-hero-chip">
                      <Target size={13} aria-hidden="true" />
                      <span>{goalNames(preferences.learningGoals, language) || (isVi ? 'Chưa đặt mục tiêu' : 'No goal set')}</span>
                    </span>
                    <span className="learning-path-hero-chip">
                      <Clock size={13} aria-hidden="true" />
                      <span>
                        {preferences.dailyStudyMinutes
                          ? (isVi ? `${preferences.dailyStudyMinutes} phút/ngày` : `${preferences.dailyStudyMinutes} mins/day`)
                          : (isVi ? 'Chưa đặt lịch học' : 'Daily goal not set')}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="learning-path-hero-card__mascot" aria-hidden="true">
                  <BuffaloMascot variant="welcome" size="medium" />
                </div>
              </div>

              {/* Horizontal CEFR Progression Indicator (A1 -> C2, each label once) */}
              <ol
                className="learning-path-hero-levels"
                aria-label={bilingualLabel('Tiến trình cấp độ A1 đến C2', 'CEFR level progression A1 to C2')}
              >
                {heroLevels.map((lvl, idx) => {
                  const isCurrent = lvl === currentLevel;
                  const isCompleted = verifiedCompletedLevels.has(lvl);
                  const currentIdx = heroLevels.indexOf(currentLevel);
                  const isReviewable = !isCurrent && !isCompleted && currentIdx > 0 && idx < currentIdx;
                  const isSelected = lvl === activeViewLevel;
                  const canSelect = isCurrent || isCompleted || isReviewable;

                  const stateCls = isCompleted
                    ? 'is-completed'
                    : isCurrent
                      ? 'is-current'
                      : isReviewable
                        ? 'is-review'
                        : 'is-locked';

                  const icon = isCompleted
                    ? <CheckCircle2 size={14} />
                    : isCurrent || isReviewable
                      ? <BookOpen size={14} />
                      : <Lock size={13} />;

                  const statusText = isCompleted
                    ? (isVi ? 'Hoàn thành' : 'Completed')
                    : isCurrent
                      ? (isVi ? 'Đang học' : 'Current level')
                      : isReviewable
                        ? (isVi ? 'Ôn tập' : 'Review')
                        : (isVi ? 'Chưa mở khóa' : 'Locked');

                  return (
                    <li
                      key={lvl}
                      className={`learning-path-hero-level ${stateCls} ${isSelected ? 'is-selected' : ''} ${canSelect ? 'is-clickable' : ''}`}
                    >
                      {canSelect ? (
                        <button
                          type="button"
                          className="learning-path-hero-level__btn"
                          aria-pressed={isSelected}
                          onClick={() => setViewLevel(lvl)}
                          title={
                            isCurrent
                              ? bilingualLabel(`Lộ trình hiện tại (${lvl})`, `Current level (${lvl})`)
                              : isCompleted
                                ? bilingualLabel(`Xem lại trình độ đã hoàn thành (${lvl})`, `Review completed level (${lvl})`)
                                : bilingualLabel(`Ôn tập kiến thức trình độ ${lvl}`, `Review level ${lvl} materials`)
                          }
                        >
                          <span className="learning-path-hero-level__top">
                            <span className="learning-path-hero-level__dot" aria-hidden="true">{icon}</span>
                            <strong>{lvl}</strong>
                          </span>
                          <span className="learning-path-hero-level__label">{statusText}</span>
                        </button>
                      ) : (
                        <div className="learning-path-hero-level__static" aria-disabled="true">
                          <span className="learning-path-hero-level__top">
                            <span className="learning-path-hero-level__dot" aria-hidden="true">{icon}</span>
                            <strong>{lvl}</strong>
                          </span>
                          <span className="learning-path-hero-level__label">{statusText}</span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>

              {isHistoricalView && (
                <div className="learning-path-hero-viewing-bar" role="status">
                  <span className="learning-path-hero-viewing-bar__badge">
                    <BilingualText
                      vi={`Đang xem: ${activeViewLevel}`}
                      en={`Viewing: ${activeViewLevel}`}
                    />
                  </span>
                  <button
                    type="button"
                    className="learning-path-hero-viewing-bar__back"
                    onClick={() => setViewLevel(currentLevel)}
                  >
                    <BilingualText
                      vi={`Quay về ${currentLevel}`}
                      en={`Back to ${currentLevel}`}
                    />
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Read-only Historical Level Review */}
          {!assessmentOpen && isHistoricalView && (
            <LearningPathHistoryView
              viewLevel={activeViewLevel}
              currentLevel={currentLevel}
              isCompletedLevel={verifiedCompletedLevels.has(activeViewLevel)}
              completedAssessment={historicalAssessment}
              courses={historicalCourses}
              catalogCourses={historicalCatalogCourses}
              loading={historyState.loading}
              error={historyState.error}
              onRetryFetch={fetchHistoricalCourses}
              onReturnToCurrent={() => setViewLevel(currentLevel)}
              language={language}
            />
          )}

          {/* 3. Three Equal-Width Progress Statistic Cards */}
          {!assessmentOpen && !isHistoricalView && (
            <section className="learning-path-kpi-grid" aria-label={bilingualLabel('Thống kê tiến độ lộ trình', 'Learning path progress statistics')}>
              <article className="learning-path-kpi-card">
                <div className="learning-path-kpi-card__head">
                  <span className={`learning-path-kpi-card__icon ${pathFullyCompleted ? 'is-green' : 'is-orange'}`} aria-hidden="true">
                    <TrendingUp size={17} />
                  </span>
                  <span className="learning-path-kpi-card__label">
                    <BilingualText vi="Tiến độ lộ trình" en="Path progress" />
                  </span>
                </div>
                <strong className="learning-path-kpi-card__value">{overallProgressPct}%</strong>
                <div className="learning-path-kpi-card__bar">
                  <span className={pathFullyCompleted ? 'is-done' : ''} style={{ width: `${overallProgressPct}%` }} />
                </div>
              </article>

              <article className="learning-path-kpi-card">
                <div className="learning-path-kpi-card__head">
                  <span className={`learning-path-kpi-card__icon ${activePath.length > 0 && completedCoursesCount === activePath.length ? 'is-green' : 'is-orange'}`} aria-hidden="true">
                    <Layers size={17} />
                  </span>
                  <span className="learning-path-kpi-card__label">
                    <BilingualText vi="Khóa học hoàn thành" en="Completed courses" />
                  </span>
                </div>
                <strong className="learning-path-kpi-card__value">
                  {completedCoursesCount}/{activePath.length}
                </strong>
                <span className="learning-path-kpi-card__sub">
                  {isVi
                    ? (activePath.length ? 'Khóa học trong lộ trình hiện tại' : 'Chưa áp dụng lộ trình')
                    : (activePath.length ? 'Courses in active path' : 'No active path yet')}
                </span>
              </article>

              <article className="learning-path-kpi-card">
                <div className="learning-path-kpi-card__head">
                  <span className={`learning-path-kpi-card__icon ${(progress.totalLessons || 0) > 0 && progress.completedLessons === progress.totalLessons ? 'is-green' : 'is-slate'}`} aria-hidden="true">
                    <BookOpen size={17} />
                  </span>
                  <span className="learning-path-kpi-card__label">
                    <BilingualText vi="Bài học hoàn thành" en="Completed lessons" />
                  </span>
                </div>
                <strong className="learning-path-kpi-card__value">
                  {progress.completedLessons || 0}/{progress.totalLessons || 0}
                </strong>
                <span className="learning-path-kpi-card__sub">
                  {isVi ? 'Bài học đã hoàn thành thực tế' : 'Real lessons completed'}
                </span>
              </article>
            </section>
          )}

          {!assessmentOpen && trialResult && (
            <div className="learning-path-trial-strip" role="status">
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>
                <BilingualText
                  vi={`Kết quả học thử đã lưu · ${trialResult.correctAnswers}/${trialResult.totalQuestions} câu đúng`}
                  en={`Saved trial course result · ${trialResult.correctAnswers}/${trialResult.totalQuestions} correct`}
                />
              </span>
            </div>
          )}

          {/* 4. Contextual Next-Action Card (hidden when initial recommendedPath selector is shown) */}
          {!assessmentOpen && !isHistoricalView && (activePath.length > 0 || recommendedPath.length === 0) && (
            <section className="learning-path-action-card" aria-label={bilingualLabel('Bước tiếp theo', 'Next action')}>
              {activePath.length === 0 ? (
                <div className="learning-path-action-card__inner">
                  <div className="learning-path-action-card__copy">
                    <span className="learning-path-action-kicker">
                      <Compass size={13} aria-hidden="true" />
                      <BilingualText vi="Bắt đầu lộ trình" en="Get started" />
                    </span>
                    <h2>
                      <BilingualText
                        vi={`Lộ trình đề xuất cho trình độ ${currentLevel || 'của bạn'}`}
                        en={`Recommended learning path for ${currentLevel || 'your level'}`}
                      />
                    </h2>
                    <p>
                      <BilingualText
                        vi="Khám phá danh mục khóa học để chọn khóa học phù hợp với trình độ hiện tại của bạn."
                        en="Browse the Course Catalog to pick a course that matches your current level."
                      />
                    </p>
                  </div>
                  <div className="learning-path-action-card__cta-wrap">
                    <Link className="learning-path-primary-cta" to={catalogPath}>
                      <BilingualText vi="Mở Course Catalog" en="Open Course Catalog" />
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : canAdvanceNextLevel ? (
                <div className="learning-path-action-card__inner is-success">
                  <div className="learning-path-action-card__copy">
                    <span className="learning-path-action-kicker is-green">
                      <Trophy size={13} aria-hidden="true" />
                      <BilingualText vi={`Đã mở khóa cấp ${progression.nextLevel}`} en={`${progression.nextLevel} unlocked`} />
                    </span>
                    <h2>
                      <BilingualText
                        vi={assessment?.score != null
                          ? `Chúc mừng! Bạn đã đạt ${assessment.score}% và hoàn thành trình độ ${currentLevel}`
                          : `Chúc mừng! Bạn đã hoàn thành lộ trình ${currentLevel}`}
                        en={assessment?.score != null
                          ? `Congratulations! You scored ${assessment.score}% and completed ${currentLevel}`
                          : `Congratulations! You completed your ${currentLevel} learning path`}
                      />
                    </h2>
                    <p>
                      <BilingualText
                        vi={`Xem và chọn các khóa học ${progression.nextLevel} phù hợp bên dưới để bắt đầu hành trình cấp độ mới.`}
                        en={`Review and select your ${progression.nextLevel} courses below to start the next level.`}
                      />
                    </p>
                  </div>
                  <div className="learning-path-action-card__cta-wrap">
                    <button
                      type="button"
                      className="learning-path-primary-cta is-green"
                      onClick={focusNextLevelPanel}
                    >
                      <Trophy size={16} aria-hidden="true" />
                      <BilingualText vi={`Xem lộ trình ${progression.nextLevel}`} en={`View next learning path`} />
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : assessmentInHeroAction ? (
                <div className="learning-path-action-card__inner is-assessment">
                  <div className="learning-path-action-card__copy">
                    <span className="learning-path-action-kicker is-orange">
                      <Award size={13} aria-hidden="true" />
                      <BilingualText
                        vi={assessment.status === 'NEEDS_REVIEW' ? 'Chưa đạt bài tổng kết' : 'Sẵn sàng làm bài tổng kết'}
                        en={assessment.status === 'NEEDS_REVIEW' ? 'Needs more practice' : 'Final assessment unlocked'}
                      />
                    </span>
                    <h2>
                      <BilingualText
                        vi={assessment.status === 'NEEDS_REVIEW' && assessment.score != null
                          ? `Kết quả gần nhất: ${assessment.score}% (cần ${assessment.passingScore}%)`
                          : assessment.nextLevel
                            ? `Hoàn thành tất cả khóa học ${currentLevel} — Làm bài tổng kết để lên ${assessment.nextLevel}`
                            : `Hoàn thành tất cả khóa học ${currentLevel} — Làm bài kiểm tra tổng kết`}
                        en={assessment.status === 'NEEDS_REVIEW' && assessment.score != null
                          ? `Latest score: ${assessment.score}% (${assessment.passingScore}% required)`
                          : assessment.nextLevel
                            ? `All ${currentLevel} courses completed — Take the final assessment to unlock ${assessment.nextLevel}`
                            : `All ${currentLevel} courses completed — Take the final assessment`}
                      />
                    </h2>
                    <p>
                      <ShieldCheck size={14} className="inline-icon" aria-hidden="true" />{' '}
                      <BilingualText
                        vi={assessment.status === 'NEEDS_REVIEW'
                          ? 'Ôn lại các nội dung gợi ý ở cột bên phải rồi làm lại bài kiểm tra.'
                          : `Điểm đạt yêu cầu: ${assessment.passingScore}% để xác nhận hoàn thành ${currentLevel}${assessment.nextLevel ? ` và mở khóa ${assessment.nextLevel}` : ''}.`}
                        en={assessment.status === 'NEEDS_REVIEW'
                          ? 'Review the suggested topics in the right panel, then retake the assessment.'
                          : `Score at least ${assessment.passingScore}% to complete ${currentLevel}${assessment.nextLevel ? ` and unlock ${assessment.nextLevel}` : ''}.`}
                      />
                    </p>
                  </div>
                  <div className="learning-path-action-card__cta-wrap">
                    <button
                      type="button"
                      className="learning-path-primary-cta"
                      disabled={path.saving}
                      onClick={triggerAssessmentStart}
                    >
                      <Award size={16} aria-hidden="true" />
                      <BilingualText
                        vi={assessment.status === 'NEEDS_REVIEW'
                          ? 'Làm lại bài kiểm tra'
                          : assessment.status === 'IN_PROGRESS'
                            ? 'Tiếp tục bài kiểm tra'
                            : 'Bắt đầu bài kiểm tra'}
                        en={assessment.status === 'NEEDS_REVIEW'
                          ? 'Retake assessment'
                          : assessment.status === 'IN_PROGRESS'
                            ? 'Resume assessment'
                            : 'Start final assessment'}
                      />
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : isMaxLevelDone || isNextLevelUnavailable ? (
                <div className="learning-path-action-card__inner is-success">
                  <div className="learning-path-action-card__copy">
                    <span className="learning-path-action-kicker is-green">
                      <Trophy size={13} aria-hidden="true" />
                      <BilingualText
                        vi={isMaxLevelDone ? 'Hoàn thành cấp độ cao nhất' : `Hoàn thành lộ trình ${currentLevel}`}
                        en={isMaxLevelDone ? 'Highest level achieved' : `${currentLevel} path completed`}
                      />
                    </span>
                    <h2>
                      <BilingualText
                        vi={isMaxLevelDone
                          ? 'Chúc mừng bạn đã hoàn thành lộ trình tiếng Việt C2!'
                          : `Bạn đã hoàn thành toàn bộ khóa học ${currentLevel}`}
                        en={isMaxLevelDone
                          ? 'Congratulations on completing the C2 Vietnamese path!'
                          : `You completed all courses in your ${currentLevel} path`}
                      />
                    </h2>
                    <p>
                      <BilingualText
                        vi="Khám phá thêm khóa học hoặc tiếp tục luyện tập cùng AI Tutor."
                        en="Explore more courses in the catalog or keep practicing with AI Tutor."
                      />
                    </p>
                  </div>
                  <div className="learning-path-action-card__cta-wrap">
                    <Link className="learning-path-primary-cta" to={catalogPath}>
                      <BilingualText vi="Mở Course Catalog" en="Open Course Catalog" />
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : currentAccessibleCourse ? (
                <div className="learning-path-action-card__inner">
                  <div className="learning-path-action-card__copy">
                    <span className="learning-path-action-kicker is-orange">
                      <Play size={12} fill="currentColor" aria-hidden="true" />
                      <BilingualText vi="Tiếp tục học" en="Continue learning" />
                    </span>
                    <h2>{titleOf(currentAccessibleCourse, language)}</h2>
                    <p>
                      {currentAccessibleCourse.nextLesson
                        ? (isVi
                          ? `Bài tiếp theo: ${titleOf(currentAccessibleCourse.nextLesson, 'vi')}`
                          : `Next lesson: ${titleOf(currentAccessibleCourse.nextLesson, 'en')}`)
                        : (isVi
                          ? `${currentAccessibleCourse.completedLessons || 0}/${currentAccessibleCourse.totalLessons || 0} bài học đã hoàn thành`
                          : `${currentAccessibleCourse.completedLessons || 0}/${currentAccessibleCourse.totalLessons || 0} lessons completed`)}
                    </p>
                    <div className="learning-path-action-progress">
                      <div className="learning-path-action-progress__bar">
                        <span style={{ width: `${currentAccessibleCourse.progressPercentage || 0}%` }} />
                      </div>
                      <strong>{currentAccessibleCourse.progressPercentage || 0}%</strong>
                    </div>
                  </div>
                  <div className="learning-path-action-card__cta-wrap">
                    {currentAccessibleCourse.finalQuizId != null
                      && currentAccessibleCourse.allLessonsCompleted
                      && !currentAccessibleCourse.finalQuizPassed ? (
                        <Link className="learning-path-primary-cta" to={`/quizzes/${currentAccessibleCourse.finalQuizId}`}>
                          <FileCheck2 size={16} aria-hidden="true" />
                          <BilingualText vi="Làm quiz cuối khóa" en="Take course quiz" />
                          <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      ) : currentAccessibleCourse.nextLesson ? (
                        <Link
                          className="learning-path-primary-cta"
                          to={`/courses/${currentAccessibleCourse.id}/lessons/${currentAccessibleCourse.nextLesson.id}`}
                        >
                          <Play size={15} fill="currentColor" aria-hidden="true" />
                          <BilingualText vi="Tiếp tục học" en="Continue learning" />
                          <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      ) : (
                        <Link className="learning-path-primary-cta" to={`/courses/${currentAccessibleCourse.id}`}>
                          <BilingualText vi="Mở khóa học" en="Open course" />
                          <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      )}
                  </div>
                </div>
              ) : null}
            </section>
          )}

          {/* 5. Unified Progress, Assessment & Next-Level Container */}
          {!isHistoricalView && (
            <section
              className={`learning-path-unified-card ${assessmentOpen ? 'is-assessment-open' : ''}`}
              aria-labelledby={!assessmentOpen ? 'learning-path-unified-heading' : undefined}
            >
            {!assessmentOpen && (
              <header className="learning-path-unified-card__header">
                <h2 id="learning-path-unified-heading">
                  {activePath.length === 0 ? (
                    <BilingualText
                      vi={currentLevel ? `Lộ trình đề xuất cho trình độ ${currentLevel}` : 'Lộ trình đề xuất'}
                      en={currentLevel ? `Recommended learning path for ${currentLevel}` : 'Recommended learning path'}
                    />
                  ) : (
                    <BilingualText
                      vi={currentLevel ? `Tiến độ và đánh giá lộ trình ${currentLevel}` : 'Tiến độ và đánh giá lộ trình'}
                      en={currentLevel ? `${currentLevel} Learning Path Progress & Assessment` : 'Learning Path Progress & Assessment'}
                    />
                  )}
                </h2>
              </header>
            )}

            {/* 5a. Active or Recommended Course Sequence */}
            {!assessmentOpen && (
              activePath.length > 0 ? (
                <NextLevelProgressionCard
                  progression={progression}
                  activePath={activePath}
                  roadmapCourseId={courseIdOf(roadmapCourse)}
                  roadmapLoading={path.roadmapLoading}
                  selectingCourseId={path.selectingCourseId}
                  language={language}
                  saving={path.saving}
                  section="checklist"
                  catalogPath={catalogPath}
                  onSelectCourse={selectRoadmapCourseAndScroll}
                />
              ) : recommendedPath.length > 0 ? (
                <section className="learning-path-course-path" aria-labelledby="recommended-sequence-heading">
                <div className="learning-path-section-heading">
                  <div>
                    <p id="recommended-sequence-heading">
                      <BilingualText
                        vi="Chọn các khóa học bạn muốn đưa vào lộ trình. Khóa có nhãn Bắt buộc luôn nằm trong lộ trình. Bạn sẽ học lần lượt theo thứ tự: hoàn thành khóa trước để mở khóa tiếp theo."
                        en="Choose which courses to include in your path. Courses marked Required always stay in it. Courses unlock sequentially once the preceding course is completed."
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
                    const required = isRequiredCourse(course);
                    const checked = required || selectedRecommendedIds.includes(id);
                    const selectedOrder = checked ? selectedRecommendedCourses.indexOf(course) + 1 : null;
                    const isPreviewingRoadmap = isSameCourseId(roadmapCourse, id);
                    const isLoadingThisRoadmap = path.roadmapLoading && isSameCourseId(path.selectingCourseId, id);
                    return (
                      <li key={id} className={checked ? 'is-selected' : 'is-off'}>
                        <label className="course-path-select-label">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={path.saving}
                            aria-disabled={path.saving || required}
                            title={required ? bilingualLabel('Khóa bắt buộc của cấp độ, luôn có trong lộ trình.', 'Required course of this level; it always stays in your path.') : undefined}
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
                            <CourseTypeBadge course={course} />
                          </div>
                          <strong>{titleOf(course, language)}</strong>
                          {descriptionOf(course, language) && <p>{descriptionOf(course, language)}</p>}
                        </div>
                        <div className="course-path-row-actions">
                          <button
                            type="button"
                            className={`active-course-focus-btn secondary ${isPreviewingRoadmap ? 'is-active' : ''}`}
                            disabled={path.saving || isLoadingThisRoadmap || isPreviewingRoadmap}
                            aria-pressed={isPreviewingRoadmap}
                            onClick={() => selectRoadmapCourseAndScroll(id, course)}
                          >
                            <BilingualText
                              vi={isLoadingThisRoadmap ? 'Đang tải...' : isPreviewingRoadmap ? 'Đang xem roadmap' : 'Xem roadmap'}
                              en={isLoadingThisRoadmap ? 'Loading...' : isPreviewingRoadmap ? 'Viewing roadmap' : 'View roadmap'}
                            />
                          </button>
                          <Link
                            className="active-course-go-link"
                            to={`/courses/${id}`}
                            aria-label={bilingualLabel(`Xem chi tiết ${titleOf(course, 'vi')}`, `View details for ${titleOf(course, 'en')}`)}
                          >
                            <BilingualText vi="Chi tiết" en="Details" />
                            <ChevronRight size={14} />
                          </Link>
                        </div>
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
                    <Compass size={15} aria-hidden="true" />
                    <BilingualText
                      vi={`Áp dụng lộ trình (${selectedRecommendedCourses.length} khóa học)`}
                      en={`Apply learning path (${selectedRecommendedCourses.length} ${selectedRecommendedCourses.length === 1 ? 'course' : 'courses'})`}
                    />
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
                </section>
              ) : null
            )}

            {!assessmentOpen && (activePath.length > 0 || recommendedPath.length > 0) && assessment && path.data.pathStatus !== 'NOT_STARTED' && (
              <hr className="learning-path-unified-divider" />
            )}

            {/* 5b. Final Assessment Summary (stays mounted during attempt/result) */}
            {assessment && path.data.pathStatus !== 'NOT_STARTED' && (
              <PathFinalAssessment
                key={assessment.revision}
                assessment={assessment}
                currentLevel={currentLevel}
                updatePath={path.updatePath}
                onAdvance={advanceToNextPath}
                onAttemptOpenChange={setAssessmentOpen}
                startTriggerRef={assessmentControlRef}
                hidePrimaryCta={assessmentInHeroAction || canAdvanceNextLevel}
              />
            )}

            {!assessmentOpen && progression && (
              <>
                <hr className="learning-path-unified-divider" />
                {/* 5c. Compact Next-Level Preview / Unlock Block */}
                <NextLevelProgressionCard
                  progression={progression}
                  activePath={activePath}
                  roadmapCourseId={courseIdOf(roadmapCourse)}
                  roadmapLoading={path.roadmapLoading}
                  selectingCourseId={path.selectingCourseId}
                  language={language}
                  saving={path.saving}
                  section="next-level"
                  catalogPath={catalogPath}
                  onSelectCourse={selectRoadmapCourseAndScroll}
                  onAdvance={advanceToNextPath}
                />
              </>
            )}
            </section>
          )}

          {/* 6. Detailed Lesson Roadmap (full-width) */}
          {!assessmentOpen && !isHistoricalView && (
            <div className="learning-path-detail-grid is-single-column">
              <div className="learning-path-main-column">
                <section
                  ref={roadmapSectionRef}
                  className="learning-path-roadmap"
                  aria-labelledby="learning-path-roadmap-heading"
                  aria-busy={path.roadmapLoading}
                >
                  <div className="learning-path-section-heading">
                    <div>
                      <h2 id="learning-path-roadmap-heading">
                        <BilingualText vi="Lộ trình bài học chi tiết" en="Detailed Lesson Roadmap" />
                      </h2>
                      <p>
                        {roadmapCourse
                          ? titleOf(roadmapCourse, language)
                          : <BilingualText vi="Chưa có khóa học được chọn" en="No course selected" />}
                        {(path.data?.roadmapPreview || (roadmapCourse && !roadmapCourse.isEnrolled)) && <> · <BilingualText vi="Bản xem trước" en="Preview" /></>}
                      </p>
                    </div>
                    {roadmapCourse && (
                      <Link to={`/courses/${courseIdOf(roadmapCourse)}`}>
                        <BilingualText vi="Chi tiết khóa học" en="Course details" />
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    )}
                  </div>

                  {roadmapTabCourses.length > 1 && (
                    <div className="learning-path-roadmap-tabs" role="tablist" aria-label={bilingualLabel('Chọn khóa học trong lộ trình', 'Choose a course on your path')}>
                      {roadmapTabCourses.map((course, index) => {
                        const tabId = courseIdOf(course);
                        const selected = isSameCourseId(roadmapCourse, tabId);
                        const loadingThisTab = path.roadmapLoading && isSameCourseId(path.selectingCourseId, tabId);
                        const isPreviewTab = activePath.length === 0 || !course.isEnrolled;
                        return (
                          <button
                            key={tabId}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            className={`roadmap-course-tab ${selected ? 'is-selected' : ''} ${course.courseCompleted ? 'is-done' : ''} ${course.pathLocked ? 'is-locked' : ''}`}
                            disabled={path.saving || loadingThisTab || selected}
                            onClick={() => selectRoadmapCourse(tabId, course)}
                            title={course.pathLocked
                              ? bilingualLabel('Mở khi hoàn thành khóa học trước', 'Opens after the previous course')
                              : isPreviewTab
                                ? bilingualLabel('Xem trước lộ trình bài học', 'Preview lesson roadmap')
                                : undefined}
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
                            vi={activePath.length === 0
                              ? 'Bạn đang xem trước lộ trình bài học. Áp dụng lộ trình đã chọn để bắt đầu học.'
                              : 'Bạn chưa đăng ký khóa học này. Hãy áp dụng lộ trình hoặc đăng ký khóa học để bắt đầu học.'}
                            en={activePath.length === 0
                              ? 'You are previewing this course roadmap. Apply your selected learning path to start learning.'
                              : 'You have not enrolled in this course yet. Apply the learning path or enroll in the course to start learning.'}
                          />
                        </span>
                      </div>
                      {activePath.length > 0 && (
                        <div className="learning-path-locked-note__actions">
                          {recommendedPath.some(item => isSameCourseId(item, roadmapCourse)) && (
                            <button
                              type="button"
                              className="learning-path-locked-note__apply-btn"
                              onClick={() => setPickingPath(true)}
                            >
                              <BilingualText vi="Áp dụng lộ trình" en="Apply learning path" />
                            </button>
                          )}
                          <Link
                            to={`/courses/${courseIdOf(roadmapCourse)}`}
                            className="learning-path-locked-note__enroll-btn"
                          >
                            <BilingualText vi="Đăng ký khóa học" en="Enroll in course" />
                          </Link>
                        </div>
                      )}
                    </div>
                  )}

                  <Roadmap
                    stages={roadmapStages}
                    courseId={courseIdOf(roadmapCourse)}
                    course={roadmapCourse}
                    language={language}
                    onLockedClick={explainRoadmapLock}
                  />
                </section>
              </div>
            </div>
          )}

          {/* 7. Recommended Courses for Current Proficiency Level */}
          {!assessmentOpen && !isHistoricalView && exactCourses.length > 0 && (
            <section className="learning-path-courses" aria-labelledby="learning-path-recommended-heading">
              <div className="learning-path-section-heading">
                <div>
                  <h2 id="learning-path-recommended-heading">
                    <BilingualText
                      vi={currentLevel ? `Các khóa học gợi ý trong lộ trình ${currentLevel}` : 'Các khóa học gợi ý trong lộ trình'}
                      en={currentLevel ? `Recommended courses for ${currentLevel}` : 'Recommended courses for your path'}
                    />
                  </h2>
                  <p>
                    <BilingualText
                      vi={currentLevel
                        ? `Các khóa học phù hợp với trình độ ${currentLevel} và mục tiêu học tập của bạn.`
                        : 'Các khóa học phù hợp với trình độ hiện tại và mục tiêu học tập của bạn.'}
                      en={currentLevel
                        ? `Published courses aligned with your ${currentLevel} proficiency level and goals.`
                        : 'Published courses aligned with your current proficiency level and goals.'}
                    />
                  </p>
                </div>
                <Link to={catalogPath}>
                  <BilingualText vi="Mở Course Catalog" en="Open Course Catalog" />
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              {recommendedMeta.error ? (
                <div className="learning-path-empty-state" role="alert" style={{ padding: '20px', borderRadius: '14px', border: '1px solid #FECACA', background: '#FEF2F2', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <span style={{ color: '#991B1B', fontSize: '13.5px', fontWeight: 600 }}>
                    {recommendedMeta.error}
                  </span>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => setRecommendedMetaReload(value => value + 1)}
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                    <BilingualText vi="Thử lại" en="Retry" />
                  </button>
                </div>
              ) : recommendedMeta.loading || recommendedMeta.loadedKey !== exactCourseIdsKey ? (
                <div role="status" aria-live="polite" style={{ padding: '24px 16px', textAlign: 'center', color: '#64748B', fontSize: '13.5px', fontWeight: 600 }}>
                  <BilingualText
                    vi="Đang tải trạng thái đăng ký và tiến độ khóa học…"
                    en="Loading course enrollment status and progress…"
                  />
                </div>
              ) : (
                <div className="learning-path-recommended-grid">
                  {exactCourses.map((item) => {
                    const itemCourseId = courseIdOf(item);
                    const idKey = String(itemCourseId);
                    const catalogMatch = recommendedMeta.catalogById.get(idKey);
                    const realEnrollment = recommendedMeta.enrollmentById.get(idKey) ?? null;
                    const activeMatch = activeCourseMap.get(itemCourseId);

                    const totalLessons =
                      catalogMatch?.totalLessons
                      ?? catalogMatch?.lessonCount
                      ?? realEnrollment?.totalLessons
                      ?? activeMatch?.totalLessons
                      ?? item.totalLessons
                      ?? item.lessonCount
                      ?? 0;

                    const hydratedCourse = {
                      ...item,
                      ...(catalogMatch || {}),
                      id: itemCourseId,
                      totalLessons,
                      lessonCount: totalLessons,
                      thumbnailUrl: item.thumbnailUrl ?? catalogMatch?.thumbnailUrl,
                      coverImage: item.coverImage ?? catalogMatch?.coverImage,
                    };

                    const isCardPreviewing = isSameCourseId(roadmapCourse, itemCourseId);
                    const isCardLoadingRoadmap = path.roadmapLoading && isSameCourseId(path.selectingCourseId, itemCourseId);

                    return (
                      <CourseCard
                        key={itemCourseId}
                        course={hydratedCourse}
                        enrollment={realEnrollment}
                        isPreviewingRoadmap={isCardPreviewing}
                        isLoadingRoadmap={isCardLoadingRoadmap}
                        onPreviewRoadmap={() => selectRoadmapCourseAndScroll(itemCourseId, hydratedCourse)}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 8. Additional Recommended Courses (when no exact path or nearest alternatives exist) */}
          {!assessmentOpen && !isHistoricalView && exactCourses.length === 0 && nearestCourses.length > 0 && (
            <section className="learning-path-courses">
              <div className="learning-path-section-heading">
                <div>
                  <h2><BilingualText vi="Khóa học gợi ý thêm" en="Additional Recommended Courses" /></h2>
                  <p>
                    <BilingualText
                      vi="Các lựa chọn gần nhất với trình độ hiện tại của bạn."
                      en="Nearest published options for your current level."
                    />
                  </p>
                </div>
                <Link to={catalogPath}>
                  <BilingualText vi="Mở Course Catalog" en="Open Course Catalog" />
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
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
            </section>
          )}
        </div>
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
