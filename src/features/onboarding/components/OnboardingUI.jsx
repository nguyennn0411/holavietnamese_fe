/**
 * Các khối giao diện dùng chung cho khảo sát ban đầu: khung trang, linh vật, thẻ lựa chọn,
 * nút chính, header bài kiểm tra, pháo giấy.
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, ArrowLeft, Check, ChevronDown, Loader2, LogOut, RefreshCw, SkipForward, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BuffaloMascot } from '@/shared/components/mascot';
import { ONBOARDING_STEPS, useOnboarding } from '../context/OnboardingContext';
import { useAuth } from '@/features/auth/context/AuthContext';
import { BilingualText, bilingualLabel } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { LanguageSwitcher } from '@/shared/components/common/LanguageSwitcher';
import { Modal } from '@/shared/components/common/Modal';

// Các bước khảo sát (để vẽ thanh tiến độ).
const steps = [
  '/onboarding/reason', '/onboarding/level', '/onboarding/benefits',
  '/onboarding/daily-goal', '/onboarding/learning-path',
];

/**
 * Logo. `to={null}` renders it without a link: inside the onboarding steps a click on the logo
 * must not leave the survey for the home page.
 */
export function Brand({ light = false, compact = false, className = '', to = '/' }) {
  const Wrapper = to ? Link : 'span';
  return (
    <Wrapper
      {...(to ? { to } : {})}
      className={`ob-brand site-brand ${light ? 'is-light' : ''} ${compact ? 'is-compact' : ''} ${to ? '' : 'is-static'} ${className}`.replace(/\s+/g, ' ').trim()}
      aria-label="HolaVietnamese"
    >
      <img
        src="/design/hola-vietnamese-logo.png"
        alt="Hola Vietnamese"
        className="ob-brand-logo site-brand__logo"
      />
      <img
        src="/design/hola-vietnamese-icon.png"
        alt="Hola Vietnamese"
        className="ob-brand-icon site-brand__icon"
      />
    </Wrapper>
  );
}

// Linh vật kèm lời nói.
export function Mascot({ message, compact = false, celebration = false }) {
  return (
    <div className={`ob-mascot-wrap ${compact ? 'is-compact' : ''} ${celebration ? 'is-celebrating' : ''}`}>
      {message && <div className="ob-speech">{message}</div>}
      <BuffaloMascot
        variant={celebration ? 'happy' : compact ? 'teaching' : 'welcome'}
        size={compact ? 'medium' : 'large'}
        animated
        className="ob-mascot"
        accessibilityLabel="Nghé, the HolaVietnamese water buffalo mascot"
      />
    </div>
  );
}

function getAccountInitials(user) {
  const source = String(user?.fullName || user?.username || user?.email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getLocalizedRoleLabel(role) {
  const normalized = String(role || '').replace(/^ROLE_/, '').toUpperCase();
  if (normalized === 'ADMIN') return { vi: 'Quản trị viên', en: 'Admin' };
  if (normalized === 'CONTENT_CREATOR') return { vi: 'Người tạo nội dung', en: 'Content Creator' };
  return { vi: 'Học viên', en: 'Learner' };
}

// Menu tài khoản dùng chung cho WelcomePage và OnboardingLayout.
export function OnboardingAccountMenu({ flushDraft, includeMobileLanguage = false }) {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [switchModalOpen, setSwitchModalOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!auth?.isAuthenticated) return null;

  const user = auth.user;
  const displayName = user?.fullName || user?.username || user?.email || bilingualLabel('Học viên', 'Learner');
  const avatarSrc = user?.avatarUrl || user?.avatar || '';
  const roleLabel = getLocalizedRoleLabel(user?.role);

  const handleMenuKeyDown = (event) => {
    if (!open) return;
    const items = Array.from(wrapRef.current?.querySelectorAll('[role="menuitem"]:not(:disabled)') || []);
    if (!items.length) return;
    const currentIndex = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIndex + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const handleConfirmSwitchAccount = async () => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      flushDraft?.();
      await auth?.logout?.({ redirectTo: '/login' });
    } finally {
      setBusyAction(false);
      setSwitchModalOpen(false);
    }
  };

  const handleSignOut = async () => {
    if (busyAction) return;
    setOpen(false);
    setBusyAction(true);
    try {
      flushDraft?.();
      await auth?.logout?.({ redirectTo: '/' });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <>
      <div className="ob-account-menu-wrap" ref={wrapRef} onKeyDown={handleMenuKeyDown}>
        <button
          ref={triggerRef}
          type="button"
          className="ob-account-trigger"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={bilingualLabel('Menu tài khoản', 'Account menu')}
          onClick={() => setOpen((prev) => !prev)}
        >
          <span className="ob-account-avatar" aria-hidden="true">
            {avatarSrc ? (
              <ContentImage src={avatarSrc} alt={displayName} />
            ) : (
              <span>{getAccountInitials(user)}</span>
            )}
          </span>
          <ChevronDown size={14} className={`ob-account-chevron ${open ? 'is-open' : ''}`} aria-hidden="true" />
        </button>

        {open && (
          <div className="ob-account-dropdown" role="menu" aria-label={bilingualLabel('Tùy chọn tài khoản', 'Account options')}>
            <div className="ob-account-header">
              <strong>{displayName}</strong>
              <span><BilingualText vi={roleLabel.vi} en={roleLabel.en} /></span>
            </div>
            {includeMobileLanguage && (
              <div className="ob-overflow-lang-section">
                <span className="ob-overflow-lang-label">
                  <BilingualText vi="Ngôn ngữ" en="Language" />
                </span>
                <LanguageSwitcher compact />
              </div>
            )}
            <div className="ob-account-divider" role="separator" />
            <button
              type="button"
              role="menuitem"
              className="ob-account-item"
              disabled={busyAction}
              onClick={() => {
                setOpen(false);
                setSwitchModalOpen(true);
              }}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span><BilingualText vi="Đổi tài khoản" en="Switch account" /></span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="ob-account-item"
              disabled={busyAction}
              onClick={handleSignOut}
            >
              <LogOut size={15} aria-hidden="true" />
              <span><BilingualText vi="Đăng xuất" en="Sign out" /></span>
            </button>
          </div>
        )}
      </div>

      {switchModalOpen && (
        <Modal
          title={bilingualLabel('Đổi tài khoản?', 'Switch account?')}
          busy={busyAction}
          onClose={() => !busyAction && setSwitchModalOpen(false)}
        >
          <div className="ob-modal-body">
            <p>
              <BilingualText
                vi="Bạn sẽ đăng xuất khỏi tài khoản hiện tại để đăng nhập bằng tài khoản khác. Tiến độ học tập đã lưu sẽ không bị mất."
                en="You will sign out of your current account to sign in with another account. Saved learning progress will not be lost."
              />
            </p>
            <div className="ob-modal-actions">
              <button type="button" className="ob-topbar-btn" disabled={busyAction} onClick={() => setSwitchModalOpen(false)}>
                <BilingualText vi="Hủy" en="Cancel" />
              </button>
              <button type="button" className="ob-primary-inline" disabled={busyAction} onClick={handleConfirmSwitchAccount}>
                <BilingualText vi="Đổi tài khoản" en="Switch account" />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

// Khung trang khảo sát (topbar 2 hàng, menu tài khoản, tiến độ, nội dung).
export function OnboardingLayout({
  children,
  title,
  eyebrow,
  mascotMessage,
  wide = false,
  hideProgress = false,
  backTo,
  progressStep,
  confirmLeave = false,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { saveStatus, markStepVisited, markSkipped, flushDraft } = useOnboarding();
  const [leaveDialog, setLeaveDialog] = useState(null); // null | { to: string, skip: boolean }

  const stepIndex = steps.indexOf(location.pathname);
  const currentStepNumber = progressStep ?? Math.min(Math.max(stepIndex + 1, 1), steps.length);
  const progressPercent = Math.min(100, Math.max(0, (currentStepNumber / steps.length) * 100));
  const previous = backTo || (stepIndex > 0 ? steps[stepIndex - 1] : '/welcome');

  useEffect(() => {
    if (ONBOARDING_STEPS.includes(location.pathname)) {
      markStepVisited(location.pathname);
    }
  }, [location.pathname, markStepVisited]);

  const goSafely = (to, { skip = false } = {}) => {
    if (confirmLeave) {
      setLeaveDialog({ to, skip });
      return;
    }
    if (skip) {
      markSkipped();
    } else {
      flushDraft();
    }
    navigate(to);
  };

  return (
    <div className="ob-shell">
      <header className="ob-topbar">
        <div className="ob-topbar-row">
          <Brand to={null} />
          <div className="ob-topbar-actions">
            <LanguageSwitcher compact className="ob-lang-desktop" />
            <button className="ob-topbar-btn ob-skip-btn" type="button" onClick={() => goSafely('/', { skip: true })}>
              <SkipForward size={15} aria-hidden="true" />
              <span><BilingualText vi="Để sau" en="Skip for now" /></span>
            </button>
            <OnboardingAccountMenu flushDraft={flushDraft} includeMobileLanguage />
          </div>
        </div>
        {!hideProgress && (
          <div
            className="ob-progress-row"
            aria-label={bilingualLabel(`Bước ${currentStepNumber} / ${steps.length}`, `Step ${currentStepNumber} of ${steps.length}`)}
          >
            <small className="ob-progress-step">
              <BilingualText
                vi={`Bước ${currentStepNumber} / ${steps.length}`}
                en={`Step ${currentStepNumber} of ${steps.length}`}
              />
            </small>
            <div className="ob-progress-track">
              <motion.span
                initial={reduceMotion ? false : { width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              />
            </div>
            <span
              className={`ob-save-status ${saveStatus === 'saved' ? 'is-saved' : ''} ${saveStatus === 'error' ? 'is-error' : ''}`.trim()}
              role="status"
              aria-live="polite"
            >
              {saveStatus === 'saving' && (
                <>
                  <Loader2 size={13} className="ob-spin" aria-hidden="true" />
                  <span><BilingualText vi="Đang lưu..." en="Saving..." /></span>
                </>
              )}
              {saveStatus === 'saved' && (
                <>
                  <Check size={13} className="ob-save-check" aria-hidden="true" />
                  <span><BilingualText vi="Đã lưu" en="Saved" /></span>
                </>
              )}
              {saveStatus === 'error' && (
                <>
                  <AlertCircle size={13} aria-hidden="true" />
                  <span><BilingualText vi="Lỗi lưu" en="Save failed" /></span>
                </>
              )}
            </span>
          </div>
        )}
      </header>
      <main className={`ob-main ${wide ? 'is-wide' : ''}`}>
        {!hideProgress && (
          <button className="ob-back" type="button" onClick={() => goSafely(previous)}>
            <ArrowLeft size={17} />
            <span><BilingualText vi="Quay lại" en="Back" /></span>
          </button>
        )}
        <AnimatePresence mode="wait">
          <motion.section
            key={location.pathname}
            className="ob-page"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            {(eyebrow || title) && (
              <div className="ob-heading">
                <div>
                  <span className="ob-eyebrow">{eyebrow}</span>
                  <h1>{title}</h1>
                </div>
                {mascotMessage && <Mascot compact message={mascotMessage} />}
              </div>
            )}
            {children}
          </motion.section>
        </AnimatePresence>
      </main>
      {leaveDialog && (
        <Modal
          title={bilingualLabel('Rời bài kiểm tra trình độ?', 'Leave placement test?')}
          onClose={() => setLeaveDialog(null)}
        >
          <div className="ob-modal-body">
            <p>
              <BilingualText
                vi="Bài kiểm tra trình độ đang diễn ra. Tiến độ đã trả lời sẽ được giữ lại để bạn tiếp tục sau hoặc thoát về trang chủ."
                en="Your placement test is in progress. Answered progress is saved so you can resume later or return to the homepage."
              />
            </p>
            <div className="ob-modal-actions">
              <button type="button" className="ob-topbar-btn" onClick={() => setLeaveDialog(null)}>
                <BilingualText vi="Tiếp tục làm bài" en="Stay on test" />
              </button>
              <button
                type="button"
                className="ob-primary-inline"
                onClick={() => {
                  const { to, skip } = leaveDialog;
                  setLeaveDialog(null);
                  if (skip) {
                    markSkipped();
                  } else {
                    flushDraft();
                  }
                  navigate(to);
                }}
              >
                <BilingualText vi="Rời khỏi trang" en="Leave page" />
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// Thẻ lựa chọn (chọn lý do, trình độ, mục tiêu…).
export function SelectionCard({
  selected,
  disabled = false,
  onClick,
  icon: Icon,
  title,
  titleVi,
  detail,
  detailVi,
  badge,
  badgeVi,
  style,
  color,
  bg,
}) {
  return (
    <motion.button
      type="button"
      className={`ob-selection answer-card ${selected ? 'is-selected selected' : ''}`}
      disabled={disabled}
      onClick={onClick}
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.99 }}
      aria-pressed={selected}
      aria-selected={selected}
      data-state={selected ? 'checked' : 'unchecked'}
      style={{ backgroundColor: '#ffffff', ...style }}
    >
      <span
        className="ob-selection-icon"
        style={color ? { color, backgroundColor: bg || `${color}18` } : undefined}
      >
        {Icon ? <Icon size={24} /> : null}
      </span>
      <span className="ob-selection-copy text-left" style={{ textAlign: 'left', alignItems: 'flex-start' }}>
        <strong className="text-left" style={{ textAlign: 'left' }}><BilingualText className="text-left" vi={titleVi || title} en={title} /></strong>
        {detail && <small className="text-left" style={{ textAlign: 'left' }}><BilingualText className="text-left" vi={detailVi || detail} en={detail} /></small>}
      </span>
      {badge && <em><BilingualText vi={badgeVi || badge} en={badge} /></em>}
      <span className="ob-check">
        <Check size={16} strokeWidth={2.8} color={selected ? "#FFFFFF" : "transparent"} />
      </span>
    </motion.button>
  );
}

// Nút chính (Tiếp tục).
export function PrimaryButton({
  children = <BilingualText vi="TIẾP TỤC" en="CONTINUE" />,
  disabled,
  onClick,
  type = 'button',
  className = '',
}) {
  return (
    <motion.button
      type={type}
      className={`ob-primary ${className}`}
      disabled={disabled}
      onClick={onClick}
      whileTap={{ scale: 0.985 }}
    >
      <span className="ob-primary-text">{children}</span>
      <span className="ob-primary-arrow" aria-hidden="true">→</span>
    </motion.button>
  );
}

// Header khi làm bài kiểm tra: thoát, tiến độ, đổi ngôn ngữ.
export function LessonHeader({ current, total, onExit }) {
  return (
    <header className="ob-lesson-header">
      <div className="flex items-center gap-2.5 shrink-0">
        <button className="hola-close-btn" type="button" onClick={onExit} aria-label={bilingualLabel("Thoát bài học", "Exit lesson")}>
          <X size={20} />
        </button>
        <Brand compact className="ob-lesson-brand" to={null} />
      </div>
      <div className="ob-lesson-progress">
        <motion.span
          animate={{ width: `${(current / total) * 100}%` }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        />
      </div>
      <div className="ob-lesson-actions">
        <LanguageSwitcher compact />
      </div>
    </header>
  );
}

// Hiệu ứng pháo giấy khi hoàn thành.
export function Confetti() {
  return (
    <div className="ob-confetti" aria-hidden="true">
      {Array.from({ length: 24 }, (_, index) => (
        <i key={index} style={{ '--i': index }} />
      ))}
    </div>
  );
}
