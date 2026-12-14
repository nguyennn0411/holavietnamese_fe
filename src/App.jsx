/**
 * Component gốc: bọc toàn bộ app bằng các Provider (router, đăng nhập, ngôn ngữ…) và hiển thị bộ định tuyến.
 */
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRouter } from '@/app/router/AppRouter';

// Ghép AppProviders (ngữ cảnh chung) với AppRouter (danh sách trang).
export default function App() {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
}
