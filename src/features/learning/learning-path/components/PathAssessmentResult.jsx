/**
 * Kết quả bài kiểm tra cuối cấp (đạt / chưa đạt).
 */
import { ArrowRight, BookOpen, Trophy } from 'lucide-react';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { Modal } from '@/shared/components/common/Modal';

export function PathAssessmentResult({ assessment, onClose, onReview, onShowNextPath }) {
  const { status, score, passingScore, nextLevel, nextCourses, review } = assessment;
  const passed = status === 'COMPLETED';
  const nextPathAvailable = passed && nextLevel && nextCourses?.length > 0;
  const canReview = !passed && review?.length > 0;
  const Icon = passed ? Trophy : BookOpen;

  return (
    <Modal title={bilingualLabel('Kết quả bài kiểm tra lên trình độ', 'Level-up assessment result')} onClose={onClose}>
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-sand)] px-5 py-6 text-center sm:py-8">
        <span className={`mx-auto inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold ${passed ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
          <Icon size={17} aria-hidden="true" />
          <BilingualText vi={passed ? 'Đã đạt' : 'Chưa đạt'} en={passed ? 'Passed' : 'Not passed'} />
        </span>
        <strong className="mt-3 block text-5xl font-black leading-tight text-[var(--color-ink)]">{score}%</strong>
        <p className="mt-1 text-sm font-medium text-stone-600">
          <BilingualText vi={`Cần đạt từ ${passingScore}%`} en={`${passingScore}% required to pass`} />
        </p>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[var(--color-ink)]">
          {nextPathAvailable ? (
            <BilingualText
              vi={`Bạn đã hoàn thành lộ trình hiện tại. Bạn có thể chọn khóa cho lộ trình ${nextLevel} ngay hoặc quay lại sau.`}
              en={`You completed your current path. You can choose courses for ${nextLevel} now or come back later.`}
            />
          ) : passed ? (
            <BilingualText vi="Bạn đã hoàn thành lộ trình hiện tại." en="You completed your current path." />
          ) : (
            <BilingualText
              vi="Bạn có thể ôn lại các câu chưa đúng và làm lại bài kiểm tra. Tiến độ học vẫn được lưu."
              en="Review the questions you missed and try again. Your learning progress is saved."
            />
          )}
        </p>
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className={`button ${nextPathAvailable || canReview ? 'secondary' : 'primary'}`} onClick={onClose}>
          <BilingualText vi={nextPathAvailable ? 'Để sau' : 'Về lộ trình'} en={nextPathAvailable ? 'Later' : 'Back to learning path'} />
        </button>
        {nextPathAvailable && (
          <button type="button" className="button primary" onClick={onShowNextPath}>
            <BilingualText vi={`Xem lộ trình ${nextLevel}`} en={`View ${nextLevel} path`} />
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        )}
        {canReview && (
          <button type="button" className="button primary" onClick={onReview}>
            <BilingualText vi="Xem câu cần ôn" en="Review missed questions" />
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    </Modal>
  );
}
