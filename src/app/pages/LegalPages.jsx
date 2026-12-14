/**
 * Trang Điều khoản sử dụng và Chính sách quyền riêng tư (nội dung song ngữ cố định).
 */
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/config/support';
import { BilingualText } from '@/shared/components/common/BilingualText';

// Nội dung Điều khoản sử dụng (tiếng Việt và tiếng Anh).
const terms = {
  title: ['Điều khoản dịch vụ', 'Terms of Service'],
  sections: [
    {
      title: ['Sử dụng dịch vụ', 'Using the service'],
      body: [
        'HolaVietnamese cung cấp khóa học mẫu, bài học và công cụ luyện tiếng Việt. Bạn có thể xem khóa học mẫu với tư cách khách. Các tính năng lưu tiến độ học tập yêu cầu tài khoản.',
        'HolaVietnamese provides sample courses, lessons and tools for practising Vietnamese. You can browse sample courses as a guest. Features that save your learning progress require an account.',
      ],
    },
    {
      title: ['Tài khoản và hành vi sử dụng', 'Accounts and acceptable use'],
      body: [
        'Hãy giữ an toàn thông tin đăng nhập, sử dụng tài khoản của mình và tôn trọng người học khác. Không truy cập trái phép vào tài khoản, làm gián đoạn dịch vụ hoặc đăng nội dung xâm phạm quyền của người khác.',
        'Keep your sign-in details secure, use your own account and respect other learners. Do not access accounts without permission, disrupt the service or post content that infringes someone else’s rights.',
      ],
    },
    {
      title: ['Nội dung học tập', 'Learning content'],
      body: [
        'Bạn có thể sử dụng học liệu để học tiếng Việt. Hãy kiểm tra giấy phép của từng tài liệu trước khi sao chép, chia sẻ lại hoặc sử dụng cho mục đích thương mại.',
        'You may use the learning materials to study Vietnamese. Check the licence for each resource before copying, redistributing or using it commercially.',
      ],
    },
  ],
};

// Nội dung Chính sách quyền riêng tư (tiếng Việt và tiếng Anh).
const privacy = {
  title: ['Chính sách quyền riêng tư', 'Privacy Policy'],
  sections: [
    {
      title: ['Tài khoản và tiến độ học tập', 'Account and learning progress'],
      body: [
        'HolaVietnamese sử dụng thông tin bạn cung cấp khi đăng ký, như tên và email, để tạo và xác minh tài khoản. Khi bạn học bằng tài khoản, nền tảng ghi nhận tiến độ bài học và kết quả bài kiểm tra để bạn có thể tiếp tục học và xem tiến độ của mình.',
        'HolaVietnamese uses the information you provide at registration, such as your name and email address, to create and verify your account. When you study with an account, the platform records lesson progress and quiz results so you can resume learning and review your progress.',
      ],
    },
    {
      title: ['Dữ liệu trên trình duyệt', 'Browser storage'],
      body: [
        'Trình duyệt của bạn lưu thông tin phiên đăng nhập và các tùy chọn như ngôn ngữ hiển thị. Tiến độ học thử có thể được lưu trên trình duyệt bạn đang dùng.',
        'Your browser stores sign-in session information and preferences such as the display language. Sample course progress can be saved in the browser you use.',
      ],
    },
    {
      title: ['Yêu cầu về dữ liệu cá nhân', 'Personal data requests'],
      body: [
        'Bạn có thể cập nhật thông tin hồ sơ trong tài khoản. Hãy liên hệ qua email bên dưới nếu bạn có câu hỏi về dữ liệu cá nhân hoặc muốn yêu cầu truy cập, chỉnh sửa hay xóa dữ liệu.',
        'You can update your profile information in your account. Use the email address below if you have questions about personal data or want to request access, correction or deletion.',
      ],
    },
  ],
};

// Khung hiển thị chung cho một văn bản pháp lý: tiêu đề, ngày cập nhật và các mục.
function LegalPage({ document }) {
  const { title: [titleVi, titleEn], sections } = document;

  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-slate-700 sm:p-10">
      <header className="space-y-2">
        <h1 className="m-0 text-3xl font-bold text-slate-900">
          <BilingualText vi={titleVi} en={titleEn} />
        </h1>
        <p className="m-0 text-sm">
          <BilingualText vi="Bản dự thảo chờ xác nhận" en="Draft pending approval" />
        </p>
      </header>
      {sections.map(({ title: [headingVi, headingEn], body: [bodyVi, bodyEn] }) => (
        <section key={headingEn} className="space-y-2">
          <h2 className="m-0 text-lg font-semibold text-slate-900">
            <BilingualText vi={headingVi} en={headingEn} />
          </h2>
          <p className="m-0 leading-relaxed"><BilingualText vi={bodyVi} en={bodyEn} /></p>
        </section>
      ))}
      <section className="space-y-2">
        <h2 className="m-0 text-lg font-semibold text-slate-900">
          <BilingualText vi="Liên hệ" en="Contact" />
        </h2>
        <a className="break-all underline" href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>
      </section>
    </article>
  );
}

// Trang /terms.
export function TermsOfServicePage() {
  return <LegalPage document={terms} />;
}

// Trang /privacy.
export function PrivacyPolicyPage() {
  return <LegalPage document={privacy} />;
}
