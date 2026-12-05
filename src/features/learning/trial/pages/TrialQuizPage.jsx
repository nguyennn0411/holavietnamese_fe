import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/context/AuthContext';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { Artwork, EmptyState, Notice } from '@/shared/components/common/Ui';
import { Modal } from '@/shared/components/common/Modal';
import { QuestionInput } from '@/features/learning/shared/components/QuestionInput';
import { answerLabel, answerPresent } from '@/features/learning/shared/utils/answerUtils';
import {
  getTrialCourses,
  getTrialQuiz,
  gradeTrialQuiz,
} from '@/features/learning/trial/data/trialCourseRepository';
import {
  collectTrialSummaryForRegister,
  readTrialProgress,
  saveTrialQuizResult,
} from '@/features/learning/trial/data/trialProgressStorage';
import './trial-course.css';

export function TrialQuizPage() {
  useTextLanguage();
  const { courseSlug, quizKey } = useParams();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();

  const { course, quiz, lesson } = getTrialQuiz(courseSlug, quizKey);
  const otherCourse = getTrialCourses().find((c) => c.slug !== course?.slug);
  const fromLessonSlug = searchParams.get('fromLesson') || lesson?.slug;
  const activityId = searchParams.get('activityId') || lesson?.activities?.find((a) => a.quizKey === quiz?.quizKey)?.id || null;

  const [stage, setStage] = useState('start'); // 'start' | 'attempt' | 'result'
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [remaining, setRemaining] = useState(null);
  const [savedRecord, setSavedRecord] = useState(() => readTrialProgress().quizResults?.[quizKey] || null);

  useEffect(() => {
    setStage('start');
    setIndex(0);
    setAnswers({});
    setResult(null);
    setConfirmSubmit(false);
    setConfirmRestart(false);
    setRemaining(null);
    setSavedRecord(readTrialProgress().quizResults?.[quizKey] || null);
  }, [courseSlug, quizKey]);

  useEffect(() => {
    if (stage !== 'attempt' || !quiz?.timeLimitMinutes) return undefined;
    const timer = setInterval(() => {
      setRemaining((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [stage, quiz?.timeLimitMinutes]);

  if (!course || !quiz) {
    return (
      <div className="py-10">
        <EmptyState
          title={bilingualLabel('Không tìm thấy bài kiểm tra học thử', 'Trial quiz not found')}
          description={bilingualLabel('Hãy quay lại khóa học thử để chọn bài học và bài kiểm tra.', 'Return to the free trial courses to select a lesson and quiz.')}
        >
          <Link className="button primary" to={ROUTES.TRIAL}>
            <BilingualText vi="Về trang khóa học thử" en="Back to trial courses" />
          </Link>
        </EmptyState>
      </div>
    );
  }

  const questions = quiz.questions || [];
  const backUrl = fromLessonSlug
    ? `/trial/${course.slug}/lessons/${fromLessonSlug}${activityId ? `?activity=${encodeURIComponent(activityId)}` : ''}`
    : `/trial/${course.slug}`;

  function startQuiz() {
    setAnswers({});
    setIndex(0);
    setResult(null);
    setConfirmSubmit(false);
    setConfirmRestart(false);
    setRemaining(quiz.timeLimitMinutes ? quiz.timeLimitMinutes * 60 : null);
    setStage('attempt');
  }

  function submitQuiz() {
    const graded = gradeTrialQuiz(quiz, answers);
    const nextProgress = saveTrialQuizResult(quiz.quizKey, graded, activityId);
    setSavedRecord(nextProgress.quizResults?.[quiz.quizKey] || null);
    setResult(graded);
    setConfirmSubmit(false);
    setStage('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const trialAnswers = collectTrialSummaryForRegister(readTrialProgress());

  // STAGE 1: START SCREEN (matches QuizPage in QuizPages.jsx)
  if (stage === 'start') {
    return (
      <section className="quiz-start-screen w-full max-w-none mx-auto py-4 sm:py-6 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to={backUrl}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#253044] transition-colors no-underline"
          >
            <ArrowLeft size={14} />
            <BilingualText
              vi={fromLessonSlug ? 'Về bài học thử' : 'Về khóa học thử'}
              en={fromLessonSlug ? 'Back to trial lesson' : 'Back to trial course'}
            />
          </Link>
        </div>

        <div className="quiz-gate card relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFFCF7] via-[#FFFCF7] to-[#FFF7E8] border border-[#E8E5DF] p-6 sm:p-10 shadow-sm space-y-8">
          <div className="absolute -right-10 -bottom-10 w-64 h-64 opacity-5 pointer-events-none select-none hidden sm:block">
            <Artwork kind="dong-son" className="w-full h-full object-contain" />
          </div>

          <div className="text-center space-y-3 max-w-2xl mx-auto relative z-10">
            <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#FFF0DC] text-[#C2410C] border border-[#FFCD00]/50 font-extrabold text-xs uppercase tracking-wider shadow-2xs">
              <BilingualText
                vi={quiz.isFinal ? 'Ôn tập cuối khóa · Học thử' : 'Kiểm tra năng lực · Học thử'}
                en={quiz.isFinal ? 'Final review · Free trial' : 'Knowledge check · Free trial'}
              />
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#253044] tracking-tight leading-tight m-0">
              <BilingualText vi={quiz.titleVi || quiz.title} en={quiz.title} />
            </h1>

            <p className="lead text-sm sm:text-base text-[#64748B] leading-relaxed m-0">
              <BilingualText vi={quiz.descriptionVi || quiz.description} en={quiz.description} />
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 relative z-10">
            <div className="p-4 rounded-2xl bg-white border border-[#E8E5DF]/80 shadow-2xs text-center space-y-1">
              <span className="text-[11px] font-bold text-[#64748B] block uppercase tracking-wider">
                <BilingualText vi="Số câu hỏi" en="Total questions" />
              </span>
              <strong className="text-base sm:text-lg font-black text-[#253044]">
                <BilingualText vi={`${quiz.questionCount} câu`} en={`${quiz.questionCount} questions`} />
              </strong>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E8E5DF]/80 shadow-2xs text-center space-y-1">
              <span className="text-[11px] font-bold text-[#64748B] block uppercase tracking-wider">
                <BilingualText vi="Điểm đạt" en="Passing score" />
              </span>
              <strong className="text-base sm:text-lg font-black text-emerald-700">{quiz.passingScore}%</strong>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E8E5DF]/80 shadow-2xs text-center space-y-1">
              <span className="text-[11px] font-bold text-[#64748B] block uppercase tracking-wider">
                <BilingualText vi="Thời gian" en="Time limit" />
              </span>
              <strong className="text-base sm:text-lg font-black text-[#253044]">
                {quiz.timeLimitMinutes ? (
                  <BilingualText vi={`${quiz.timeLimitMinutes} phút`} en={`${quiz.timeLimitMinutes} min`} />
                ) : (
                  <BilingualText vi="Tự do" en="Untimed" />
                )}
              </strong>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E8E5DF]/80 shadow-2xs text-center space-y-1">
              <span className="text-[11px] font-bold text-[#64748B] block uppercase tracking-wider">
                <BilingualText vi="Chế độ" en="Mode" />
              </span>
              <strong className="text-base sm:text-lg font-black text-[#EA580C]">
                <BilingualText vi="Học thử" en="Free trial" />
              </strong>
            </div>
          </div>

          {savedRecord && (
            <div className="max-w-2xl mx-auto p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 flex items-center justify-between gap-3 relative z-10">
              <span className="inline-flex items-center gap-2 font-bold">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <BilingualText
                  vi={`Bạn đã hoàn thành bài này trước đó · Điểm cao nhất: ${savedRecord.bestScore ?? savedRecord.scorePercent}%`}
                  en={`Previously completed · Best score: ${savedRecord.bestScore ?? savedRecord.scorePercent}%`}
                />
              </span>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 relative z-10">
            <button
              type="button"
              onClick={startQuiz}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 py-3.5 px-8 rounded-2xl bg-[#F97316] hover:bg-[#C2410C] text-white font-black text-sm shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95"
            >
              <Play size={16} fill="white" />
              <BilingualText vi="Bắt đầu quiz ngay →" en="Start quiz now →" />
            </button>

            <Link
              to={backUrl}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl bg-white hover:bg-stone-50 text-[#253044] border border-[#E8E5DF] font-bold text-xs shadow-2xs no-underline"
            >
              <BilingualText vi={fromLessonSlug ? '← Về bài học' : '← Về khóa học'} en={fromLessonSlug ? '← Back to lesson' : '← Back to course'} />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // STAGE 2: ATTEMPT SCREEN (matches Attempt in QuizPages.jsx)
  if (stage === 'attempt') {
    const question = questions[index];
    const answeredCount = Object.values(answers).filter(answerPresent).length;
    const isLastQuestion = index + 1 === questions.length;
    const expired = remaining === 0;
    const isUrgentTimer = remaining !== null && remaining <= 60;
    const isCriticalTimer = remaining !== null && remaining <= 20;

    return (
      <section className="quiz-workspace-container w-full max-w-none mx-auto py-4 sm:py-6 space-y-6">
        <header className="sticky top-4 z-30 bg-white/95 backdrop-blur-md rounded-2xl border border-[#E8E5DF] p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#FFF0DC] text-[#C2410C] flex items-center justify-center shrink-0 border border-[#FFCD00]/50">
              <Award size={16} />
            </span>
            <div className="truncate">
              <h1 className="text-sm sm:text-base font-black text-[#253044] truncate m-0">
                <BilingualText vi={quiz.titleVi || quiz.title} en={quiz.title} />
              </h1>
              <p className="text-[11px] text-[#64748B] m-0 font-medium">
                <BilingualText
                  vi={`Câu ${index + 1} / ${questions.length} · Đã làm: ${answeredCount}/${questions.length} câu`}
                  en={`Question ${index + 1} / ${questions.length} · Answered: ${answeredCount}/${questions.length}`}
                />
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            {remaining !== null && (
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold ${
                  isCriticalTimer
                    ? 'bg-rose-600 text-white animate-pulse shadow-md'
                    : isUrgentTimer
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-stone-100 text-stone-700 border border-stone-200'
                }`}
              >
                <Clock size={13} />
                <span>
                  {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setConfirmRestart(true)}
              className="secondary px-3 py-1.5 rounded-xl !bg-stone-100 hover:!bg-stone-200 !text-stone-700 font-bold text-xs !border !border-stone-200 cursor-pointer inline-flex items-center gap-1.5"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline"><BilingualText vi="Làm lại" en="Start Over" /></span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmSubmit(true)}
              className="px-3.5 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#C2410C] text-white font-bold text-xs shadow-xs cursor-pointer"
            >
              <BilingualText vi="Nộp bài" en="Submit" />
            </button>
          </div>
        </header>

        {/* Progress Bar & Question Jump Palette */}
        <div className="bg-white rounded-2xl border border-[#E8E5DF] p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-[#64748B]">
            <span><BilingualText vi="Tiến độ làm bài" en="Quiz progress" /></span>
            <span className="text-[#F97316]">{Math.round((answeredCount / Math.max(questions.length, 1)) * 100)}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#F97316] transition-all duration-300"
              style={{ width: `${(answeredCount / Math.max(questions.length, 1)) * 100}%` }}
            />
          </div>
          <div className="pt-1 flex flex-wrap gap-2 items-center">
            <span className="text-[11px] font-bold text-[#64748B] mr-1 hidden sm:inline">
              <BilingualText vi="Chọn câu:" en="Jump to:" />
            </span>
            {questions.map((q, qIdx) => {
              const isCurrent = qIdx === index;
              const isAnswered = answerPresent(answers[q.questionId]);
              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => setIndex(qIdx)}
                  className={`!min-h-0 !p-0 w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center transition-all cursor-pointer ${
                    isCurrent
                      ? '!bg-[#F97316] !text-white !border-[#F97316] shadow-xs scale-105 ring-2 ring-[#F97316]/20'
                      : isAnswered
                      ? 'secondary !bg-emerald-100 !text-emerald-800 !border !border-emerald-300'
                      : 'secondary !bg-[#FFFCF7] !text-[#253044] !border !border-[#E8E5DF] hover:!bg-[#FFF0DC]'
                  }`}
                >
                  {qIdx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {expired && (
          <Notice kind="error">
            <BilingualText vi="Đã hết thời gian làm bài! Hãy bấm Nộp bài để xem kết quả và giải thích chi tiết." en="Time is up! Submit your quiz to view your score and detailed explanations." />
          </Notice>
        )}

        {/* Main Question Card */}
        <article className="quiz-question card bg-white rounded-3xl border border-[#E8E5DF] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E5DF]/40 pb-4">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#FFF0DC] text-[#C2410C] font-black text-xs uppercase tracking-wider border border-[#FFCD00]/50">
                <BilingualText vi={`Câu ${index + 1}`} en={`Question ${index + 1}`} /> · {question.questionType?.replaceAll('_', ' ')}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 font-bold text-xs">
                {question.points || 1} <BilingualText vi="điểm" en="pt" />
              </span>
            </div>
            <span className="text-xs text-[#64748B] font-medium">
              <BilingualText vi={`${answeredCount}/${questions.length} câu đã trả lời`} en={`${answeredCount}/${questions.length} answered`} />
            </span>
          </div>

          <h2 className="text-lg sm:text-xl md:text-2xl font-black text-[#253044] leading-snug m-0">
            <BilingualText vi={question.promptVi || question.prompt} en={question.promptEn || question.prompt} />
          </h2>

          <QuestionInput
            question={question}
            answer={answers[question.questionId]}
            disabled={expired}
            onChange={(ans) => setAnswers((prev) => ({ ...prev, [question.questionId]: ans }))}
          />
        </article>

        {/* Bottom Dock */}
        <div className="lesson-navigation flex items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-[#E8E5DF] shadow-xs">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
            className="button secondary inline-flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold text-[#253044] bg-[#FFFCF7] hover:bg-[#FFF0DC] border border-[#E8E5DF] disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <BilingualText vi="Câu trước" en="Previous" />
          </button>

          {isLastQuestion || expired ? (
            <button
              type="button"
              onClick={() => setConfirmSubmit(true)}
              className="button inline-flex items-center gap-2 py-2.5 px-6 rounded-xl text-xs sm:text-sm font-black text-white bg-[#F97316] hover:bg-[#C2410C] shadow-md cursor-pointer"
            >
              <CheckCircle2 size={15} />
              <BilingualText vi="Nộp bài thi →" en="Submit quiz →" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIndex(index + 1)}
              className="button inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#F97316] hover:bg-[#C2410C] shadow-sm cursor-pointer"
            >
              <BilingualText vi="Câu tiếp theo" en="Next question" />
              <ArrowRight size={14} />
            </button>
          )}
        </div>

        {confirmSubmit && (
          <Modal title={bilingualLabel('Xác nhận nộp bài kiểm tra?', 'Confirm quiz submission?')} onClose={() => setConfirmSubmit(false)}>
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-2xl bg-[#FFFCF7] border border-[#E8E5DF] text-xs sm:text-sm text-[#253044] space-y-2">
                <p className="m-0 font-semibold">
                  <BilingualText
                    vi={`Bạn đã trả lời ${answeredCount} / ${questions.length} câu hỏi.`}
                    en={`You have answered ${answeredCount} / ${questions.length} questions.`}
                  />
                </p>
                {answeredCount < questions.length && (
                  <p className="m-0 text-amber-800 font-medium flex items-center gap-1.5 text-xs">
                    <AlertCircle size={14} className="shrink-0 text-amber-600" />
                    <BilingualText
                      vi={`Vẫn còn ${questions.length - answeredCount} câu chưa trả lời. Bạn có chắc muốn nộp ngay?`}
                      en={`${questions.length - answeredCount} questions are still unanswered. Submit anyway?`}
                    />
                  </p>
                )}
              </div>
              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmSubmit(false)}
                  className="secondary px-4 py-2 rounded-xl text-xs font-bold !text-[#253044] !bg-stone-100 hover:!bg-stone-200 !border !border-stone-300 cursor-pointer"
                >
                  <BilingualText vi="Kiểm tra lại bài" en="Review answers" />
                </button>
                <button
                  type="button"
                  onClick={submitQuiz}
                  className="px-5 py-2 rounded-xl text-xs font-black text-white bg-[#F97316] hover:bg-[#C2410C] shadow-sm cursor-pointer"
                >
                  <BilingualText vi="Xác nhận nộp" en="Confirm submit" />
                </button>
              </div>
            </div>
          </Modal>
        )}

        {confirmRestart && (
          <Modal title={bilingualLabel('Làm lại bài từ đầu?', 'Start over from scratch?')} onClose={() => setConfirmRestart(false)}>
            <div className="space-y-4 py-2">
              <p className="text-xs sm:text-sm text-[#253044] m-0">
                <BilingualText
                  vi="Toàn bộ đáp án bạn vừa chọn sẽ được xóa để làm lại từ đầu."
                  en="All your selected answers will be cleared so you can start fresh."
                />
              </p>
              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmRestart(false)}
                  className="secondary px-4 py-2 rounded-xl text-xs font-bold !text-[#253044] !bg-stone-100 !border !border-stone-300 cursor-pointer"
                >
                  <BilingualText vi="Giữ bài làm" en="Keep attempt" />
                </button>
                <button
                  type="button"
                  onClick={startQuiz}
                  className="px-5 py-2 rounded-xl text-xs font-black text-white bg-rose-600 hover:bg-rose-700 cursor-pointer"
                >
                  <BilingualText vi="Làm lại từ đầu" en="Start over" />
                </button>
              </div>
            </div>
          </Modal>
        )}
      </section>
    );
  }

  // STAGE 3: RESULT SCREEN WITH DETAILED BILINGUAL EXPLANATIONS
  return (
    <section className="quiz-result-screen w-full max-w-none mx-auto py-4 sm:py-6 space-y-6">
      <div
        className={`rounded-3xl border p-6 sm:p-9 shadow-sm space-y-6 ${
          result.passed
            ? 'bg-gradient-to-br from-emerald-50 via-white to-[#FFF7E8] border-emerald-200'
            : 'bg-gradient-to-br from-amber-50 via-white to-[#FFF7E8] border-amber-200'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                result.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
              }`}
            >
              {result.passed ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
              <BilingualText
                vi={result.passed ? 'Xuất sắc · Đạt yêu cầu!' : 'Cần ôn thêm một chút'}
                en={result.passed ? 'Great job · Passed!' : 'Keep practicing'}
              />
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#253044] m-0">
              <BilingualText vi={result.quizTitleVi || result.quizTitle} en={result.quizTitle} />
            </h1>
            <p className="text-sm text-[#64748B] m-0">
              <BilingualText
                vi={`Bạn trả lời đúng ${result.correctCount}/${result.totalQuestions} câu (ngưỡng đạt ${result.passingScore}%).`}
                en={`You answered ${result.correctCount} of ${result.totalQuestions} correctly (passing threshold ${result.passingScore}%).`}
              />
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="px-6 py-4 rounded-2xl bg-white border border-[#E8E5DF] shadow-2xs text-center">
              <strong className={`block text-3xl sm:text-4xl font-black ${result.passed ? 'text-emerald-700' : 'text-[#EA580C]'}`}>
                {result.scorePercent}%
              </strong>
              <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                <BilingualText vi="Điểm số" en="Score" />
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-black/5">
          {lesson?.nextLessonId ? (
            <Link
              to={`/trial/${course.slug}/lessons/${lesson.nextLessonId}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#24382B] hover:bg-[#1a291f] text-white font-black text-xs sm:text-sm no-underline shadow-sm"
            >
              <BilingualText vi="Sang bài học tiếp theo" en="Continue to next lesson" />
              <ArrowRight size={15} />
            </Link>
          ) : otherCourse ? (
            <Link
              to={`/trial/${otherCourse.slug}`}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#24382B] hover:bg-[#1a291f] text-white font-black text-xs sm:text-sm no-underline shadow-sm"
            >
              <BilingualText vi={`Học thử khóa tiếp theo: ${otherCourse.titleVi}`} en={`Try next course: ${otherCourse.title}`} />
              <ArrowRight size={15} />
            </Link>
          ) : null}

          <button
            type="button"
            onClick={startQuiz}
            className="secondary inline-flex items-center gap-2 px-5 py-3 rounded-xl !bg-white hover:!bg-stone-50 !text-[#253044] !border !border-[#E8E5DF] font-bold text-xs sm:text-sm cursor-pointer"
          >
            <RotateCcw size={14} />
            <BilingualText vi="Làm lại quiz" en="Retake quiz" />
          </button>

          <Link
            to={backUrl}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#FFF7E8] text-[#253044] border border-[#E8E5DF] font-bold text-xs sm:text-sm no-underline"
          >
            <ArrowLeft size={14} />
            <BilingualText vi={fromLessonSlug ? 'Về bài học' : 'Về khóa học'} en={fromLessonSlug ? 'Back to lesson' : 'Back to course'} />
          </Link>

          {!isAuthenticated && (
            <Link
              to={ROUTES.REGISTER}
              state={{ from: '/onboarding/reason', ...(trialAnswers ? { trialAnswers } : {}) }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FF7A00] hover:bg-[#EA580C] text-white font-black text-xs sm:text-sm no-underline shadow-sm ml-auto"
            >
              <BilingualText vi="Tạo tài khoản lưu kết quả" en="Create account to save results" />
              <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </div>

      {/* Detailed Question-by-Question Review */}
      <div className="space-y-4">
        <h2 className="text-lg sm:text-xl font-black text-[#253044] m-0">
          <BilingualText vi="Xem lại đáp án & Giải thích chi tiết" en="Answer review & Detailed explanations" />
        </h2>

        {result.items.map((item, idx) => (
          <article
            key={item.questionId}
            className={`rounded-2xl border p-5 sm:p-6 bg-white shadow-2xs space-y-3 ${
              item.isCorrect ? 'border-emerald-200' : 'border-rose-200'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">
                  <BilingualText vi={`Câu ${idx + 1}`} en={`Question ${idx + 1}`} />
                </span>
                <h3 className="text-sm sm:text-base font-extrabold text-[#253044] m-0">
                  <BilingualText vi={item.promptVi || item.prompt} en={item.promptEn || item.prompt} />
                </h3>
              </div>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                  item.isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {item.isCorrect ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                <BilingualText vi={item.isCorrect ? 'Đúng' : 'Chưa đúng'} en={item.isCorrect ? 'Correct' : 'Incorrect'} />
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80">
                <span className="block text-[10px] font-bold uppercase text-[#64748B] mb-0.5">
                  <BilingualText vi="Đáp án bạn chọn" en="Your answer" />
                </span>
                <strong className={item.isCorrect ? 'text-emerald-800' : 'text-rose-700'}>
                  {answerLabel(item.userAnswer, item.options)}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                <span className="block text-[10px] font-bold uppercase text-emerald-800 mb-0.5">
                  <BilingualText vi="Đáp án đúng" en="Correct answer" />
                </span>
                <strong className="text-emerald-900">{answerLabel(item.correctAnswer, item.options)}</strong>
              </div>
            </div>

            {(item.explanationVi || item.explanationEn) && (
              <div className="p-3.5 rounded-xl bg-[#FFFDF8] border border-[#EFE6D8] text-xs sm:text-sm text-[#475569] leading-relaxed">
                <strong className="text-[#EA580C] mr-1.5">
                  <BilingualText vi="Giải thích:" en="Explanation:" />
                </strong>
                <BilingualText vi={item.explanationVi || item.explanationEn} en={item.explanationEn || item.explanationVi} />
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export default TrialQuizPage;
