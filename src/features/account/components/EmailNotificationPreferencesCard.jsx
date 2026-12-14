/**
 * Thẻ cài đặt nhận email thông báo (nhắc học, báo cáo tuần, khuyến mãi…).
 */
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Clock,
  FileCheck2,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';

// Danh sách loại email có thể bật/tắt.
const EMAIL_PREFERENCE_ITEMS = [
  {
    key: 'learningEmailEnabled',
    icon: BookOpen,
    titleVi: 'Email thông báo học tập',
    titleEn: 'Learning Updates Email',
    descVi: 'Đăng ký khóa học mới, hoàn thành khóa học, hoàn thành lộ trình và nâng cấp trình độ.',
    descEn: 'New course enrollments, course completions, learning path milestones, and level advancements.',
  },
  {
    key: 'learningReminderEmailEnabled',
    icon: Clock,
    titleVi: 'Email nhắc nhở học tập',
    titleEn: 'Learning Reminder Email',
    descVi: 'Nhắc nhở quay lại khóa học khi bạn tạm nghỉ nhiều hơn 24 giờ.',
    descEn: 'Daily reminders at 19:00 (Vietnam time) when your active course has been idle for over 24 hours.',
  },
  {
    key: 'vocabularyReminderEmailEnabled',
    icon: Mail,
    titleVi: 'Email nhắc nhở ôn tập từ vựng (SRS)',
    titleEn: 'SRS Vocabulary Review Reminder Email',
    descVi: 'Thông báo vào 18:00 hằng ngày khi sổ tay có từ mới hoặc từ đến lượt ôn theo lịch SRS.',
    descEn: 'Daily reminder at 18:00 (Vietnam time) when your notebook has new or due SRS flashcards to review.',
  },
  {
    key: 'achievementEmailEnabled',
    icon: Award,
    titleVi: 'Email thành tích & chuỗi ngày học',
    titleEn: 'Achievements & Streak Milestones Email',
    descVi: 'Huy hiệu mới mở khóa và các cột mốc chuỗi ngày học liên tục.',
    descEn: 'Newly unlocked badges and continuous learning streak milestones.',
  },
  {
    key: 'weeklyReportEmailEnabled',
    icon: BarChart3,
    titleVi: 'Báo cáo học tập hằng tuần',
    titleEn: 'Weekly Learning Report Email',
    descVi: 'Tổng kết tiến độ học tập tuần trước vào sáng thứ Hai (chỉ gửi khi có hoạt động học tập).',
    descEn: 'Weekly study summary sent on Monday mornings when you had learning activity during the prior week.',
  },
  {
    key: 'systemEmailEnabled',
    icon: Megaphone,
    titleVi: 'Email tin tức & cập nhật hệ thống',
    titleEn: 'News & System Updates Email',
    descVi: 'Thông báo chung từ quản trị viên và cập nhật tính năng mới của HolaVietnamese.',
    descEn: 'Platform announcements and important product updates from HolaVietnamese.',
  },
  {
    key: 'contentReviewEmailEnabled',
    icon: FileCheck2,
    roles: ['ADMIN', 'CONTENT_CREATOR'],
    titleVi: 'Email kiểm duyệt nội dung',
    titleEn: 'Content Review Workflow Email',
    descVi: 'Thông báo gửi duyệt, phê duyệt, yêu cầu chỉnh sửa khóa học, bài văn hóa và kịch bản AI.',
    descEn: 'Notifications when courses, culture articles, or AI scenarios are submitted, reviewed, or edited.',
  },
];

// Thẻ cài đặt.
export function EmailNotificationPreferencesCard({
  form,
  userRole,
  pending,
  syncError,
  onToggle,
  onRetrySync,
  onTestNotification,
}) {
  const normalizedRole = String(userRole || 'LEARNER').toUpperCase();
  const visibleEmailItems = EMAIL_PREFERENCE_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(normalizedRole),
  );

  return (
    <div className="settings-card" style={{ gridColumn: '1 / -1' }}>
      <div className="settings-card-header">
        <div className="settings-card-info">
          <b>
            <Bell size={18} className="text-[#ea580c]" />
            <BilingualText vi="Tùy chọn thông báo & Email" en="Notification & Email Preferences" />
          </b>
          <small>
            <BilingualText
              vi="Kiểm soát riêng thông báo trong ứng dụng và từng nhóm email bạn muốn nhận"
              en="Independently control in-app notifications and the email categories you want to receive"
            />
          </small>
        </div>

        <div className="settings-card-action flex items-center gap-2">
          {pending && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#c2410c] bg-[#fff7ed] border border-[#fed7aa] px-2.5 py-1 rounded-full">
              <Loader2 size={12} className="animate-spin" />
              <BilingualText vi="Đang lưu…" en="Saving…" />
            </span>
          )}
        </div>
      </div>

      {syncError && (
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#991b1b]">
          <span>{syncError}</span>
          {onRetrySync && (
            <button
              type="button"
              onClick={onRetrySync}
              disabled={pending}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold border border-[#fca5a5] text-[#991b1b] hover:bg-[#fee2e2] cursor-pointer"
            >
              <RotateCcw size={12} />
              <BilingualText vi="Thử lại" en="Retry" />
            </button>
          )}
        </div>
      )}

      {/* Essential security & verification notice (locked ON) */}
      <div className="rounded-xl border border-[#e8e5df] bg-[#fffcf7] px-3.5 sm:px-4 py-3 flex items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg bg-[#fff7ed] border border-[#fed7aa] flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck size={16} className="text-[#ea580c]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="text-sm font-bold text-[#1e293b]">
                <BilingualText vi="Email xác thực & bảo mật tài khoản" en="Account Verification & Security Emails" />
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]">
                <Lock size={10} className="shrink-0" />
                <BilingualText vi="Thiết yếu · Luôn bật" en="Essential · Always On" />
              </span>
            </div>
            <p className="text-xs text-[#64748b] m-0 mt-1 leading-relaxed">
              <BilingualText
                vi="Mã OTP xác minh, đặt lại mật khẩu và cảnh báo thay đổi bảo mật luôn được gửi để bảo vệ tài khoản của bạn."
                en="Verification OTPs, password resets, and critical security alerts are always sent to protect your account."
              />
            </p>
          </div>
        </div>
        <div className="shrink-0 flex items-center pt-0.5 sm:pt-0">
          <label
            className="hola-switch opacity-65 cursor-not-allowed"
            aria-label={bilingualLabel('Email bảo mật luôn bật', 'Security emails are always enabled')}
          >
            <input type="checkbox" checked={true} disabled readOnly />
            <span className="hola-switch-track">
              <span className="hola-switch-thumb" />
            </span>
          </label>
        </div>
      </div>

      {/* Granular toggles: In-App + Email categories */}
      <div className="divide-y divide-[#f1f5f9] border border-[#e8e5df] rounded-xl bg-white px-3.5 sm:px-4">
        <div className="py-3.5 flex items-start sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <Bell size={16} className="text-[#ea580c] shrink-0 mt-1" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-[#1e293b]">
                <BilingualText vi="Thông báo trong ứng dụng" en="In-App Notifications" />
              </div>
              <div className="text-xs text-[#64748b] mt-0.5 leading-relaxed">
                <BilingualText
                  vi="Hiển thị thông báo chuông realtime cho bài học, thành tích, nhắc học và tin nhắn hệ thống."
                  en="Receive realtime bell notifications inside HolaVietnamese for lessons, badges, reminders, and announcements."
                />
              </div>
            </div>
          </div>
          <div className="shrink-0 flex items-center pt-0.5 sm:pt-0">
            <label
              className={`hola-switch ${pending ? 'opacity-60 pointer-events-none' : ''}`}
              aria-label={bilingualLabel('Bật thông báo trong ứng dụng', 'Toggle in-app notifications')}
            >
              <input
                type="checkbox"
                checked={!!form.notificationsEnabled}
                disabled={pending}
                onChange={() => onToggle('notificationsEnabled')}
              />
              <span className="hola-switch-track">
                <span className="hola-switch-thumb" />
              </span>
            </label>
          </div>
        </div>

        {visibleEmailItems.map((item) => {
          const IconComponent = item.icon;
          const label = bilingualLabel(item.titleVi, item.titleEn);
          return (
            <div key={item.key} className="py-3.5 flex items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <IconComponent size={16} className="text-[#ea580c] shrink-0 mt-1" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[#1e293b]">
                    <BilingualText vi={item.titleVi} en={item.titleEn} />
                  </div>
                  <div className="text-xs text-[#64748b] mt-0.5 leading-relaxed">
                    <BilingualText vi={item.descVi} en={item.descEn} />
                  </div>
                </div>
              </div>
              <div className="shrink-0 flex items-center pt-0.5 sm:pt-0">
                <label
                  className={`hola-switch ${pending ? 'opacity-60 pointer-events-none' : ''}`}
                  aria-label={label}
                >
                  <input
                    type="checkbox"
                    checked={!!form[item.key]}
                    disabled={pending}
                    onChange={() => onToggle(item.key)}
                  />
                  <span className="hola-switch-track">
                    <span className="hola-switch-thumb" />
                  </span>
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-[#64748b]">
          <BilingualText
            vi="Tùy chọn email độc lập với thông báo trong ứng dụng — bạn có thể nhận email ngay cả khi tắt chuông web."
            en="Email preferences work independently from in-app alerts — you can still receive selected emails even if in-app notifications are muted."
          />
        </span>
        {onTestNotification && (
          <button
            type="button"
            className="settings-pill-btn"
            onClick={onTestNotification}
            title={bilingualLabel('Kiểm tra thông báo hệ thống và chuông ứng dụng', 'Test system and in-app notifications')}
          >
            <Bell size={13} />
            <span><BilingualText vi="Gửi thông báo thử" en="Send test notification" /></span>
          </button>
        )}
      </div>
    </div>
  );
}
