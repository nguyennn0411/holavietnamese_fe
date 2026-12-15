/**
 * Hiển thị trạng thái của dữ liệu đang tải: khung chờ (skeleton), lỗi (kèm thử lại),
 * hoặc nội dung khi đã có dữ liệu.
 */
import { BilingualText, bilingualLabel, useTextLanguage } from '@/shared/components/common/BilingualText';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { isLearningAccessError, learningAccessMessage } from '@/features/learning/shared/utils/learningAccessErrors';

export function ResourceState({ resource, children, skeletonRows = 3, accessCourseId }) {
  useTextLanguage();
  const location = useLocation();

  // A lesson start can fail after its course metadata loaded. Never show that
  // stale content when enrollment or a prerequisite has since changed.
  if (isLearningAccessError(resource.error)) {
    return (
      <div className="state resource-error" role="alert">
        <span className="state-symbol" aria-hidden="true"><AlertCircle size={28} /></span>
        <h2><BilingualText vi="Nội dung chưa mở" en="Content is not available yet" /></h2>
        <p>{learningAccessMessage(resource.error.code)}</p>
        {accessCourseId && <Link className="button" to={`/courses/${accessCourseId}`}>
          <BilingualText vi="Xem khóa học" en="View course" />
        </Link>}
        <Link className="button" to="/learning-path">
          <BilingualText vi="Về lộ trình học" en="Back to learning path" />
        </Link>
        {resource.reload && <button onClick={resource.reload}>
          <RefreshCw size={16} /><BilingualText vi="Thử lại" en="Try again" />
        </button>}
      </div>
    );
  }

  if (resource.loading && !resource.data) {
    return (
      <div className="resource-skeleton" role="status" aria-label={bilingualLabel("Đang tải nội dung", "Loading content")}>
        <div className="skeleton skeleton--title" />
        {Array.from({ length: skeletonRows }, (_, index) => (
          <div className="skeleton skeleton--row" key={index} />
        ))}
      </div>
    );
  }

  if (resource.error && !resource.data) {
    return (
      <div className="state resource-error" role="alert">
        <span className="state-symbol" aria-hidden="true">
          <AlertCircle size={28} />
        </span>
        <h2>
          <BilingualText>{"Không thể tải nội dung"}</BilingualText>
        </h2>
        <p>
          {!resource.error.status || resource.error.status >= 500
            ? <BilingualText vi="Không thể tải nội dung lúc này. Vui lòng thử lại." en="Content could not be loaded. Please try again." />
            : <BilingualText>{resource.error.message}</BilingualText>}
        </p>
        {resource.error.status === 401 ? (
          <Link
            className="button"
            to="/login"
            state={{ from: location.pathname + location.search }}
          >
            <BilingualText>{"Đăng nhập"}</BilingualText>
          </Link>
        ) : (
          resource.reload && (
            <button onClick={resource.reload}>
              <RefreshCw size={16} />
              <BilingualText>{"Thử lại"}</BilingualText>
            </button>
          )
        )}
        {accessCourseId && <Link className="button" to={`/courses/${accessCourseId}`}>
          <BilingualText vi="Xem khóa học" en="View course" />
        </Link>}
        {accessCourseId && <Link className="button" to="/learning-path">
          <BilingualText vi="Về lộ trình học" en="Back to learning path" />
        </Link>}
      </div>
    );
  }

  if (!resource.data) return null;
  return children(resource.data);
}
export default ResourceState;
