/**
 * Các lựa chọn mục tiêu học mỗi ngày (số phút).
 */
import { bilingualLabel } from '@/shared/components/common/BilingualText';

/** Daily study goal choices, shared by Settings and Profile. Call at render time (labels follow the UI language). */
export function getDailyGoalOptions() {
  return [
    {
      value: 10,
      label: bilingualLabel("10 phút / ngày (Thư giãn)", "10 min / day (Casual)"),
      sublabel: bilingualLabel("~1.2 giờ / tuần · Phù hợp người bận rộn", "~1.2 hrs / week · Busy schedule"),
      badge: bilingualLabel("Thư giãn", "Casual"),
    },
    {
      value: 15,
      label: bilingualLabel("15 phút / ngày (Tiêu chuẩn)", "15 min / day (Standard)"),
      sublabel: bilingualLabel("~1.8 giờ / tuần · Cân bằng & ổn định", "~1.8 hrs / week · Steady & balanced"),
      badge: bilingualLabel("Tiêu chuẩn", "Standard"),
    },
    {
      value: 30,
      label: bilingualLabel("30 phút / ngày (Nghiêm túc)", "30 min / day (Dedicated)"),
      sublabel: bilingualLabel("~3.5 giờ / tuần · Tiến bộ nhanh chóng", "~3.5 hrs / week · Fast progression"),
      badge: bilingualLabel("Nghiêm túc", "Dedicated"),
    },
    {
      value: 45,
      label: bilingualLabel("45 phút / ngày (Cấp tốc)", "45 min / day (Intensive)"),
      sublabel: bilingualLabel("~5.3 giờ / tuần · Lộ trình bứt phá", "~5.3 hrs / week · Intensive mastery"),
      badge: bilingualLabel("Cấp tốc", "Intensive"),
    },
  ];
}
