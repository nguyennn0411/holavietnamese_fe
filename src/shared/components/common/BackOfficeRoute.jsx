/**
 * Guard cho khu quản trị: chỉ cho ADMIN và CONTENT_CREATOR vào /admin và /content,
 * đồng thời chuyển đúng khu theo vai trò.
 */
import { BilingualText } from '@/shared/components/common/BilingualText';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { canImportVocabulary, canReadExplore, canReadVocabulary, canReadCulture } from '@/utils/permissions/contentAccess';

export function BackOfficeRoute() {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'var(--color-surface)' }}>
        <p style={{ color: 'var(--color-red-hover)', fontWeight: 'bold' }}><BilingualText>{"Đang xác thực quyền Quản trị…"}</BilingualText></p>
      </div>
    );
  }

  // Not logged in -> redirect to login
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const role = String(user?.role || '').replace(/^ROLE_/, '');
  const isAdmin = role === 'ADMIN';
  const isContentCreator = role === 'CONTENT_CREATOR';
  const vocabularyPath = ['/content/vocabulary', '/content/regional-language', '/admin/vocabulary', '/admin/regional-language']
    .some(path => location.pathname === path || location.pathname.startsWith(`${path}/`));
  const importPath = ['/content/import', '/content/imports', '/admin/import', '/admin/imports']
    .some(path => location.pathname === path || location.pathname.startsWith(`${path}/`));
  const explorePath = ['/content/destinations', '/admin/destinations', '/admin/journey']
    .some(path => location.pathname === path || location.pathname.startsWith(`${path}/`));
  const culturePath = ['/admin/culture', '/admin/culture-categories', '/content/culture', '/content/culture-categories']
    .some(path => location.pathname === path || location.pathname.startsWith(`${path}/`));
  const notificationPath = ['/admin/notifications', '/content/notifications'].includes(location.pathname.replace(/\/$/, ''));
  const moduleAllowed = vocabularyPath ? canReadVocabulary(user)
    : importPath ? canImportVocabulary(user)
      : explorePath ? canReadExplore(user)
        : culturePath ? canReadCulture(user)
          : notificationPath ? (canReadVocabulary(user) || canReadExplore(user) || canReadCulture(user))
            : null;

  if (!isAdmin && !isContentCreator && moduleAllowed !== true) {
    return (
      <Navigate
        to="/forbidden"
        replace
      />
    );
  }

  // Phân rõ đường dẫn theo vai trò:
  // Admin luôn dùng /admin/*, Content Creator luôn dùng /content/*
  const contentManagerPrefixes = [
    '/content/culture',
    '/content/culture-categories',
    '/content/courses',
    '/content/lessons',
    '/content/questions',
    '/content/quizzes',
    '/content/vocabulary',
    '/content/regional-language',
    '/content/import',
    '/content/imports',
    '/content/destinations',
    '/content/ai-scenarios',
    '/content/notifications',
  ];
  const adminPrefixes = [
    '/admin/culture',
    '/admin/culture-categories',
    '/admin/courses',
    '/admin/lessons',
    '/admin/questions',
    '/admin/quizzes',
    '/admin/vocabulary',
    '/admin/regional-language',
    '/admin/import',
    '/admin/imports',
    '/admin/destinations',
    '/admin/ai-scenarios',
    '/admin/notifications',
  ];

  if (isAdmin) {
    for (const prefix of contentManagerPrefixes) {
      if (location.pathname === prefix || location.pathname.startsWith(`${prefix}/`)) {
        return <Navigate to={location.pathname.replace(/^\/content\//, '/admin/') + location.search} replace />;
      }
    }
  }

  if (isContentCreator && !isAdmin) {
    for (const prefix of adminPrefixes) {
      if (location.pathname === prefix || location.pathname.startsWith(`${prefix}/`)) {
        return <Navigate to={location.pathname.replace(/^\/admin\//, '/content/') + location.search} replace />;
      }
    }
  }

  return <Outlet />;
}

export default BackOfficeRoute;
