/**
 * Khu bài kiểm tra cuối cấp: điều kiện mở khóa, bắt đầu, làm bài, xem kết quả, lên cấp.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { learningPathService } from '../api/learningPathService';
import { PathAssessmentAttempt } from './PathAssessmentAttempt';
import { PathAssessmentResult } from './PathAssessmentResult';
import { useAiSidebar } from '@/features/ai/context/AiSidebarContext';
import {
  ACTIVE_TEST_HEARTBEAT_MS,
  clearActiveTest,
  markActiveTest,
  readActiveTest,
} from '@/features/learning/shared/utils/activeTest';

// Mounted assessment panels; lets the unmount check ignore React StrictMode's remount.
let liveAssessmentPanels = 0;

export function PathFinalAssessment({
  assessment,
  currentLevel,
  updatePath,
  onAdvance,
  onAttemptOpenChange,
  startTriggerRef,
  hidePrimaryCta = false,
}) {
  const language = useTextLanguage();
  const isVi = language === 'vi';
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [resultDetail, setResultDetail] = useState(null);
  const [ringAnimated, setRingAnimated] = useState(false);
  const { setAssessmentActive } = useAiSidebar();
  const attemptOpenRef = useRef(false);

  // Hola AI is hidden while the assessment questions are open; parent hides dashboard during attempt or result.
  useEffect(() => {
    const isOpen = attempt !== null;
    attemptOpenRef.current = isOpen;
    setAssessmentActive(isOpen);
    onAttemptOpenChange?.(isOpen || showResult);
    return () => {
      setAssessmentActive(false);
    };
  }, [attempt, showResult, setAssessmentActive, onAttemptOpenChange]);

  useEffect(() => () => {
    onAttemptOpenChange?.(false);
  }, [onAttemptOpenChange]);

  // Heartbeat for the open assessment (F5 on /learning-path keeps it).
  useEffect(() => {
    if (!attempt) return undefined;
    const beat = () => markActiveTest('assessment', attempt.revision);
    beat();
    const timer = setInterval(beat, ACTIVE_TEST_HEARTBEAT_MS);
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', warn);
    };
  }, [attempt]);

  // Leaving /learning-path while the assessment is open counts as a 0% attempt.
  useEffect(() => {
    liveAssessmentPanels += 1;
    return () => {
      liveAssessmentPanels -= 1;
      const wasOpen = attemptOpenRef.current;
      setTimeout(() => {
        if (!wasOpen || liveAssessmentPanels > 0 || window.location.pathname.startsWith('/learning-path')) return;
        clearActiveTest('assessment');
        learningPathService.forfeitAssessment().catch((reason) => {
          console.warn('[Path assessment] Could not close the assessment that was left:', reason?.message || reason);
        });
      }, 0);
    };
  }, []);

  const run = useCallback(async (request) => {
    setBusy(true);
    setError('');
    try {
      await request();
    } catch (reason) {
      setError(reason?.message || bilingualLabel('Có lỗi xảy ra. Vui lòng thử lại.', 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  }, []);

  const start = useCallback(() => run(async () => {
    const nextAttempt = await learningPathService.startAssessment(assessment.revision);
    if (!nextAttempt?.questions?.length) {
      throw new Error(bilingualLabel('Bài kiểm tra chưa có câu hỏi khả dụng.', 'This assessment has no available questions.'));
    }
    setShowResult(false);
    setResultDetail(null);
    setAttempt(nextAttempt);
    setAnswers({});
  }), [assessment.revision, run]);

  useEffect(() => {
    if (startTriggerRef) {
      startTriggerRef.current = { start, busy };
    }
  }, [startTriggerRef, start, busy]);

  // After a reload of /learning-path, reopen the assessment that was being taken.
  const resumedRef = useRef(false);
  useEffect(() => {
    if (resumedRef.current || attempt || assessment.status !== 'IN_PROGRESS') return;
    if (readActiveTest()?.kind !== 'assessment') return;
    resumedRef.current = true;
    start();
  }, [assessment.status, attempt, start]);

  function exitAssessment() {
    return run(async () => {
      const updated = await learningPathService.forfeitAssessment();
      clearActiveTest('assessment');
      setAttempt(null);
      setResultDetail(null);
      updatePath(updated);
    });
  }

  function submit() {
    return run(async () => {
      const updated = await learningPathService.submitAssessment({
        revision: attempt.revision,
        attemptNumber: attempt.attemptNumber,
        answers,
      });
      clearActiveTest('assessment');
      setAttempt(null);
      setResultDetail(updated?.submittedResult || null);
      updatePath(updated);
      setShowResult(['COMPLETED', 'NEEDS_REVIEW'].includes(updated?.finalAssessment?.status));
    });
  }

  const {
    status,
    passingScore,
    score,
    nextCourses,
    nextLevel,
    review,
    canAdvanceWithoutAssessment,
  } = assessment;
  const latestSummary = assessment.latestResult;
  const resolvedOutcome = resultDetail?.outcome || latestSummary?.outcome || assessment.outcome;
  const isForfeited = resolvedOutcome === 'FORFEITED';
  const completed = !isForfeited && status === 'COMPLETED';
  const canStart = ['AVAILABLE', 'IN_PROGRESS', 'NEEDS_REVIEW'].includes(status);
  const canViewResult = score != null && (completed || status === 'NEEDS_REVIEW');
  const percentage = Math.min(100, Math.max(0, Math.round(Number(score) || 0)));
  const ringRadius = 45;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringAnimated ? ringCircumference * (1 - percentage / 100) : ringCircumference;

  const openResult = useCallback(async () => {
    setShowResult(true);
    const attemptNumber = latestSummary?.attemptNumber;
    if (resultDetail && (attemptNumber == null || resultDetail.attemptNumber === attemptNumber)) {
      return;
    }
    try {
      const fetched = await learningPathService.getAssessmentResult(assessment.revision, attemptNumber);
      if (fetched) setResultDetail(fetched);
    } catch {
      // Graceful fallback when detailed result endpoint is unavailable
    }
  }, [assessment.revision, latestSummary?.attemptNumber, resultDetail]);

  useEffect(() => {
    if (!canViewResult) {
      setRingAnimated(false);
      return undefined;
    }
    setRingAnimated(false);
    const frame = window.requestAnimationFrame(() => setRingAnimated(true));
    return () => window.cancelAnimationFrame(frame);
  }, [canViewResult, percentage]);

  const closeResultAndFocus = (sectionId) => {
    setShowResult(false);
    window.requestAnimationFrame(() => {
      const section = document.getElementById(sectionId);
      section?.focus({ preventScroll: true });
      section?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  };

  const handleAdvanceClick = () => {
    if (onAdvance) {
      return onAdvance(assessment.revision, nextCourses || []);
    }
    return run(async () => updatePath(await learningPathService.advance(assessment.revision)));
  };

  // Full-page-style workspace while an assessment attempt is active
  if (attempt) {
    return (
      <PathAssessmentAttempt
        attempt={attempt}
        answers={answers}
        onAnswer={(questionId, answer) => setAnswers(previous => ({ ...previous, [questionId]: answer }))}
        onSubmit={submit}
        onExit={exitAssessment}
        busy={busy}
        error={error}
      />
    );
  }

  // Full-page-style result screen (Quiz-aligned)
  if (showResult && canViewResult) {
    return (
      <PathAssessmentResult
        assessment={{
          ...assessment,
          ...(resultDetail || {}),
          currentLevel,
          outcome: resolvedOutcome,
        }}
        busy={busy}
        onClose={() => closeResultAndFocus('path-final-heading')}
        onShowNextPath={() => closeResultAndFocus('learning-path-next-path')}
        onRetry={canStart ? start : undefined}
      />
    );
  }

  const statusMeta = completed || canAdvanceWithoutAssessment
    ? { tone: 'is-done', label: isVi ? 'Đã đạt' : 'Passed', Icon: CheckCircle2 }
    : isForfeited
      ? { tone: 'is-locked', label: isVi ? 'Đã thoát bài kiểm tra' : 'Assessment abandoned', Icon: LogOut }
      : status === 'NEEDS_REVIEW'
        ? { tone: 'is-review', label: isVi ? 'Cần ôn tập' : 'Needs review', Icon: BookOpen }
        : status === 'AVAILABLE' || status === 'IN_PROGRESS'
          ? { tone: 'is-ready', label: isVi ? 'Sẵn sàng làm bài' : 'Ready to take', Icon: Award }
          : { tone: 'is-locked', label: isVi ? 'Chưa mở khóa' : 'Locked', Icon: Lock };

  const StatusIcon = statusMeta.Icon;

  const stateModifier = completed || canAdvanceWithoutAssessment
    ? 'is-passed'
    : isForfeited
      ? 'is-locked'
      : status === 'NEEDS_REVIEW'
        ? 'is-review'
        : status === 'AVAILABLE' || status === 'IN_PROGRESS'
          ? 'is-available'
          : 'is-locked';

  return (
    <section
      className={`path-assessment-summary ${canViewResult ? 'has-result' : 'has-icon'} ${stateModifier}`}
      aria-labelledby="path-final-heading"
    >
      {canViewResult ? (
        <div
          className="path-assessment-summary__ring"
          role="img"
          aria-label={isVi ? `Điểm bài kiểm tra gần nhất: ${percentage}%` : `Latest assessment score: ${percentage}%`}
        >
          <svg viewBox="0 0 112 112" className="path-assessment-summary__ring-svg" aria-hidden="true">
            <circle
              cx="56"
              cy="56"
              r={ringRadius}
              className="path-assessment-summary__ring-track"
            />
            {!isForfeited && percentage > 0 && (
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                className={`path-assessment-summary__ring-arc ${completed ? 'is-passed' : 'is-failed'}`}
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            )}
          </svg>
          <div className="path-assessment-summary__ring-center">
            <strong>{percentage}%</strong>
            <span>
              {completed
                ? (isVi ? 'Đã đạt' : 'Passed')
                : isForfeited
                  ? (isVi ? 'Đã thoát' : 'Exited')
                  : (isVi ? 'Chưa đạt' : 'Not passed')}
            </span>
          </div>
        </div>
      ) : (
        <div
          className={`path-assessment-summary__icon ${status === 'LOCKED' || status === 'UNAVAILABLE' ? 'is-locked' : 'is-ready'}`}
          aria-hidden="true"
        >
          {status === 'LOCKED' || status === 'UNAVAILABLE' ? <Lock size={24} /> : <ClipboardCheck size={24} />}
        </div>
      )}

      <div className="path-assessment-summary__main">
        <div className="path-assessment-summary__head">
          <div>
            <div className="path-assessment-summary__flow">
              {currentLevel && <span className="flow-level">{currentLevel}</span>}
              {currentLevel && <ArrowRight size={13} aria-hidden="true" />}
              <span className="flow-stage">
                {isVi ? 'Bài kiểm tra tổng kết' : 'Final assessment'}
              </span>
            </div>
            <h2 id="path-final-heading" tabIndex={-1}>
              <BilingualText vi="Bài kiểm tra tổng kết lộ trình" en="Learning path final assessment" />
            </h2>
          </div>
        </div>

        {error && (
          <div className="learning-path-inline-error" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="path-assessment-summary__body">
          {status === 'LOCKED' && (
            <p>
              <BilingualText
                vi="Hoàn thành toàn bộ bài học và quiz cuối khóa trong lộ trình để mở bài kiểm tra tổng kết."
                en="Finish all lessons and required course quizzes in every course on your path to unlock the final assessment."
              />
            </p>
          )}

          {status === 'UNAVAILABLE' && (
            canAdvanceWithoutAssessment ? (
              <p className="path-assessment-summary__success">
                <BilingualText
                  vi={nextLevel
                    ? `Bạn đã hoàn thành toàn bộ bài học và quiz trong lộ trình! Hãy chọn và bắt đầu lộ trình ${nextLevel} bên dưới.`
                    : 'Bạn đã hoàn thành toàn bộ bài học và quiz trong lộ trình!'}
                  en={nextLevel
                    ? `You completed all lessons and quizzes in this path! Review and start your ${nextLevel} path below.`
                    : 'You completed all lessons and quizzes in this path!'}
                />
              </p>
            ) : (
              <p>
                <BilingualText
                  vi="Bài kiểm tra tổng kết sẽ mở khi mỗi khóa học trong lộ trình có câu hỏi được xuất bản."
                  en="The final assessment opens when every course on this path has published questions."
                />
              </p>
            )
          )}

          {(status === 'AVAILABLE' || status === 'IN_PROGRESS') && (
            <p>
              <BilingualText
                vi={`Đạt từ ${passingScore}% để hoàn thành lộ trình${nextLevel ? ` và mở khóa lộ trình ${nextLevel}` : ''}.`}
                en={`Score at least ${passingScore}% to complete your path${nextLevel ? ` and unlock ${nextLevel}` : ''}.`}
              />
            </p>
          )}

          {completed && (
            <p className="path-assessment-summary__success" role="status">
              <BilingualText
                vi={`Chúc mừng! Bạn đã đạt bài kiểm tra tổng kết lộ trình (ngưỡng đạt ${passingScore}%).`}
                en={`Congratulations! You passed the final assessment (${passingScore}% required).`}
              />
            </p>
          )}

          {status === 'NEEDS_REVIEW' && (
            <div id="path-assessment-review" className="path-assessment-review" role="status" tabIndex={-1}>
              {isForfeited ? (
                <p className="path-assessment-review__score">
                  <BilingualText
                    vi="Bạn đã rời khỏi bài kiểm tra trước khi nộp bài. Lượt kiểm tra này được ghi nhận 0 điểm."
                    en="You exited the assessment before submitting. This attempt was recorded as 0%."
                  />
                </p>
              ) : (
                <>
                  <p className="path-assessment-review__score">
                    <BilingualText
                      vi={`Cần đạt tối thiểu ${passingScore}% để hoàn thành lộ trình.`}
                      en={`At least ${passingScore}% is required to complete your path.`}
                    />
                  </p>
                  {review?.length > 0 && (
                    <p className="path-assessment-review__count">
                      <BilingualText
                        vi={`Có ${review.length} câu cần xem lại. Mở kết quả để xem chi tiết đáp án và bài học liên quan.`}
                        en={`${review.length} question(s) need review. View the result for detailed answers and related lessons.`}
                      />
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="path-assessment-summary__aside">
        <div className="path-assessment-summary__pills">
          {passingScore != null && (
            <span className="path-assessment-summary__threshold">
              <ShieldCheck size={13} aria-hidden="true" />
              {isVi ? `Đạt: ${passingScore}%` : `Pass: ${passingScore}%`}
            </span>
          )}
          <span className={`path-assessment-summary__badge ${statusMeta.tone}`}>
            <StatusIcon size={13} aria-hidden="true" />
            <span>{statusMeta.label}</span>
          </span>
        </div>

        {((canStart && !canViewResult) || (!hidePrimaryCta && completed && nextCourses?.length > 0) || canViewResult) && (
          <div className="path-assessment-summary__actions">
            {canViewResult && (
              <button
                type="button"
                className="path-assessment-nav-btn path-assessment-nav-btn--primary"
                onClick={openResult}
              >
                <Eye size={14} aria-hidden="true" />
                <BilingualText vi="Xem kết quả bài kiểm tra" en="View assessment result" />
              </button>
            )}

            {!hidePrimaryCta && canStart && (
              <button
                type="button"
                className={`path-assessment-nav-btn ${canViewResult ? 'path-assessment-nav-btn--secondary' : 'path-assessment-nav-btn--primary'}`}
                disabled={busy}
                onClick={start}
              >
                <Award size={15} aria-hidden="true" />
                <BilingualText
                  vi={status === 'NEEDS_REVIEW' ? 'Làm lại bài kiểm tra' : status === 'IN_PROGRESS' ? 'Mở bài kiểm tra đang làm' : 'Làm bài tổng kết'}
                  en={status === 'NEEDS_REVIEW' ? 'Retake assessment' : status === 'IN_PROGRESS' ? 'Open current assessment' : 'Take final assessment'}
                />
              </button>
            )}

            {hidePrimaryCta && canStart && !canViewResult && (
              <button
                type="button"
                className="path-assessment-nav-btn path-assessment-nav-btn--primary"
                disabled={busy}
                onClick={start}
              >
                <Award size={15} aria-hidden="true" />
                <BilingualText
                  vi={status === 'IN_PROGRESS' ? 'Mở bài kiểm tra đang làm' : 'Làm bài tổng kết'}
                  en={status === 'IN_PROGRESS' ? 'Open current assessment' : 'Take final assessment'}
                />
              </button>
            )}

            {!hidePrimaryCta && completed && nextCourses?.length > 0 && (
              <button
                type="button"
                className="path-assessment-nav-btn path-assessment-nav-btn--secondary"
                disabled={busy}
                onClick={handleAdvanceClick}
              >
                <BilingualText vi={`Bắt đầu lộ trình ${nextLevel}`} en={`Start the ${nextLevel} path`} />
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
