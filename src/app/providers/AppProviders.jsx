/**
 * Gom các Provider dùng chung cho cả app: Router, xác thực (AuthProvider), nội dung site
 * (menu/banner), thông báo và hộp toast.
 */
import { lazy, Suspense } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { BilingualTextProvider } from '@/shared/components/common/BilingualText';
import { ErrorBoundary } from '@/shared/components/common/ErrorBoundary';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import { SiteContentProvider } from '@/features/admin/context/SiteContentContext';
import { OnboardingProvider } from '@/features/onboarding/context/OnboardingContext';
import { NotificationProvider } from '@/features/account/hooks/useNotifications';
import { MaintenanceProvider } from '@/features/maintenance/context/MaintenanceContext';

// Hộp hiển thị thông báo nổi (toast), tải lười để không làm chậm lần mở app đầu tiên.
const AppToaster = lazy(() => import('@/shared/components/common/AppToaster'));

// Bọc children bằng toàn bộ Provider theo đúng thứ tự phụ thuộc.
export function AppProviders({ children }) {
  return (
    <BrowserRouter>
      <BilingualTextProvider>
        <Suspense fallback={null}>
          <AppToaster />
        </Suspense>
        <ErrorBoundary>
          <SiteContentProvider>
            <AuthProvider>
              <MaintenanceProvider>
                <NotificationProvider>
                  <OnboardingProvider>{children}</OnboardingProvider>
                </NotificationProvider>
              </MaintenanceProvider>
            </AuthProvider>
          </SiteContentProvider>
        </ErrorBoundary>
      </BilingualTextProvider>
    </BrowserRouter>
  );
}
