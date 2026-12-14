/**
 * Footer nhỏ của các trang đăng nhập/đăng ký.
 */
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { ROUTES } from '@/constants/routes';
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/config/support';
import { Link } from 'react-router-dom';

export function AuthFooter() {
  return (
    <footer className="auth-page-footer">
      <span>© {new Date().getFullYear()} HolaVietnamese</span>
      <nav aria-label={bilingualLabel("Liên kết chính sách", "Policy links")}>
        <a href={SUPPORT_MAILTO} title={SUPPORT_EMAIL}><BilingualText>{"Trợ giúp"}</BilingualText></a>
        <Link to={ROUTES.PRIVACY_POLICY}><BilingualText>{"Quyền riêng tư"}</BilingualText></Link>
        <Link to={ROUTES.TERMS_OF_SERVICE}><BilingualText>{"Điều khoản"}</BilingualText></Link>
      </nav>
    </footer>
  );
}
