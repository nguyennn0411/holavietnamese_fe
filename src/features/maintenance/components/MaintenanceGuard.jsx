/**
 * Chặn app khi hệ thống đang bảo trì (admin vẫn vào được).
 */
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useMaintenance } from '../context/MaintenanceContext';
import { MaintenancePage } from '../pages/MaintenancePage';
import { ROUTES } from '@/constants/routes';
import { BilingualText } from '@/shared/components/common/BilingualText';

export function MaintenanceGuard({ children }) {
  const { active, notice, loading: maintenanceLoading } = useMaintenance();
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();
  const role = String(user?.role || '').replace(/^ROLE_/, '');
  const backOfficeRole = role === 'ADMIN' || role === 'CONTENT_CREATOR';
  const recoveryRoute = [ROUTES.LOGIN, ROUTES.FORGOT_PASSWORD, ROUTES.RESET_PASSWORD]
    .includes(location.pathname.replace(/\/$/, '') || '/');
  if (maintenanceLoading || loading) {
    return <div className="maintenance-boot" role="status"><span className="loading-spinner" /><BilingualText vi="Đang kiểm tra trạng thái hệ thống…" en="Checking system status…" /></div>;
  }
  if (!active || (isAuthenticated && backOfficeRole) || recoveryRoute) return children;
  return <MaintenancePage notice={notice} />;
}
