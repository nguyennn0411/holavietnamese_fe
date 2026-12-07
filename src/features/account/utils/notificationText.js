/**
 * Picks the notification title/message in the interface language.
 *
 * New notifications carry `titleEn`/`messageEn` from the server. Older ones only have Vietnamese
 * text, so the common learning templates are translated here as a fallback.
 */

const quoted = '"([^"]*)"';

const LEGACY_TITLES = {
  'Đăng ký khóa học thành công': 'Course enrollment successful',
  'Chúc mừng bạn đã hoàn thành khóa học!': 'Congratulations on completing the course!',
  'Hoàn thành bài học': 'Lesson completed',
  'Đã vượt qua bài kiểm tra': 'Quiz passed',
  'Điểm tuyệt đối!': 'Perfect score!',
  'Hoàn thành luyện hội thoại': 'Conversation practice completed',
  'Chào mừng đến với Hola Vietnamese!': 'Welcome to Hola Vietnamese!',
  'Xác minh email thành công': 'Email verified',
  'Mật khẩu đã được đặt lại': 'Password reset',
  'Mật khẩu đã được thay đổi': 'Password changed',
  'Tùy chỉnh lộ trình học đã lưu': 'Learning path preferences saved',
  'Đã áp dụng lộ trình học tập': 'Learning path applied',
  'Chúc mừng bạn đã hoàn thành lộ trình!': 'Congratulations on completing your learning path!',
  'Hoàn thành thiết lập mục tiêu! 🎯': 'Goal setup complete! 🎯',
  'Hoàn thành mục tiêu học hôm nay! 🎯': "Today's learning goal complete! 🎯",
  'Đã kích hoạt Đóng Băng Chuỗi! ❄️': 'Streak Freeze activated! ❄️',
  'Đã trang bị Đóng Băng Chuỗi! ❄️': 'Streak Freeze equipped! ❄️',
  'Khởi động chuỗi học tập! 🔥': 'Learning streak started! 🔥',
  'Khóa học mới đang chờ duyệt': 'New course awaiting review',
  'Khóa học đã được phê duyệt': 'Course approved',
  'Khóa học cần chỉnh sửa': 'Course needs changes',
  'Kịch bản AI mới đang chờ duyệt': 'New AI scenario awaiting review',
  'Kịch bản AI đã được phê duyệt': 'AI scenario approved',
  'Kịch bản AI cần chỉnh sửa': 'AI scenario needs changes',
  'Bài viết văn hóa mới đang chờ duyệt': 'New culture article awaiting review',
  'Bài viết văn hóa đã được phê duyệt': 'Culture article approved',
  'Bài viết văn hóa cần chỉnh sửa': 'Culture article needs changes',
};

const LEGACY_TITLE_PATTERNS = [
  [/^Chúc mừng bạn đã lên cấp (.+)!$/, (level) => `Congratulations on reaching level ${level}!`],
  [/^Đạt chuỗi (\d+) ngày học liên tục! 🔥$/, (days) => `${days}-day learning streak! 🔥`],
  [/^Mở khóa huy hiệu: (.+)$/, (name) => `Badge unlocked: ${name}`],
];

const LEGACY_MESSAGE_PATTERNS = [
  [new RegExp(`^Bạn đã đăng ký khóa học ${quoted}\\.$`), (t) => `You enrolled in the course "${t}".`],
  [new RegExp(`^Bạn đã hoàn thành khóa học ${quoted}\\.$`), (t) => `You completed the course "${t}".`],
  [new RegExp(`^Bạn đã hoàn thành bài ${quoted}\\.$`), (t) => `You completed the lesson "${t}".`],
  [new RegExp(`^Bạn đã vượt qua bài kiểm tra ${quoted}\\.$`), (t) => `You passed the quiz "${t}".`],
  [new RegExp(`^Bạn đã đạt điểm tuyệt đối ở bài kiểm tra ${quoted}\\.$`), (t) => `You got a perfect score on the quiz "${t}".`],
  [new RegExp(`^Bạn đã hoàn thành kịch bản ${quoted} với điểm (\\d+)/100\\.$`), (t, s) => `You completed the scenario "${t}" with a score of ${s}/100.`],
  [/^Lộ trình mới cấp (.+) gồm (\d+) khóa học đã sẵn sàng cho bạn\.$/, (level, n) => `Your new ${level} path with ${n} courses is ready for you.`],
  [/^Lộ trình gồm (\d+) khóa học đã được thiết lập(?:: (.+))?\. Hãy bắt đầu khóa học đầu tiên ngay!$/, (n, titles) => `Your path with ${n} ${n === '1' ? 'course' : 'courses'} is set up${titles ? `: ${titles}` : ''}. Start your first course now!`],
  [/^Xuất sắc! Bạn đã duy trì chuỗi học tập (\d+) ngày liên tiếp\. Tiếp tục phát huy nhé!$/, (d) => `Excellent! You kept your learning streak for ${d} days in a row. Keep it up!`],
  [/^Xuất sắc! Bạn đã đạt (\d+)\/(\d+) XP mục tiêu hôm nay\. Hãy tiếp tục giữ vững phong độ nhé!$/, (a, b) => `Excellent! You earned ${a}/${b} XP of today's goal. Keep up the great work!`],
  [/^Bảo bối Đóng Băng Chuỗi đã tự động kích hoạt để bảo vệ chuỗi (\d+) ngày của bạn hôm qua!$/, (d) => `Your Streak Freeze kicked in automatically to protect your ${d}-day streak yesterday!`],
  [new RegExp(`^Chúc mừng! Bạn đã đạt huy hiệu ${quoted}: (.*) \\(\\+(\\d+) XP\\)\\.$`), (name, desc, xp) => `Congratulations! You earned the "${name}" badge: ${desc} (+${xp} XP).`],
  [/^Mục tiêu và trình độ học tập của bạn đã được cập nhật thành công\.$/, () => 'Your learning goals and level were updated successfully.'],
  [/^Bạn đã đạt bài kiểm tra tổng kết\. Mở lộ trình học để xem gợi ý học tiếp\.$/, () => 'You passed the final assessment. Open your learning path to see what to learn next.'],
  [/^Bạn đã hoàn tất bước khởi đầu\..*$/, () => 'You finished the getting-started steps. Enjoy your Vietnamese learning journey with Hola Vietnamese!'],
  [/^Bạn đã bắt đầu chuỗi ngày học tập hôm nay\..*$/, () => 'You started your learning streak today. Come back tomorrow to keep it going!'],
  [/^Bạn đã trang bị thành công 1 Đóng Băng Chuỗi.*$/, () => 'You equipped 1 Streak Freeze to protect your streak. Learn with peace of mind!'],
  [/^Hồ sơ học tiếng Việt của bạn đã sẵn sàng\..*$/, () => 'Your Vietnamese learning profile is ready. Choose your goals and start your first lesson.'],
  [/^Chào mừng bạn đến với Hola Vietnamese\. Hãy hoàn thiện mục tiêu học tập để bắt đầu\.$/, () => 'Welcome to Hola Vietnamese. Set your learning goals to get started.'],
  [new RegExp(`^(?:Khóa học|Kịch bản AI|Bài viết văn hóa) ${quoted} vừa được gửi để phê duyệt\\.$`), (t) => `"${t}" was submitted for approval.`],
];

function translateLegacy(text, title) {
  const value = String(text || '').trim();
  if (!value) return value;
  if (title) {
    if (LEGACY_TITLES[value]) return LEGACY_TITLES[value];
    for (const [pattern, build] of LEGACY_TITLE_PATTERNS) {
      const match = value.match(pattern);
      if (match) return build(...match.slice(1));
    }
    return value;
  }
  for (const [pattern, build] of LEGACY_MESSAGE_PATTERNS) {
    const match = value.match(pattern);
    if (match) return build(...match.slice(1));
  }
  return value;
}

export function isEnglishLanguage(language) {
  return !String(language || 'en').toLowerCase().startsWith('vi');
}

export function notificationTitle(item, language) {
  const vi = item?.title || '';
  if (!isEnglishLanguage(language)) return vi;
  return item?.titleEn || translateLegacy(vi, true);
}

export function notificationMessage(item, language) {
  const vi = item?.message || '';
  if (!isEnglishLanguage(language)) return vi;
  return item?.messageEn || translateLegacy(vi, false);
}
