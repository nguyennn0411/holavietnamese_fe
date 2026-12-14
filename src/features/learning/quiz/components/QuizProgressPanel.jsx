/**
 * Bảng tiến độ khi làm bài kiểm tra: số câu đã trả lời, nhảy tới câu.
 */
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import './quiz-progress-panel.css';

/**
 * Quiz progress bar + question picker, shared by the course quiz and the trial quiz.
 * Each question shows its state: current (orange), answered (green), not answered yet.
 */
export function QuizProgressPanel({ questions, index, isAnswered, onJump, disabled = false }) {
  const total = Math.max(questions.length, 1);
  const answeredCount = questions.filter((q) => isAnswered(q)).length;
  const percent = Math.round((answeredCount / total) * 100);

  return (
    // translate="no": browser page translation swaps the count/percent text nodes, which then
    // stop updating (e.g. "67 %" shown while 28/30 are answered).
    <section translate="no" className="quiz-progress-panel notranslate" aria-label={bilingualLabel('Tiến độ làm bài', 'Quiz progress')}>
      <div className="quiz-progress-panel__head">
        <span className="quiz-progress-panel__title"><BilingualText vi="Tiến độ làm bài" en="Quiz progress" /></span>
        <span className="quiz-progress-panel__count">
          <BilingualText
            vi={`Đã trả lời ${answeredCount}/${questions.length} câu`}
            en={`${answeredCount} of ${questions.length} answered`}
          />
          <strong>{percent}%</strong>
        </span>
      </div>

      <div className="quiz-progress-panel__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className="quiz-progress-panel__jump">
        <span className="quiz-progress-panel__label"><BilingualText vi="Chọn câu" en="Jump to" /></span>
        <div className="quiz-progress-panel__list">
          {questions.map((q, qIdx) => {
            const current = qIdx === index;
            const answered = isAnswered(q);
            const state = current ? 'is-current' : answered ? 'is-answered' : 'is-todo';
            return (
              <button
                key={q.questionId ?? qIdx}
                type="button"
                className={`secondary quiz-jump-btn ${state}`}
                disabled={disabled}
                aria-current={current ? 'step' : undefined}
                onClick={() => onJump(qIdx)}
                title={bilingualLabel(
                  `Câu ${qIdx + 1}${answered ? ' · đã trả lời' : ''}`,
                  `Question ${qIdx + 1}${answered ? ' · answered' : ''}`,
                )}
              >
                {qIdx + 1}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
