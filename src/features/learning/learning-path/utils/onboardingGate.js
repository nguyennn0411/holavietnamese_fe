/**
 * Quy tắc: học viên có cần làm khảo sát ban đầu trước khi vào app không
 * (chưa hoàn thành khảo sát và chưa có lộ trình).
 */
export function needsLearningPathOnboarding(user, path) {
  if (!user || !path || user.onboardingCompleted === true) return false;
  const role = String(user.role || '').replace(/^ROLE_/, '');
  if (role === 'ADMIN' || role === 'CONTENT_CREATOR') return false;

  const hasSavedPath = path.activePath?.length > 0
    || Number(path.preferences?.pathRevision) > 0
    || path.progression?.completedAssessments?.length > 0;
  return !hasSavedPath;
}
