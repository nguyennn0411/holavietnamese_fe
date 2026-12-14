/**
 * Khu bài kiểm tra cuối cấp: điều kiện mở khóa, bắt đầu, làm bài, xem kết quả, lên cấp.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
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

const action = 'button primary';
const secondary = 'button secondary';

export function PathFinalAssessment({ assessment, updatePath, onAdvance }) {
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showResult, setShowResult] = useState(false);
  const { setAssessmentActive } = useAiSidebar();
  const attemptOpenRef = useRef(false);

  // Hola AI is hidden while the assessment questions are open.
  useEffect(() => {
    attemptOpenRef.current = attempt !== null;
    setAssessmentActive(attempt !== null);
    return () => setAssessmentActive(false);
  }, [attempt, setAssessmentActive]);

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

  async function run(request) {
    setBusy(true);
    setError('');
    try {
      await request();
    } catch (reason) {
      setError(reason?.message || bilingualLabel('Có lỗi xảy ra. Vui lòng thử lại.', 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  function start() {
    return run(async () => {
      const nextAttempt = await learningPathService.startAssessment(assessment.revision);
      if (!nextAttempt?.questions?.length) {
        throw new Error(bilingualLabel('Bài kiểm tra chưa có câu hỏi khả dụng.', 'This assessment has no available questions.'));
      }
      setAttempt(nextAttempt);
      setAnswers({});
    });
  }

  // After a reload of /learning-path, reopen the assessment that was being taken.
  const resumedRef = useRef(false);
  useEffect(() => {
    if (resumedRef.current || attempt || assessment.status !== 'IN_PROGRESS') return;
    if (readActiveTest()?.kind !== 'assessment') return;
    resumedRef.current = true;
    start();
  }, [assessment.status, attempt]);

  function exitAssessment() {
    return run(async () => {
      const updated = await learningPathService.forfeitAssessment();
      clearActiveTest('assessment');
      setAttempt(null);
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
      updatePath(updated);
      setShowResult(['COMPLETED', 'NEEDS_REVIEW'].includes(updated?.finalAssessment?.status));
    });
  }

  const { status, passingScore, score, nextCourses, nextLevel, review, canAdvanceWithoutAssessment } = assessment;
  const completed = status === 'COMPLETED';
  const canStart = ['AVAILABLE', 'IN_PROGRESS', 'NEEDS_REVIEW'].includes(status);
  const canViewResult = score != null && (completed || status === 'NEEDS_REVIEW');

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

  return (
    <section className="learning-path-progress-card space-y-4" aria-labelledby="path-final-heading">
      <div className="learning-path-section-heading">
        <h2 id="path-final-heading" tabIndex={-1}><BilingualText vi="Bài kiểm tra tổng kết lộ trình" en="Learning path final assessment" /></h2>
        {(completed || canAdvanceWithoutAssessment) && (
          <strong className="text-emerald-700"><BilingualText vi="Đã hoàn thành" en="Completed" /></strong>
        )}
      </div>
      {!attempt && error && <p className="text-rose-700" role="alert">{error}</p>}

      {attempt ? (
        <PathAssessmentAttempt
          attempt={attempt}
          answers={answers}
          onAnswer={(questionId, answer) => setAnswers(previous => ({ ...previous, [questionId]: answer }))}
          onSubmit={submit}
          onExit={exitAssessment}
          busy={busy}
          error={error}
        />
      ) : (
        <>
          {status === 'LOCKED' && <p><BilingualText vi="Hoàn thành các bài học và quiz cuối khóa trong mọi khóa của lộ trình để mở bài kiểm tra tổng kết." en="Finish all lessons and required course quizzes in every course on your path to unlock the final assessment." /></p>}
          {status === 'UNAVAILABLE' && (
            canAdvanceWithoutAssessment ? (
              <p className="font-semibold text-emerald-700">
                <BilingualText
                  vi={nextLevel
                    ? `Bạn đã hoàn thành toàn bộ bài học và quiz trong lộ trình! Hãy chuyển sang lộ trình ${nextLevel} đề xuất ở trên.`
                    : 'Bạn đã hoàn thành toàn bộ bài học và quiz trong lộ trình!'}
                  en={nextLevel
                    ? `You completed all lessons and quizzes in this path! Start your recommended ${nextLevel} path above.`
                    : 'You completed all lessons and quizzes in this path!'}
                />
              </p>
            ) : (
              <p><BilingualText vi="Bài tổng kết sẽ mở khi mỗi khóa trong lộ trình có câu hỏi được xuất bản." en="The final assessment opens when every course on this path has published questions." /></p>
            )
          )}
          {status === 'AVAILABLE' && <p><BilingualText vi={`Đạt từ ${passingScore}% để hoàn thành lộ trình và mở bước học tiếp.`} en={`Score at least ${passingScore}% to complete your path and unlock your next step.`} /></p>}
          {status === 'NEEDS_REVIEW' && (
            <div id="path-assessment-review" className="space-y-3" role="status" tabIndex={-1}>
              <p className="font-semibold"><BilingualText vi={`Bạn đạt ${score}%. Cần ${passingScore}% để qua bài.`} en={`You scored ${score}%. You need ${passingScore}% to pass.`} /></p>
              <p><BilingualText vi="Ôn lại các nội dung sau trước khi thử lại." en="Review these topics before trying again." /></p>
              <ul className="space-y-3">
                {review?.map(({ questionId, prompt, promptVi, topic, lesson, course }) => (
                  <li key={questionId} className="rounded-xl bg-orange-50 p-3">
                    <p className="font-semibold"><BilingualText vi={promptVi || prompt} en={prompt} /></p>
                    {topic && <p>{topic}</p>}
                    {course && <Link className="font-semibold text-orange-800 underline" to={lesson ? `/courses/${course.id}/lessons/${lesson.id}` : `/courses/${course.id}`}>
                      <BilingualText vi={lesson?.titleVi || lesson?.title || course.titleVi || course.title} en={lesson?.title || course.title} />
                    </Link>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {canStart && <button type="button" className={action} disabled={busy} onClick={start}>
            <BilingualText
              vi={status === 'NEEDS_REVIEW' ? 'Làm lại bài kiểm tra' : status === 'IN_PROGRESS' ? 'Mở bài kiểm tra đang làm' : 'Bắt đầu kiểm tra'}
              en={status === 'NEEDS_REVIEW' ? 'Retake assessment' : status === 'IN_PROGRESS' ? 'Open current assessment' : 'Start assessment'}
            />
          </button>}
          {completed && (
            <div className="space-y-4" role="status">
              <p className="font-semibold"><BilingualText vi={`Chúc mừng! Bạn đã hoàn thành lộ trình với ${score}%.`} en={`Congratulations! You completed your path with a score of ${score}%.`} /></p>
              {nextCourses?.length > 0 ? (
                <>
                  <h3 className="font-semibold"><BilingualText vi={`Lộ trình đề xuất cấp ${nextLevel}`} en={`Recommended ${nextLevel} path`} /></h3>
                  <ul className="list-disc space-y-1 pl-5">
                    {nextCourses.map(course => <li key={course.id}><BilingualText vi={course.titleVi || course.title} en={course.title} /></li>)}
                  </ul>
                </>
              ) : nextLevel && <p><BilingualText vi={`Chưa có khóa học ${nextLevel} khả dụng.`} en={`No ${nextLevel} courses are available yet.`} /></p>}
              <div className="flex flex-wrap gap-3">
                {nextCourses?.length > 0 && <button type="button" className={action} disabled={busy} onClick={handleAdvanceClick}>
                  <BilingualText vi={`Bắt đầu lộ trình ${nextLevel}`} en={`Start the ${nextLevel} path`} />
                </button>}
              </div>
            </div>
          )}
          {canViewResult && (
            <button type="button" className={secondary} onClick={() => setShowResult(true)}>
              <BilingualText vi="Xem kết quả bài kiểm tra" en="View assessment result" />
            </button>
          )}
        </>
      )}
      {showResult && canViewResult && (
        <PathAssessmentResult
          assessment={assessment}
          onClose={() => closeResultAndFocus('path-final-heading')}
          onReview={() => closeResultAndFocus('path-assessment-review')}
          onShowNextPath={() => closeResultAndFocus('learning-path-next-path')}
        />
      )}
    </section>
  );
}
