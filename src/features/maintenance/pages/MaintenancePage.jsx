/**
 * Trang thông báo đang bảo trì.
 */
import { Link } from 'react-router-dom';
import { RefreshCw, ShieldCheck, Wrench } from 'lucide-react';
import { BilingualText, useTextLanguage } from '@/shared/components/common/BilingualText';
import { LanguageSwitcher } from '@/shared/components/common/LanguageSwitcher';
import { ROUTES } from '@/constants/routes';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/config/support';
import { useMaintenance } from '../context/MaintenanceContext';
import mascot from '@/assets/mascot/nghe-thinking.webp';
import './maintenance-page.css';

export function MaintenancePage({ notice }) {
  useTextLanguage();
  const { refresh, refreshing, error } = useMaintenance();
  const handleRefresh = async () => {
    if (refreshing) return;
    try { await refresh(); } catch { /* The context exposes the safe inline error. */ }
  };
  return (
    <div className="maintenance-page">
      <header className="maintenance-header">
        <div className="maintenance-header__inner">
          <div className="maintenance-brand" aria-label="HolaVietnamese">
            <img src="/design/hola-vietnamese-logo.png" alt="HolaVietnamese" />
          </div>
          <LanguageSwitcher compact />
        </div>
      </header>

      <main className="maintenance-main">
        <section className="maintenance-content" aria-labelledby="maintenance-title">
          <div className="maintenance-visual" aria-hidden="true">
            <span className="maintenance-tool"><Wrench size={22} /></span>
            <img src={mascot} alt="" />
          </div>
          <div className="maintenance-copy">
            <p className="maintenance-eyebrow"><BilingualText vi="ĐANG BẢO TRÌ HỆ THỐNG" en="SYSTEM MAINTENANCE" /></p>
            <h1 id="maintenance-title"><BilingualText vi="Chúng mình sẽ sớm trở lại!" en="We'll be back soon!" /></h1>
            <p className="maintenance-description"><BilingualText vi="HolaVietnamese đang được nâng cấp để mang đến cho bạn trải nghiệm học tiếng Việt tốt hơn." en="HolaVietnamese is undergoing maintenance to bring you a better Vietnamese learning experience." /></p>
            {notice && <div className="maintenance-notice" role="note">{notice}</div>}
            <p className="maintenance-preserved"><BilingualText vi="Dữ liệu và tiến độ học tập đã lưu vẫn được bảo toàn." en="Your saved data and learning progress remain protected." /></p>
            {error && <p className="maintenance-error" role="alert"><BilingualText vi="Không thể kiểm tra trạng thái lúc này. Vui lòng thử lại sau." en="We couldn't check the system status. Please try again shortly." /></p>}
            <div className="maintenance-actions">
              <button type="button" className="maintenance-button maintenance-button--primary" onClick={handleRefresh} disabled={refreshing}>
                <RefreshCw size={18} className={refreshing ? 'is-spinning' : ''} />
                {refreshing ? <BilingualText vi="Đang kiểm tra…" en="Checking…" /> : <BilingualText vi="Kiểm tra lại" en="Check again" />}
              </button>
              <Link className="maintenance-button maintenance-button--secondary" to={ROUTES.LOGIN}>
                <ShieldCheck size={18} /><BilingualText vi="Đăng nhập quản trị & nội dung" en="Staff sign in" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="maintenance-footer">
        <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>
        <span>© {new Date().getFullYear()} HolaVietnamese</span>
      </footer>
    </div>
  );
}
