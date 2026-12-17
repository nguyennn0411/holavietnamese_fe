/**
 * Thanh tiêu đề câu hỏi gọn nhẹ: số thứ tự, loại câu hỏi bản địa hóa, điểm số và tiến độ trả lời.
 */
import { useTranslation } from 'react-i18next';
import { getQuestionTypeLabel } from '@/features/learning/shared/utils/questionTypes';

export function QuestionHeader({ index, questionType, points, answeredCount, totalCount }) {
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('vi');
  const typeLabel = getQuestionTypeLabel(questionType, isVi);

  return (
    <div className="question-card-header">
      <div className="question-card-header__meta">
        <span className="question-card-header__number">
          {isVi ? `Câu ${index + 1}` : `Question ${index + 1}`}
        </span>
        <span className="question-card-header__type">{typeLabel}</span>
        {points != null && (
          <span className="question-card-header__points">
            {points} {isVi ? 'điểm' : (points === 1 ? 'pt' : 'pts')}
          </span>
        )}
      </div>

      {totalCount > 0 && (
        <span className="question-card-header__progress">
          {isVi
            ? `${answeredCount}/${totalCount} đã trả lời`
            : `${answeredCount}/${totalCount} answered`}
        </span>
      )}
    </div>
  );
}
