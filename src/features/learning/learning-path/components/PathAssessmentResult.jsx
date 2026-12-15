/**
 * Kết quả bài kiểm tra cuối cấp (đạt / chưa đạt) đồng bộ giao diện Lesson Quiz Result.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Info,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { MediaPlayer } from '@/features/learning/shared/components/MediaPlayer';
import { answerLabel, answerPresent } from '@/features/learning/shared/utils/answerUtils';

const QUESTION_TYPE_LABELS = {
  MULTIPLE_CHOICE: ['Trắc nghiệm', 'Multiple choice'],
  SINGLE_CHOICE: ['Trắc nghiệm', 'Multiple choice'],
  MULTIPLE_SELECT: ['Chọn nhiều đáp án', 'Multiple select'],
  MULTI_SELECT: ['Chọn nhiều đáp án', 'Multiple select'],
  TRUE_FALSE: ['Đúng / Sai', 'True / False'],
  FILL_BLANK: ['Điền vào chỗ trống', 'Fill in the blank'],
  FILL_IN_THE_BLANK: ['Điền vào chỗ trống', 'Fill in the blank'],
  MATCHING: ['Nối cặp', 'Matching'],
  REORDER: ['Sắp xếp câu', 'Sentence ordering'],
  REORDER_SENTENCE: ['Sắp xếp câu', 'Sentence ordering'],
  IMAGE_CHOICE: ['Chọn hình ảnh', 'Image selection'],
  AUDIO_CHOICE: ['Nghe hiểu', 'Listening'],
};

function formatTopicLabel(topic, isVi) {
  if (!topic) return null;
  if (String(topic).trim().toLowerCase() === 'final') {
    return isVi ? 'Tổng hợp cuối khóa' : 'Course review';
  }
  return topic;
}

export function PathAssessmentResult({ assessment, onClose, onShowNextPath, onRetry, busy = false }) {
  const language = useTextLanguage();
  const isVi = language === 'vi';
  const [reviewFilter, setReviewFilter] = useState('ALL');
  const {
    status,
    outcome,
    latestResult,
    score,
    passingScore,
    currentLevel,
    nextLevel,
    nextCourses,
    review,
    questions,
    totalQuestions,
    correctCount,
    incorrectCount,
    unansweredCount,
  } = assessment;

  const resolvedOutcome = outcome || latestResult?.outcome;
  const isForfeited = resolvedOutcome === 'FORFEITED';
  const passed = !isForfeited && status === 'COMPLETED';
  const percentage = isForfeited ? 0 : Math.min(100, Math.max(0, Math.round(Number(score) || 0)));
  const nextPathAvailable = passed && nextLevel && nextCourses?.length > 0;
  const hasDetailedQuestions = !isForfeited && Array.isArray(questions) && questions.length > 0;
  const hasCounts = !isForfeited && totalQuestions != null && correctCount != null;
  const hasLegacyReview = !isForfeited && !hasDetailedQuestions && Array.isArray(review) && review.length > 0;

  const questionStats = useMemo(() => {
    if (!hasDetailedQuestions) return { all: 0, correct: 0, incorrect: 0 };
    const correct = questions.filter(q => Boolean(q.isCorrect)).length;
    return { all: questions.length, correct, incorrect: questions.length - correct };
  }, [hasDetailedQuestions, questions]);

  const filteredQuestions = useMemo(() => {
    if (!hasDetailedQuestions) return [];
    if (reviewFilter === 'CORRECT') return questions.filter(q => Boolean(q.isCorrect));
    if (reviewFilter === 'INCORRECT') return questions.filter(q => !q.isCorrect);
    return questions;
  }, [hasDetailedQuestions, questions, reviewFilter]);

  const ringBackground = isForfeited || percentage === 0
    ? '#E2E8F0'
    : `conic-gradient(${passed ? '#07835E' : '#F97316'} ${percentage * 3.6}deg, #E8E5DF 0deg)`;

  return (
    <section
      className={`quiz-result-screen path-assessment-result-screen w-full max-w-none mx-auto py-4 space-y-6 ${isForfeited ? 'is-forfeited' : passed ? 'is-passed' : 'is-failed'}`}
      aria-label={isVi ? 'Kết quả bài kiểm tra tổng kết lộ trình' : 'Level-up assessment result'}
    >
      {/* Top Return Bar */}
      <div className="path-assessment-result-screen__topbar">
        <button type="button" className="path-assessment-back-link" onClick={onClose}>
          <ArrowLeft size={15} aria-hidden="true" />
          <BilingualText vi="Về lộ trình học" en="Back to learning path" />
        </button>
      </div>

      {/* Main Quiz-style Result Card */}
      <div className="quiz-result card path-assessment-result-card">
        <span className={`path-assessment-result-card__pill ${isForfeited ? 'is-forfeited' : passed ? 'is-passed' : 'is-failed'}`}>
          {isForfeited ? (
            <LogOut size={15} aria-hidden="true" />
          ) : passed ? (
            <Trophy size={15} aria-hidden="true" />
          ) : (
            <AlertCircle size={15} aria-hidden="true" />
          )}
          <span>
            {isForfeited
              ? (isVi ? 'Đã thoát bài kiểm tra' : 'Assessment abandoned')
              : passed
                ? (isVi ? 'Đã đạt yêu cầu' : 'Assessment Passed')
                : (isVi ? 'Cần ôn tập thêm' : 'Needs More Practice')}
          </span>
        </span>

        <h1 className="path-assessment-result-card__title">
          <BilingualText vi="Kết quả bài kiểm tra tổng kết lộ trình" en="Learning Path Final Assessment Result" />
        </h1>

        {passed && currentLevel && nextLevel && (
          <div className="path-assessment-result-card__progression">
            <span>{currentLevel}</span>
            <ArrowRight size={14} aria-hidden="true" />
            <strong>{nextLevel}</strong>
          </div>
        )}

        {/* Circular Score Ring (matching Lesson Quiz) */}
        <div className="path-assessment-result-card__ring-wrap">
          <div
            className="quiz-score-ring path-assessment-score-ring"
            style={{ background: ringBackground }}
          >
            <div className="path-assessment-score-ring__inner">
              <span className="path-assessment-score-ring__label">
                {isVi ? 'Kết quả' : 'Score'}
              </span>
              <strong className="path-assessment-score-ring__value">{percentage}%</strong>
              <span className="path-assessment-score-ring__status">
                {isForfeited
                  ? (isVi ? 'Đã thoát' : 'Exited')
                  : passed
                    ? (isVi ? 'Đã đạt' : 'Passed')
                    : (isVi ? 'Chưa đạt' : 'Not passed')}
              </span>
            </div>
          </div>
        </div>

        <div className="path-assessment-result-card__threshold">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>
            <BilingualText
              vi={`Ngưỡng điểm đạt: ${passingScore}%`}
              en={`Passing threshold: ${passingScore}%`}
            />
          </span>
        </div>

        {/* 3 KPI Breakdown Cards (only when real backend counts exist) */}
        {hasCounts && (
          <div className="path-assessment-result-kpis">
            <div className="path-assessment-result-kpi is-correct">
              <span><BilingualText vi="Câu đúng" en="Correct" /></span>
              <strong>{correctCount}</strong>
            </div>
            <div className="path-assessment-result-kpi is-incorrect">
              <span><BilingualText vi="Câu sai" en="Incorrect" /></span>
              <strong>{incorrectCount ?? Math.max(0, totalQuestions - correctCount - (unansweredCount || 0))}</strong>
            </div>
            <div className="path-assessment-result-kpi is-unanswered">
              <span><BilingualText vi="Chưa làm" en="Unanswered" /></span>
              <strong>{unansweredCount ?? 0}</strong>
            </div>
          </div>
        )}

        <p className="path-assessment-result-card__copy">
          {isForfeited ? (
            <BilingualText
              vi="Bạn đã rời khỏi bài kiểm tra trước khi nộp bài. Lượt kiểm tra này được ghi nhận 0 điểm. Trình độ và tiến độ học tập của bạn vẫn được giữ nguyên."
              en="You exited the assessment before submitting. This attempt was recorded as 0%. Your proficiency level and learning progress remain unchanged."
            />
          ) : nextPathAvailable ? (
            <BilingualText
              vi={`Chúc mừng! Bạn đã hoàn thành lộ trình${currentLevel ? ` ${currentLevel}` : ''}. Lộ trình ${nextLevel} đã sẵn sàng để bạn xem, chọn khóa học và xác nhận áp dụng.`}
              en={`Congratulations! You completed your${currentLevel ? ` ${currentLevel}` : ''} path. Your ${nextLevel} path is ready to review, customize, and apply.`}
            />
          ) : passed ? (
            <BilingualText
              vi={`Chúc mừng! Bạn đã hoàn thành lộ trình${currentLevel ? ` ${currentLevel}` : ''} hiện tại.`}
              en={`Congratulations! You completed your current${currentLevel ? ` ${currentLevel}` : ''} learning path.`}
            />
          ) : (
            <BilingualText
              vi="Trình độ hiện tại và tiến độ học của bạn vẫn được giữ nguyên. Hãy ôn lại các nội dung gợi ý bên dưới rồi thử lại."
              en="Your current proficiency level and learning progress remain unchanged. Review the answers below and retake the assessment when ready."
            />
          )}
        </p>

        <div className="path-assessment-result-card__actions">
          {isForfeited ? (
            <>
              {onRetry && (
                <button
                  type="button"
                  className="path-assessment-nav-btn path-assessment-nav-btn--primary"
                  disabled={busy}
                  onClick={onRetry}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <BilingualText vi="Làm lại bài kiểm tra" en="Retake assessment" />
                </button>
              )}
              <button
                type="button"
                className="path-assessment-nav-btn path-assessment-nav-btn--secondary"
                onClick={onClose}
              >
                <BilingualText vi="Về lộ trình học" en="Return to learning path" />
              </button>
            </>
          ) : (
            <>
              {nextPathAvailable && (
                <button
                  type="button"
                  className="path-assessment-nav-btn path-assessment-nav-btn--primary"
                  onClick={onShowNextPath}
                >
                  <BilingualText vi={`Xem lộ trình ${nextLevel}`} en={`View ${nextLevel} path`} />
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}

              {!passed && onRetry && (
                <button
                  type="button"
                  className="path-assessment-nav-btn path-assessment-nav-btn--primary"
                  disabled={busy}
                  onClick={onRetry}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <BilingualText vi="Làm lại bài kiểm tra" en="Retake assessment" />
                </button>
              )}

              {(hasDetailedQuestions || hasLegacyReview) && (
                <button
                  type="button"
                  className="path-assessment-nav-btn path-assessment-nav-btn--secondary"
                  onClick={() => document.getElementById('path-assessment-review-answers')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                >
                  <BookOpen size={14} aria-hidden="true" />
                  <BilingualText vi="Xem chi tiết đáp án" en="Review answers" />
                </button>
              )}

              <button
                type="button"
                className={`path-assessment-nav-btn ${nextPathAvailable || (!passed && onRetry) ? 'path-assessment-nav-btn--secondary' : 'path-assessment-nav-btn--primary'}`}
                onClick={onClose}
              >
                <BilingualText
                  vi={nextPathAvailable ? 'Để sau' : 'Về lộ trình học'}
                  en={nextPathAvailable ? 'Later' : 'Return to learning path'}
                />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Compact info card for abandoned attempts */}
      {isForfeited && (
        <div className="path-assessment-forfeited-note" role="status">
          <Info size={16} aria-hidden="true" />
          <p>
            <BilingualText
              vi="Chi tiết đáp án sẽ được hiển thị sau khi bạn hoàn thành và nộp bài kiểm tra."
              en="Detailed answers will be displayed after you complete and submit the assessment."
            />
          </p>
        </div>
      )}

      {/* Detailed Answer Review (Quiz-aligned expandable cards) */}
      {hasDetailedQuestions && (
        <section className="path-assessment-result-review" id="path-assessment-review-answers" aria-label={isVi ? 'Xem lại câu trả lời' : 'Answer review'}>
          <div className="path-assessment-result-review__head">
            <BookOpen size={18} className="text-[#F97316]" aria-hidden="true" />
            <div>
              <h2>
                <BilingualText vi="Xem lại câu trả lời và đáp án" en="Review answers and solutions" />
              </h2>
              <p>
                <BilingualText
                  vi="Đối chiếu câu trả lời của bạn với đáp án chính xác của hệ thống."
                  en="Compare your submitted answers with the correct solutions."
                />
              </p>
            </div>
          </div>

          <div className="path-assessment-review-filters" role="tablist" aria-label={isVi ? 'Lọc câu hỏi' : 'Filter questions'}>
            <button
              type="button"
              role="tab"
              aria-selected={reviewFilter === 'ALL'}
              className={`path-assessment-review-filter ${reviewFilter === 'ALL' ? 'is-active' : ''}`}
              onClick={() => setReviewFilter('ALL')}
            >
              <BilingualText vi={`Tất cả (${questionStats.all})`} en={`All (${questionStats.all})`} />
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reviewFilter === 'CORRECT'}
              className={`path-assessment-review-filter ${reviewFilter === 'CORRECT' ? 'is-active' : ''}`}
              onClick={() => setReviewFilter('CORRECT')}
            >
              <BilingualText vi={`Đúng (${questionStats.correct})`} en={`Correct (${questionStats.correct})`} />
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={reviewFilter === 'INCORRECT'}
              className={`path-assessment-review-filter ${reviewFilter === 'INCORRECT' ? 'is-active' : ''}`}
              onClick={() => setReviewFilter('INCORRECT')}
            >
              <BilingualText vi={`Chưa đúng (${questionStats.incorrect})`} en={`Incorrect (${questionStats.incorrect})`} />
            </button>
          </div>

          <div className="path-assessment-review-cards">
            {filteredQuestions.map((q, qIdx) => {
              const isCorrect = Boolean(q.isCorrect);
              const isUnanswered = !isCorrect && !answerPresent(q.answer);
              const typePair = QUESTION_TYPE_LABELS[q.questionType] || ['Câu hỏi', 'Question'];
              const typeLabel = isVi ? typePair[0] : typePair[1];
              const topicLabel = formatTopicLabel(q.topic, isVi);
              const submittedLabel = answerPresent(q.answer)
                ? answerLabel(q.answer, q.options || [])
                : (isVi ? 'Chưa trả lời' : 'Not answered');
              const correctLabel = q.correctAnswer ? answerLabel(q.correctAnswer, q.options || []) : '';

              const selectedOptionIds = new Set(
                [
                  ...(Array.isArray(q.answer?.optionIds) ? q.answer.optionIds : []),
                  ...(q.answer?.optionId != null ? [q.answer.optionId] : []),
                ].map(String)
              );
              const correctOptionIds = new Set(
                [
                  ...(Array.isArray(q.correctAnswer?.optionIds) ? q.correctAnswer.optionIds : []),
                  ...(q.correctAnswer?.optionId != null ? [q.correctAnswer.optionId] : []),
                ].map(String)
              );
              const showOptionGrid = Array.isArray(q.options)
                && q.options.length > 0
                && (selectedOptionIds.size > 0 || correctOptionIds.size > 0);

              return (
                <details
                  key={q.questionId || qIdx}
                  className="answer-review card path-assessment-review-card"
                  open={!isCorrect}
                >
                  <summary className="path-assessment-review-card__summary">
                    <div className="path-assessment-review-card__lead">
                      <span
                        className={`path-assessment-review-card__mark ${isCorrect ? 'is-correct' : isUnanswered ? 'is-unanswered' : 'is-incorrect'}`}
                        aria-hidden="true"
                      >
                        {isCorrect ? '✓' : isUnanswered ? '–' : '✕'}
                      </span>
                      <div className="path-assessment-review-card__title-wrap">
                        <div className="path-assessment-review-card__meta">
                          <span className="q-num">{isVi ? `Câu ${qIdx + 1}` : `Question ${qIdx + 1}`}</span>
                          <span className="q-type">{typeLabel}</span>
                          <span className={`q-status ${isCorrect ? 'is-correct' : isUnanswered ? 'is-unanswered' : 'is-incorrect'}`}>
                            {isCorrect
                              ? (isVi ? 'Chính xác' : 'Correct')
                              : isUnanswered
                                ? (isVi ? 'Chưa trả lời' : 'Unanswered')
                                : (isVi ? 'Chưa đúng' : 'Incorrect')}
                          </span>
                          {topicLabel && <span className="q-topic">{topicLabel}</span>}
                        </div>
                        <h3>{isVi ? (q.promptVi || q.prompt) : (q.prompt || q.promptVi)}</h3>
                      </div>
                    </div>
                    <span className="path-assessment-review-card__chevron" aria-hidden="true">▼</span>
                  </summary>

                  <div className="path-assessment-review-card__body">
                    {q.imageUrl && (
                      <div className="path-assessment-review-card__media">
                        <ContentImage
                          src={q.imageUrl}
                          alt={bilingualLabel('Hình minh họa câu hỏi', 'Question illustration')}
                        />
                      </div>
                    )}

                    {q.audioUrl && (
                      <div className="path-assessment-review-card__audio">
                        <MediaPlayer audioUrl={q.audioUrl} />
                      </div>
                    )}

                    {showOptionGrid && (
                      <ul className="path-assessment-review-options">
                        {q.options.map((opt, optIdx) => {
                          const optId = String(opt.id ?? opt.optionId ?? optIdx);
                          const isOptCorrect = correctOptionIds.has(optId);
                          const isOptSelected = selectedOptionIds.has(optId);
                          const optionClass = isOptCorrect
                            ? 'is-correct'
                            : isOptSelected
                              ? 'is-incorrect-selected'
                              : '';
                          return (
                            <li key={optId} className={`path-assessment-review-option ${optionClass}`}>
                              <span>{isVi ? (opt.textVi || opt.text || opt.label) : (opt.text || opt.textVi || opt.label)}</span>
                              {isOptCorrect && (
                                <small>{isVi ? 'Đáp án đúng' : 'Correct'}</small>
                              )}
                              {!isOptCorrect && isOptSelected && (
                                <small>{isVi ? 'Bạn đã chọn' : 'Your choice'}</small>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <div className={`path-assessment-review-box ${isCorrect ? 'is-correct' : isUnanswered ? 'is-unanswered' : 'is-incorrect'}`}>
                      <span className="path-assessment-review-box__label">
                        {isVi ? 'Bạn trả lời:' : 'Your answer:'}
                      </span>
                      <strong>{submittedLabel}</strong>
                    </div>

                    {!isCorrect && correctLabel && (
                      <div className="path-assessment-review-box is-correct">
                        <span className="path-assessment-review-box__label">
                          {isVi ? 'Đáp án chính xác:' : 'Correct answer:'}
                        </span>
                        <strong>{correctLabel}</strong>
                      </div>
                    )}

                    {(q.explanationVi || q.explanation) && (
                      <div className="path-assessment-review-explanation">
                        <span>{isVi ? 'Giải thích:' : 'Explanation:'}</span>
                        <p>{isVi ? (q.explanationVi || q.explanation) : (q.explanation || q.explanationVi)}</p>
                      </div>
                    )}

                    {(q.course || q.lesson) && (
                      <Link
                        className="path-assessment-review__link"
                        to={q.course && q.lesson ? `/courses/${q.course.id}/lessons/${q.lesson.id}` : q.course ? `/courses/${q.course.id}` : '/learning-path'}
                      >
                        <span>
                          {isVi
                            ? [q.course?.titleVi || q.course?.title, q.lesson?.titleVi || q.lesson?.title].filter(Boolean).join(' · ')
                            : [q.course?.titleEn || q.course?.title, q.lesson?.titleEn || q.lesson?.title].filter(Boolean).join(' · ')}
                        </span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      )}

      {/* Historical fallback (pre-V96 attempts lacking detailed question snapshots) */}
      {hasLegacyReview && (
        <section className="path-assessment-result-review" id="path-assessment-review-answers" aria-label={isVi ? 'Nội dung cần ôn tập' : 'Topics to review'}>
          <div className="path-assessment-result-review__head">
            <BookOpen size={18} className="text-[#F97316]" aria-hidden="true" />
            <div>
              <h2>
                <BilingualText
                  vi={`Nội dung cần ôn tập (${review.length})`}
                  en={`Topics to review (${review.length})`}
                />
              </h2>
            </div>
          </div>
          <ul className="path-assessment-review__list">
            {review.map(({ questionId, prompt, promptVi, topic, lesson, course }) => {
              const topicLabel = formatTopicLabel(topic, isVi);
              return (
                <li key={questionId} className="path-assessment-review__item">
                  <strong>{isVi ? (promptVi || prompt) : (prompt || promptVi)}</strong>
                  {topicLabel && <span className="path-assessment-review__topic">{topicLabel}</span>}
                  {(course || lesson) && (
                    <Link
                      className="path-assessment-review__link"
                      to={course && lesson ? `/courses/${course.id}/lessons/${lesson.id}` : course ? `/courses/${course.id}` : '/learning-path'}
                    >
                      <span>
                        {isVi
                          ? [course?.titleVi || course?.title, lesson?.titleVi || lesson?.title].filter(Boolean).join(' · ')
                          : [course?.titleEn || course?.title, lesson?.titleEn || lesson?.title].filter(Boolean).join(' · ')}
                      </span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </section>
  );
}
