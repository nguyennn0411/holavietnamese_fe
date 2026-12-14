/**
 * Trang chủ: khách thấy trang giới thiệu, học viên thấy bảng điều khiển học tập.
 */
import { useAuth } from '@/features/auth/context/AuthContext';
import { GuestHome } from '@/features/home/components/home/guest/GuestHome';
import { LearnerDashboard } from '@/features/home/components/home/learner/LearnerDashboard';

export function HomePage() {
  const { user, isAuthenticated } = useAuth();
  return isAuthenticated ? <LearnerDashboard user={user} /> : <GuestHome />;
}

export default HomePage;
