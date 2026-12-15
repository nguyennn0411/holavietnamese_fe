/**
 * Màn làm bài kiểm tra cuối cấp của lộ trình (toàn trang, đồng bộ giao diện Lesson Quiz).
 */
import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { Modal } from '@/shared/components/common/Modal';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { QuizProgressPanel } from '@/features/learning/quiz/components/QuizProgressPanel';
import { MediaPlayer } from '@/features/learning/shared/components/MediaPlayer';
import { QuestionInput } from '@/features/learning/shared/components/QuestionInput';
import { answerPresent } from '@/features/learning/shared/utils/answerUtils';

const QUESTION_TYPE_LABELS = {
  MULTIPLE_CHOICE: ['TRẮC NGHIỆM', 'MULTIPLE CHOICE'],
  SINGLE_CHOICE: ['TRẮC NGHIỆM', 'MULTIPLE CHOICE'],
  MULTIPLE_SELECT: ['CHỌN NHIỀU ĐÁP ÁN', 'MULTIPLE SELECT'],
  MULTI_SELECT: ['CHỌN NHIỀU ĐÁP ÁN', 'MULTIPLE SELECT'],
  TRUE_FALSE: ['ĐÚNG / SAI', 'TRUE / FALSE'],
  FILL_BLANK: ['ĐIỀN VÀO CHỖ TRỐNG', 'FILL IN THE BLANK'],
  FILL_IN_THE_BLANK: ['ĐIỀN VÀO CHỖ TRỐNG', 'FILL IN THE BLANK'],
  MATCHING: ['NỐI CẶP', 'MATCHING'],
  REORDER: ['SẮP XẾP CÂU', 'SENTENCE ORDERING'],
  REORDER_SENTENCE: ['SẮP XẾP CÂU', 'SENTENCE ORDERING'],
  IMAGE_CHOICE: ['CHỌN HÌNH ẢNH', 'IMAGE SELECTION'],
  AUDIO_CHOICE: ['NGHE HIỂU', 'LISTENING'],
};

export function PathAssessmentAttempt({ attempt, answers, onAnswer, onSubmit, onExit, busy, error }) {
  const language = useTextLanguage();
  const isVi = language === 'vi';
  const [index, setIndex] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const heading = useRef(null);

  const questions = attempt?.questions || [];
  const passingScore = attempt?.passingScore;
  const question = questions[index];
  const isAnswered = item => answerPresent(answers[item.questionId]);
  const answeredCount = questions.filter(isAnswered).length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;
  const isLast = index === questions.length - 1;

  const moveTo = (nextIndex) => {
    if (nextIndex < 0 || nextIndex >= questions.length) return;
    setIndex(nextIndex);
    window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };

  if (!question) return null;

  const typePair = QUESTION_TYPE_LABELS[question.questionType] || ['CÂU HỎI', 'QUESTION'];
  const typeLabel = isVi ? typePair[0] : typePair[1];

  const handleConfirmSubmit = () => {
    if (!allAnswered || busy || confirmExit) return;
    setConfirmSubmit(false);
    onSubmit();
  };

  return (
    <section
      translate="no"
      className="notranslate quiz-workspace-container path-assessment-workspace w-full max-w-none mx-auto py-4 space-y-6"
      aria-label={bilingualLabel('Bài kiểm tra tổng kết lộ trình', 'Level-up final assessment')}
    >
      {/* 1. Sticky Lesson-Quiz-Style Header */}
      <header className="sticky top-4 z-30 bg-white/95 backdrop-blur-md rounded-2xl border border-[#E8E5DF] p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#FFF0DC] text-[#C2410C] flex items-center justify-center shrink-0 border border-[#FFCD00]/50 shadow-2xs font-bold text-xs">
            <Award size={16} aria-hidden="true" />
          </span>
          <div className="truncate">
            <h1 className="text-sm sm:text-base font-black text-[#253044] truncate m-0">
              <BilingualText vi="Bài kiểm tra tổng kết lộ trình" en="Learning path final assessment" />
            </h1>
            <p className="text-[11px] text-[#64748B] m-0 font-medium">
              <BilingualText
                vi={`Câu ${index + 1} / ${questions.length} · Đã làm: ${answeredCount}/${questions.length} câu`}
                en={`Question ${index + 1} / ${questions.length} · Answered: ${answeredCount}/${questions.length}`}
              />
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
          {passingScore != null && (
            <span className="path-assessment-threshold">
              <ShieldCheck size={13} aria-hidden="true" />
              <span>{isVi ? `Điểm đạt: ${passingScore}%` : `Passing: ${passingScore}%`}</span>
            </span>
          )}
          <button
            type="button"
            className="path-assessment-exit-btn"
            disabled={busy}
            onClick={() => setConfirmExit(true)}
          >
            <LogOut size={14} aria-hidden="true" />
            <span>{isVi ? 'Thoát' : 'Exit'}</span>
          </button>
        </div>
      </header>

      {/* 2. Progress Bar & Numbered Question Navigator */}
      <QuizProgressPanel
        questions={questions}
        index={index}
        isAnswered={isAnswered}
        onJump={moveTo}
        disabled={busy || confirmExit || confirmSubmit}
      />

      {error && (
        <div className="learning-path-inline-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* 3. Main Question Card (exact Lesson Quiz styling) */}
      <article
        key={question.questionId}
        translate="no"
        className="notranslate quiz-question card bg-white rounded-3xl border border-[#E8E5DF] p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E5DF]/40 pb-4">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#FFF0DC] text-[#C2410C] font-black text-xs uppercase tracking-wider border border-[#FFCD00]/50">
              {isVi ? `Câu ${index + 1}` : `Question ${index + 1}`} · {typeLabel}
            </span>
            {question.points != null && (
              <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 font-bold text-xs">
                {question.points} {isVi ? 'điểm' : (question.points === 1 ? 'pt' : 'pts')}
              </span>
            )}
          </div>

          <span className="text-xs text-[#64748B] font-medium">
            {isVi
              ? `${answeredCount}/${questions.length} câu đã trả lời`
              : `${answeredCount}/${questions.length} answered`}
          </span>
        </div>

        <div className="space-y-3">
          <h2 ref={heading} tabIndex={-1} className="text-lg sm:text-xl md:text-2xl font-black text-[#253044] leading-snug outline-none">
            {isVi ? (question.promptVi || question.prompt) : (question.prompt || question.promptVi)}
          </h2>

          {question.imageUrl && (
            <div className="rounded-2xl border border-[#E8E5DF]/60 overflow-hidden bg-[#FFFDF9] p-3 max-h-80 flex justify-center shadow-2xs">
              <ContentImage
                className="question-media max-h-72 w-auto object-contain rounded-xl"
                src={question.imageUrl}
                alt={bilingualLabel('Hình minh họa câu hỏi', 'Question illustration')}
              />
            </div>
          )}

          {question.audioUrl && (
            <div className="pt-1">
              <MediaPlayer audioUrl={question.audioUrl} />
            </div>
          )}
        </div>

        <div className="pt-2">
          <QuestionInput
            key={question.questionId}
            question={question}
            answer={answers[question.questionId]}
            disabled={busy || confirmExit || confirmSubmit}
            onChange={answer => onAnswer(question.questionId, answer)}
          />
        </div>
      </article>

      {isLast && !allAnswered && (
        <p className="path-assessment-hint" role="status">
          <AlertCircle size={15} aria-hidden="true" />
          <span>
            {isVi
              ? `Vui lòng trả lời nốt ${questions.length - answeredCount} câu còn lại trước khi nộp bài.`
              : `Please answer the remaining ${questions.length - answeredCount} question(s) before submitting.`}
          </span>
        </p>
      )}

      {/* 4. Bottom Navigation Dock (matching Lesson Quiz) */}
      <div className="lesson-navigation flex items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-[#E8E5DF] shadow-xs">
        <button
          type="button"
          disabled={busy || confirmExit || confirmSubmit || index === 0}
          onClick={() => moveTo(index - 1)}
          className="path-assessment-nav-btn path-assessment-nav-btn--secondary"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>{isVi ? 'Câu trước' : 'Previous'}</span>
        </button>

        <span className="text-xs text-[#64748B] font-medium hidden sm:inline-block text-center">
          {isVi
            ? 'Bạn có thể chuyển tự do giữa các câu và kiểm tra lại trước khi nộp'
            : 'Navigate freely between questions and review before submitting'}
        </span>

        {isLast ? (
          <button
            type="button"
            disabled={busy || confirmExit || confirmSubmit || !allAnswered}
            onClick={() => setConfirmSubmit(true)}
            className="path-assessment-nav-btn path-assessment-nav-btn--primary"
          >
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>{busy ? (isVi ? 'Đang nộp…' : 'Submitting…') : (isVi ? 'Nộp bài →' : 'Submit →')}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || confirmExit || confirmSubmit}
            onClick={() => moveTo(index + 1)}
            className="path-assessment-nav-btn path-assessment-nav-btn--primary"
          >
            <span>{isVi ? 'Câu tiếp theo' : 'Next'}</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 5. Submit Confirmation Dialog */}
      {confirmSubmit && (
        <Modal
          title={bilingualLabel('Xác nhận nộp bài kiểm tra?', 'Confirm assessment submission?')}
          busy={busy}
          onClose={() => setConfirmSubmit(false)}
        >
          <div className="path-assessment-modal-body">
            <div className="path-assessment-modal-summary">
              <p>
                <strong>
                  <BilingualText
                    vi={`Bạn đã hoàn thành ${answeredCount} / ${questions.length} câu hỏi.`}
                    en={`You have answered ${answeredCount} / ${questions.length} questions.`}
                  />
                </strong>
              </p>
              {passingScore != null && (
                <p>
                  <BilingualText
                    vi={`Ngưỡng điểm đạt yêu cầu là ${passingScore}%. Sau khi nộp, hệ thống sẽ chấm điểm và hiển thị chi tiết đáp án.`}
                    en={`The passing threshold is ${passingScore}%. After submitting, your assessment will be graded with detailed answer review.`}
                  />
                </p>
              )}
            </div>
            <div className="path-assessment-modal-actions">
              <button
                type="button"
                className="path-assessment-nav-btn path-assessment-nav-btn--secondary"
                disabled={busy}
                onClick={() => setConfirmSubmit(false)}
              >
                <BilingualText vi="Kiểm tra lại bài" en="Review answers" />
              </button>
              <button
                type="button"
                className="path-assessment-nav-btn path-assessment-nav-btn--primary"
                disabled={busy || !allAnswered}
                onClick={handleConfirmSubmit}
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                <BilingualText vi={busy ? 'Đang nộp…' : 'Xác nhận nộp'} en={busy ? 'Submitting…' : 'Confirm submission'} />
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* 6. Intentional Exit / Forfeit Confirmation Dialog */}
      {confirmExit && (
        <Modal
          title={bilingualLabel('Xác nhận thoát bài kiểm tra?', 'Confirm leaving the assessment?')}
          busy={busy}
          onClose={() => setConfirmExit(false)}
        >
          <div className="path-assessment-modal-body">
            <div className="path-assessment-modal-warning" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <p>
                <BilingualText
                  vi="Nếu thoát bây giờ, lượt làm bài này sẽ bị hủy và tính 0%. Bạn có chắc chắn muốn rời khỏi bài kiểm tra?"
                  en="If you leave now, this attempt will be forfeited and receive a score of 0%. Are you sure you want to exit?"
                />
              </p>
            </div>
            <div className="path-assessment-modal-actions">
              <button
                type="button"
                className="path-assessment-nav-btn path-assessment-nav-btn--secondary"
                disabled={busy}
                onClick={() => setConfirmExit(false)}
              >
                <BilingualText vi="Tiếp tục làm bài" en="Keep working" />
              </button>
              <button
                type="button"
                className="path-assessment-nav-btn path-assessment-nav-btn--danger"
                disabled={busy}
                onClick={onExit}
              >
                <BilingualText vi="Thoát bài kiểm tra" en="Leave assessment" />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
