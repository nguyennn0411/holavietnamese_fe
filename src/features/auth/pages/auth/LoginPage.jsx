/**
 * Trang đăng nhập (email/tên đăng nhập + mật khẩu, Google). Sau khi đăng nhập chuyển
 * đúng nơi theo vai trò và tình trạng khảo sát ban đầu.
 */
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { AuthFooter } from '@/features/auth/components/AuthFooter';
import { AuthHeader } from '@/features/auth/components/AuthHeader';
import { AuthRightPanel } from '@/features/auth/components/AuthRightPanel';
import { clearPostVerificationPath, getUnverifiedLoginEmail, savePendingVerificationEmail, savePostVerificationPath } from '@/features/auth/emailVerificationFlow';
import { Eye, EyeOff } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useMaintenance } from '@/features/maintenance/context/MaintenanceContext';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const MIN_GOOGLE_BTN_WIDTH = 200;
const MAX_GOOGLE_BTN_WIDTH = 400;
const GOOGLE_IFRAME_GUTTER = 20;

// Tinh chieu rong nut Google hop le dua theo chieu rong thuc te cua vung chua cha.
export const computeGoogleButtonWidth = (containerWidth) => {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 0;
  return Math.max(
    MIN_GOOGLE_BTN_WIDTH,
    Math.min(MAX_GOOGLE_BTN_WIDTH, Math.floor(containerWidth - GOOGLE_IFRAME_GUTTER)),
  );
};

import {
  isEligibleForFirstTimeOnboarding,
  recordOnboardingNavigationFlags,
} from '@/features/onboarding/context/OnboardingContext';
// Learners never return to back-office pages remembered from a previous account.
const isBackOfficePath = (path) => /^\/(admin|content)(\/|$)/.test(path);

// Chọn trang chuyển tới thống nhất sau khi đăng nhập cho tất cả vai trò và phương thức đăng nhập.
const resolvePostAuthDestination = ({ user, from, markFirstTimeSeen = false }) => {
  const role = String(user?.role || '').replace(/^ROLE_/, '').toUpperCase();
  if (role === 'ADMIN') return '/admin';
  if (role === 'CONTENT_CREATOR') return ROUTES.CONTENT_COURSES;

  const rawFrom = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !isBackOfficePath(from)
    ? from
    : null;
  const normalizedPath = rawFrom ? rawFrom.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/' : null;
  const isAuthOrRoot = !normalizedPath || normalizedPath === '/' || ['/login', '/register', '/verify-email'].includes(normalizedPath);

  if (user?.onboardingCompleted !== true && rawFrom?.startsWith('/onboarding')) {
    try {
      const guest = JSON.parse(localStorage.getItem('hola:onboarding:guest') || 'null');
      if (guest?.placementTestCompleted && guest?.placementResult
          && guest.updatedAt === sessionStorage.getItem('hola:onboarding:guest-session')) {
        return { pathname: '/onboarding/completed', state: { mode: 'placement' } };
      }
    } catch { /* A malformed guest draft cannot change login routing. */ }
    return rawFrom;
  }

  if (rawFrom && !isAuthOrRoot && !rawFrom.startsWith('/onboarding')) {
    return rawFrom;
  }

  if (isEligibleForFirstTimeOnboarding(user)) {
    if (markFirstTimeSeen) {
      recordOnboardingNavigationFlags(user, { hasSeenOnboarding: true });
    }
    return '/onboarding/reason';
  }

  return '/';
};

const navigateToResolvedDestination = (navigate, destination) => {
  if (typeof destination === 'string') {
    navigate(destination, { replace: true });
    return;
  }
  navigate(destination.pathname, { replace: true, state: destination.state });
};

// Trang đăng nhập.
export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { i18n } = useTranslation();
  const { login, loginWithGoogle, isAuthenticated, user, loading: authLoading } = useAuth();
  const { active: maintenanceMode } = useMaintenance();
  const googleSectionRef = useRef(null);
  const googleBtnRef = useRef(null);
  const authRedirectInFlightRef = useRef(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleButtonReady, setGoogleButtonReady] = useState(false);
  const [googleUnavailable, setGoogleUnavailable] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isShaking, setIsShaking] = useState(false);

  const triggerError = useCallback((message) => {
    setError(message);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 550);
  }, []);

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
    }
  }, [location.state]);

  // Google Sign-In callback
  const handleGoogleCallback = useCallback(async (response) => {
    setError('');
    setGoogleLoading(true);
    authRedirectInFlightRef.current = true;
    try {
      const result = await loginWithGoogle(response.credential);
      if (!result.success) {
        authRedirectInFlightRef.current = false;
        triggerError(result.message || 'Google sign-in failed.');
      } else {
        const from = location.state?.from || searchParams.get('from');
        clearPostVerificationPath();
        const destination = resolvePostAuthDestination({
          user: result.user,
          from,
          markFirstTimeSeen: true,
        });
        navigateToResolvedDestination(navigate, destination);
      }
    } catch {
      authRedirectInFlightRef.current = false;
      triggerError('Google sign-in failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  }, [location.state, loginWithGoogle, navigate, searchParams, triggerError]);

  const gsiInitializedRef = useRef(false);
  const googleCallbackRef = useRef(handleGoogleCallback);
  googleCallbackRef.current = handleGoogleCallback;
  const renderedConfigRef = useRef({ width: 0, locale: '' });
  const googleLocale = (i18n?.resolvedLanguage || i18n?.language || 'en').startsWith('vi') ? 'vi' : 'en';

  // Render hoac cap nhat nut Google theo chieu rong thuc te cua vung chua cha va ngon ngu hien tai.
  const renderGoogleButton = useCallback(() => {
    const buttonHost = googleBtnRef.current;
    const sectionHost = googleSectionRef.current;
    if (!buttonHost || !sectionHost || !window.google?.accounts?.id || !gsiInitializedRef.current) {
      return;
    }

    const measuredWidth = sectionHost.getBoundingClientRect().width;
    const targetWidth = computeGoogleButtonWidth(measuredWidth);
    if (!targetWidth) return;

    const prev = renderedConfigRef.current;
    if (
      prev.width === targetWidth
      && prev.locale === googleLocale
      && buttonHost.childElementCount > 0
    ) {
      return;
    }

    buttonHost.replaceChildren();
    window.google.accounts.id.renderButton(buttonHost, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      shape: 'pill',
      locale: googleLocale,
      width: targetWidth,
    });
    renderedConfigRef.current = { width: targetWidth, locale: googleLocale };
    requestAnimationFrame(() => {
      setGoogleButtonReady(Boolean(googleBtnRef.current?.childElementCount));
    });
  }, [googleLocale]);

  const renderGoogleButtonRef = useRef(renderGoogleButton);
  renderGoogleButtonRef.current = renderGoogleButton;

  // Khoi tao Google Identity Services duy nhat mot lan khi SDK san sang.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || isAuthenticated) return undefined;

    let intervalId = null;
    let timeoutId = null;

    const initGoogle = () => {
      if (!window.google?.accounts?.id) return;
      if (!gsiInitializedRef.current) {
        gsiInitializedRef.current = true;
        try {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: (res) => googleCallbackRef.current?.(res),
            auto_select: false,
            ux_mode: 'popup',
          });
        } catch (err) {
          console.warn('GSI Initialization warning:', err);
          setGoogleUnavailable(true);
          return;
        }
      }
      renderGoogleButtonRef.current?.();
    };

    if (window.google?.accounts?.id) {
      initGoogle();
    } else {
      intervalId = setInterval(() => {
        if (window.google?.accounts?.id) {
          if (intervalId) clearInterval(intervalId);
          initGoogle();
        }
      }, 100);
      timeoutId = setTimeout(() => {
        if (!gsiInitializedRef.current) {
          if (intervalId) clearInterval(intervalId);
          setGoogleUnavailable(true);
        }
      }, 8000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isAuthenticated]);

  // Theo doi thay doi kich thuoc vung chua va ngon ngu de ve lai nut Google khong bi cat vien.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || isAuthenticated) return undefined;
    const sectionEl = googleSectionRef.current;
    if (!sectionEl) return undefined;

    renderGoogleButton();

    if (typeof ResizeObserver === 'undefined') return undefined;
    let frameId = null;
    const observer = new ResizeObserver(() => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        frameId = null;
        renderGoogleButton();
      });
    });
    observer.observe(sectionEl);

    return () => {
      observer.disconnect();
      if (frameId !== null) cancelAnimationFrame(frameId);
    };
  }, [isAuthenticated, renderGoogleButton]);

  // Single deterministic redirect when visiting /login while already authenticated.
  // Never fires mid-login while handleSubmit / handleGoogleCallback is resolving.
  useEffect(() => {
    if (authLoading || !isAuthenticated || !user || authRedirectInFlightRef.current) return;
    const role = String(user?.role || '').replace(/^ROLE_/, '').toUpperCase();
    const isStaff = role === 'ADMIN' || role === 'CONTENT_CREATOR';
    if (maintenanceMode && !isStaff) return;

    const from = location.state?.from || searchParams.get('from');
    const destination = resolvePostAuthDestination({
      user,
      from,
      markFirstTimeSeen: true,
    });
    navigateToResolvedDestination(navigate, destination);
  }, [authLoading, isAuthenticated, location.state, maintenanceMode, navigate, searchParams, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setLoading(true);
    authRedirectInFlightRef.current = true;

    try {
      const result = await login(email, password);
      if (!result.success) {
        authRedirectInFlightRef.current = false;
        const verificationEmail = getUnverifiedLoginEmail(result, email);
        if (verificationEmail !== null) {
          savePendingVerificationEmail(verificationEmail);
          const afterLogin = savePostVerificationPath(location.state?.from || searchParams.get('from') || '/');
          navigate('/verify-email', {
            replace: true,
            state: {
              email: verificationEmail,
              message: 'Email chưa được xác minh. Vui lòng nhập mã OTP đã được gửi đến email của bạn.',
              afterLogin,
            },
          });
          return;
        }
        triggerError(result.message || 'Login failed. Please try again.');
      } else {
        const from = location.state?.from || searchParams.get('from');
        clearPostVerificationPath();
        const destination = resolvePostAuthDestination({
          user: result.user,
          from,
          markFirstTimeSeen: true,
        });
        navigateToResolvedDestination(navigate, destination);
      }
    } catch {
      authRedirectInFlightRef.current = false;
      triggerError('An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container auth-login-page">
      {/* Left Panel */}
      <div className="auth-left-panel">
        <AuthHeader />

        <main className={`auth-left-content ${isShaking ? "shake" : ""}`}>
          {/* Heading */}
          <h1 className="auth-heading">
            <BilingualText vi="Đăng nhập" en="Sign In" />
          </h1>

          {/* Subtitle */}
          <p className="auth-subtitle">
            <BilingualText
              vi="Tiếp tục hành trình học tiếng Việt của bạn."
              en="Continue your Vietnamese learning journey."
            />
          </p>

          {/* Error Message */}
          {error && (
            <div className="auth-message auth-message-error" role="alert" aria-live="assertive">
              <BilingualText>{error}</BilingualText>
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="auth-message auth-message-success" role="status" aria-live="polite">
              <BilingualText>{successMessage}</BilingualText>
            </div>
          )}

          {/* Form */}
          <form className="auth-form" onSubmit={handleSubmit} aria-busy={loading}>
            {/* Email Field */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="login-identity">
                <BilingualText vi="Email hoặc tên đăng nhập" en="Email or username" />
              </label>
              <input
                id="login-identity"
                className="auth-input"
                type="text"
                placeholder={bilingualLabel("Nhập email hoặc tên đăng nhập")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
              />
            </div>

            {/* Password Field */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="login-password">
                <BilingualText vi="Mật khẩu" en="Password" />
                {capsLockOn && (
                  <span className="auth-caps-alert" role="status" aria-live="polite">
                    <BilingualText vi="Caps Lock đang bật" en="Caps Lock is on" />
                  </span>
                )}
              </label>
              <div className="auth-password-wrapper">
                <input
                  id="login-password"
                  className="auth-input auth-password-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  onKeyUp={(e) => {
                    if (e.getModifierState) setCapsLockOn(e.getModifierState('CapsLock'));
                  }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="auth-show-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? bilingualLabel('Ẩn mật khẩu', 'Hide password') : bilingualLabel('Hiện mật khẩu', 'Show password')}
                  title={showPassword ? bilingualLabel('Ẩn mật khẩu', 'Hide password') : bilingualLabel('Hiện mật khẩu', 'Show password')}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Options Row */}
            <div className="auth-options-row">
              <label className="auth-checkbox-label">
                <input
                  type="checkbox"
                  className="auth-checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span><BilingualText vi="Ghi nhớ đăng nhập" en="Remember me" /></span>
              </label>
              <Link to="/forgot-password" className="auth-forgot-link">
                <BilingualText vi="Quên mật khẩu?" en="Forgot password?" />
              </Link>
            </div>

            {/* Primary Button */}
            <button
              type="submit"
              className={`auth-btn auth-btn-primary ${loading ? 'is-loading' : ''}`}
              disabled={loading}
            >
              {loading && <span className="auth-spinner" aria-hidden="true" />}
              <BilingualText
                vi={loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
                en={loading ? 'Signing in…' : 'Sign In'}
              />
            </button>
          </form>

          {/* Divider */}
          <div className="auth-divider">
            <span className="auth-divider-line" />
            <span className="auth-divider-text">
              <BilingualText vi="hoặc tiếp tục với" en="or continue with" />
            </span>
            <span className="auth-divider-line" />
          </div>

          {/* Google Sign-In Button */}
          <div ref={googleSectionRef} className="auth-google-section">
            {GOOGLE_CLIENT_ID ? (
              <>
                <div ref={googleBtnRef} className={`auth-google-btn-container ${googleButtonReady ? 'is-ready' : ''}`} />
                {!googleButtonReady && (
                  <button type="button" className="auth-btn auth-btn-google auth-google-fallback" disabled>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    <BilingualText
                      vi={googleUnavailable ? 'Không thể tải đăng nhập Google' : 'Đang tải đăng nhập Google…'}
                      en={googleUnavailable ? 'Google sign-in unavailable' : 'Loading Google sign-in…'}
                    />
                  </button>
                )}
                {googleLoading && (
                  <p className="auth-google-loading">
                    <BilingualText vi="Đang đăng nhập với Google…" en="Signing in with Google…" />
                  </p>
                )}
              </>
            ) : (
              <button
                type="button"
                className="auth-btn auth-btn-google"
                disabled
                title="Set VITE_GOOGLE_CLIENT_ID in .env to enable"
              >
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <BilingualText vi="Đăng nhập với Google" en="Sign in with Google" />
              </button>
            )}
          </div>

          {/* Footer Link */}
          <p className="auth-footer-text">
            <BilingualText vi="Chưa có tài khoản?" en="Don't have an account?" />{' '}
            <Link to="/welcome" className="auth-footer-link">
              <BilingualText vi="Bắt đầu tại Welcome" en="Start at Welcome" />
            </Link>
            <span className="auth-footer-dot"> · </span>
            <Link to="/register" className="auth-footer-link">
              <BilingualText vi="Đăng ký tài khoản" en="Sign up" />
            </Link>
          </p>
        </main>

        <AuthFooter />
      </div>

      {/* Right Panel: Exact Dong Son Visual from Figma Reference */}
      <AuthRightPanel />
    </div>
  );
}
