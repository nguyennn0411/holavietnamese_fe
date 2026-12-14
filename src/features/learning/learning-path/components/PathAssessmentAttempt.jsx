/**
 * Màn làm bài kiểm tra cuối cấp của lộ trình.
 */
import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { Modal } from '@/shared/components/common/Modal';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { QuizProgressPanel } from '@/features/learning/quiz/components/QuizProgressPanel';
import { MediaPlayer } from '@/features/learning/shared/components/MediaPlayer';
import { QuestionInput } from '@/features/learning/shared/components/QuestionInput';
import { answerPresent } from '@/features/learning/shared/utils/answerUtils';

export function PathAssessmentAttempt({ attempt, answers, onAnswer, onSubmit, onExit, busy, error }) {
  const [index, setIndex] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);
  const heading = useRef(null);
  const { questions, passingScore } = attempt;
  const question = questions[index];
  const isAnswered = item => answerPresent(answers[item.questionId]);
  const allAnswered = questions.every(isAnswered);
  const isLast = index === questions.length - 1;

  const moveTo = (nextIndex) => {
    setIndex(nextIndex);
    window.requestAnimationFrame(() => heading.current?.focus());
  };

  return (
    <Modal
      title={bilingualLabel('Bài kiểm tra lên trình độ', 'Level-up assessment')}
      className="path-assessment-dialog"
      busy={busy}
      onClose={() => setConfirmExit(true)}
    >
      <form className="path-assessment-workspace space-y-4" onSubmit={event => {
        event.preventDefault();
        if (isLast && allAnswered && !busy && !confirmExit) onSubmit();
      }}>
        <p className="text-sm text-stone-600">
          <BilingualText vi={`Cần đạt từ ${passingScore}%`} en={`${passingScore}% required to pass`} />
        </p>
        <QuizProgressPanel questions={questions} index={index} isAnswered={isAnswered} onJump={moveTo} disabled={busy || confirmExit} />

        {error && <p className="learning-path-inline-error" role="alert">{error}</p>}

        <article className="quiz-question rounded-2xl border border-[var(--color-border)] bg-white p-4 sm:p-6">
          <span className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-800">
            <BilingualText vi={`Câu ${index + 1} / ${questions.length}`} en={`Question ${index + 1} of ${questions.length}`} />
          </span>
          <h3 ref={heading} tabIndex={-1} className="my-4 text-lg font-bold leading-relaxed text-[var(--color-ink)] sm:text-xl">
            <BilingualText vi={question.promptVi || question.prompt} en={question.prompt || question.promptVi} />
          </h3>
          {question.imageUrl && (
            <ContentImage
              className="mx-auto mb-4 max-h-64 w-auto max-w-full rounded-xl object-contain"
              src={question.imageUrl}
              alt={bilingualLabel('Hình minh họa câu hỏi', 'Question illustration')}
            />
          )}
          {question.audioUrl && <MediaPlayer audioUrl={question.audioUrl} />}
          <QuestionInput
            key={question.questionId}
            question={question}
            answer={answers[question.questionId]}
            disabled={busy || confirmExit}
            onChange={answer => onAnswer(question.questionId, answer)}
          />
        </article>

        {isLast && !allAnswered && (
          <p className="text-sm text-stone-600">
            <BilingualText vi="Trả lời các câu còn lại trước khi nộp bài." en="Answer the remaining questions before submitting." />
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className="button secondary" disabled={busy || confirmExit || index === 0} onClick={() => moveTo(index - 1)}>
            <ArrowLeft size={15} aria-hidden="true" />
            <BilingualText vi="Câu trước" en="Previous question" />
          </button>
          {isLast ? (
            <button type="submit" className="button primary" disabled={busy || confirmExit || !allAnswered}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <BilingualText vi="Nộp bài" en="Submit assessment" />
            </button>
          ) : (
            <button type="button" className="button primary" disabled={busy || confirmExit} onClick={() => moveTo(index + 1)}>
              <BilingualText vi="Câu tiếp theo" en="Next question" />
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {confirmExit && (
          <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4" aria-label={bilingualLabel('Xác nhận thoát bài kiểm tra', 'Confirm exiting the assessment')}>
            <p className="text-sm font-semibold text-amber-900" role="alert">
              <BilingualText
                vi="Nếu thoát bây giờ, lượt làm này sẽ được tính 0%."
                en="If you leave now, this attempt will receive a score of 0%."
              />
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirmExit(false)}>
                <BilingualText vi="Tiếp tục làm bài" en="Keep working" />
              </button>
              <button type="button" className="button danger" disabled={busy} onClick={onExit}>
                <BilingualText vi="Thoát bài kiểm tra" en="Leave assessment" />
              </button>
            </div>
          </section>
        )}
      </form>
    </Modal>
  );
}
