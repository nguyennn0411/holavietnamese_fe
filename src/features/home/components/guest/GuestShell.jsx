/**
 * Khung giao diện cho khách (chưa đăng nhập): sidebar, thanh trên cùng, header trang chủ, menu điện thoại.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight, LockKeyhole, Menu, X } from 'lucide-react';
import { Brand } from '@/shared/components/layout/Brand';
import { LanguageSwitcher } from '@/shared/components/common/LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import { localizedSiteField, safeInternalPath, useSiteContent } from '@/features/admin/context/SiteContentContext';
import { siteContentIcon } from '@/shared/components/common/siteContentIcons';
import { MENU_PLACEMENTS } from '@/config/siteContentDefaults';
import { ROUTES } from '@/constants/routes';
import { TRIAL_COURSE_SUMMARIES } from '@/features/learning/trial/data/trialCourseSummaries';

// Lấy các mục menu khách từ cấu hình site.
function useGuestItems() {
  const { t, i18n } = useTranslation('navigation');
  const { getMenuItems } = useSiteContent();
  const language = i18n.resolvedLanguage || i18n.language || 'en';
  return useMemo(() => getMenuItems(MENU_PLACEMENTS.GUEST).map((item) => {
    const targetPath = safeInternalPath(item.path);
    const isRoadmap = item.code === 'GUEST_LEARNING_PATH'
      || ['/learning-path', '/edtech/dashboard'].includes(targetPath);
    // Guests cannot open real courses; point "Khóa học" at the free sample (trial) courses instead.
    const isSampleCourses = item.code === 'GUEST_COURSES' || targetPath === '/courses';
    return {
      ...item,
      to: isRoadmap ? '/#learning-path' : isSampleCourses ? ROUTES.TRIAL : targetPath,
      label: isRoadmap ? t('guestRoadmap') : isSampleCourses ? t('guestSampleCourses') : localizedSiteField(item, 'label', language),
      requiresSignIn: !isRoadmap && !isSampleCourses && item.authRequired,
      icon: siteContentIcon(item.iconKey),
      end: targetPath === '/',
    };
  }), [getMenuItems, language, t]);
}

// Danh sách liên kết điều hướng.
function GuestNavigation({ collapsed = false, onNavigate }) {
  const location = useLocation();
  const guestItems = useGuestItems();
  const { t } = useTranslation('navigation');
  const labelClass = collapsed ? 'sidebar-link__label' : 'sidebar-link__label !max-w-none !opacity-100 !translate-x-0';

  return <nav className="guest-sidebar__nav" aria-label={t('guestNavigation')}>
    {guestItems.map(({ id, code, to, label, icon: Icon, end, requiresSignIn }) => {
      if (!to) return <div key={id ?? code} className="guest-sidebar__link is-disabled" aria-disabled="true" title={label}>
        <span className="sidebar-link__icon"><Icon /></span>
        <b className={labelClass}>{label}</b>
      </div>;
      const [path, hash = ''] = to.split('#');
      const active = hash
        ? location.pathname === path && location.hash === '#' + hash
        : end
          ? location.pathname === path && (!location.hash || location.hash === '#mini-lesson')
          : location.pathname === path || location.pathname.startsWith(path + '/');
      const accessibleLabel = requiresSignIn ? t('guestSignInRequired', { label }) : label;

      return (
        <Link
          key={id ?? code}
          to={to}
          onClick={onNavigate}
          className={'guest-sidebar__link' + (active ? ' is-active' : '')}
          aria-label={accessibleLabel}
          aria-current={active ? (hash ? 'location' : 'page') : undefined}
          title={collapsed || requiresSignIn ? accessibleLabel : undefined}
        >
          <span className="sidebar-link__icon"><Icon aria-hidden="true" /></span>
          <b className={labelClass}>
            {label}
            {requiresSignIn && <LockKeyhole aria-hidden="true" className="ml-1 align-middle !inline-block !h-3 !w-3" />}
          </b>
        </Link>
      );
    })}
  </nav>;
}

// Sidebar khách.
export function GuestSidebar({ collapsed, onToggle }) {
  const { t } = useTranslation('navigation');
  return <aside className="guest-sidebar" aria-label={t('guestNavigation')}>
    <button
      type="button"
      className="sidebar-toggle-btn secondary"
      onClick={onToggle}
      aria-label={collapsed ? t('expandSidebar', { defaultValue: 'Mở rộng thanh điều hướng' }) : t('collapseSidebar', { defaultValue: 'Thu gọn thanh điều hướng' })}
      aria-expanded={!collapsed}
      title={collapsed ? t('expandSidebar', { defaultValue: 'Mở rộng menu' }) : t('collapseSidebar', { defaultValue: 'Thu gọn menu' })}
    >
      <ChevronLeft className="sidebar-toggle-btn__icon" />
    </button>
    <div className="guest-sidebar__brand"><Brand compact collapsed={collapsed} /></div>
    <GuestNavigation collapsed={collapsed} />
  </aside>;
}

/** "Khóa học mẫu › {course}" for /trial, /trial/:course, its lessons and quizzes. */
function TrialBreadcrumb() {
  const { t, i18n } = useTranslation('navigation');
  const location = useLocation();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('vi');
  const courseSlug = location.pathname.slice(ROUTES.TRIAL.length + 1).split('/')[0];
  const course = courseSlug
    ? TRIAL_COURSE_SUMMARIES.find(c => c.slug === courseSlug || c.id === courseSlug || c.code?.toLowerCase() === courseSlug.toLowerCase())
    : null;
  const courseTitle = course ? (isVi ? course.titleVi || course.title : course.title || course.titleVi) : null;
  const atRoot = !courseSlug;

  return <nav aria-label={t('guestBreadcrumb')}>
    <strong className="guest-topbar__crumbs">
      <Link to={ROUTES.TRIAL} aria-current={atRoot ? 'page' : undefined}>{t('guestSampleCourses')}</Link>
      {courseTitle && <>
        <ChevronRight aria-hidden="true" className="guest-topbar__crumb-sep" />
        <Link to={`${ROUTES.TRIAL}/${course.slug}`} title={courseTitle}
          aria-current={location.pathname === `${ROUTES.TRIAL}/${course.slug}` ? 'page' : undefined}>{courseTitle}</Link>
      </>}
    </strong>
  </nav>;
}

// Thanh trên cùng của khách.
export function GuestTopbar({ onOpenMenu }) {
  const { t } = useTranslation('navigation');
  const location = useLocation();
  const guestItems = useGuestItems();
  const isTrialPath = location.pathname === ROUTES.TRIAL || location.pathname.startsWith(`${ROUTES.TRIAL}/`);
  const title = useMemo(() => guestItems.find(({ to }) => {
    if (!to) return false;
    const path = to.split('#')[0];
    return path === '/' ? location.pathname === '/' : location.pathname === path || location.pathname.startsWith(`${path}/`);
  })?.label || t('home'), [guestItems, location.pathname, t]);

  return <header className="guest-topbar">
    <button type="button" className="guest-topbar__menu" onClick={onOpenMenu} aria-label={t('guestOpenNavigation')}><Menu /></button>
    <div className="guest-topbar__title"><small>HolaVietnamese</small>
      {isTrialPath ? <TrialBreadcrumb /> : <strong>{title}</strong>}
    </div>
    <div className="guest-topbar__actions">
      <LanguageSwitcher compact />
      <Link to="/login" className="guest-topbar__signin">{t('signIn')}</Link>
      <Link to={ROUTES.TRIAL} className="guest-topbar__cta">{t('guestTryLesson')}</Link>
    </div>
  </header>;
}

// Header trang chủ (landing) của khách.
export function GuestLandingHeader({ onOpenMenu }) {
  const { t } = useTranslation('navigation');
  const location = useLocation();
  const guestItems = useGuestItems();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);

  const navItems = useMemo(
    () => guestItems.filter((item) => item.to && item.code !== 'GUEST_HOME' && item.to !== '/'),
    [guestItems],
  );
  const primaryItems = navItems.slice(0, 4);
  const overflowItems = navItems.slice(4);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const handlePointer = (event) => {
      if (moreRef.current && !moreRef.current.contains(event.target)) {
        setMoreOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [moreOpen]);

  const isItemActive = (to) => {
    const [path, hash = ''] = to.split('#');
    if (hash) return location.pathname === path && location.hash === `#${hash}`;
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <header className="guest-landing-header">
      <div className="guest-landing-header__inner">
        <div className="guest-landing-header__brand">
          <Brand compact />
        </div>

        <nav className="guest-landing-header__nav" aria-label={t('guestNavigation')}>
          {primaryItems.map(({ id, code, to, label, requiresSignIn }) => {
            const active = isItemActive(to);
            const accessibleLabel = requiresSignIn ? t('guestSignInRequired', { label }) : label;
            return (
              <Link
                key={id ?? code}
                to={to}
                className={`guest-landing-header__link${active ? ' is-active' : ''}`}
                aria-label={accessibleLabel}
                aria-current={active ? (to.includes('#') ? 'location' : 'page') : undefined}
                title={requiresSignIn ? accessibleLabel : undefined}
              >
                <span>{label}</span>
                {requiresSignIn && <LockKeyhole size={12} aria-hidden="true" className="guest-landing-header__lock" />}
              </Link>
            );
          })}

          {overflowItems.length > 0 && (
            <div className="guest-landing-header__more" ref={moreRef}>
              <button
                type="button"
                className={`secondary guest-landing-header__link guest-landing-header__more-btn${moreOpen ? ' is-open' : ''}`}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onClick={() => setMoreOpen((prev) => !prev)}
              >
                <span>{t('more', { defaultValue: 'More' })}</span>
                <ChevronDown size={14} aria-hidden="true" className={moreOpen ? 'is-rotated' : ''} />
              </button>
              {moreOpen && (
                <div className="guest-landing-header__dropdown" role="menu">
                  {overflowItems.map(({ id, code, to, label, icon: Icon, requiresSignIn }) => {
                    const accessibleLabel = requiresSignIn ? t('guestSignInRequired', { label }) : label;
                    return (
                      <Link
                        key={id ?? code}
                        to={to}
                        role="menuitem"
                        className="guest-landing-header__dropdown-item"
                        aria-label={accessibleLabel}
                        onClick={() => setMoreOpen(false)}
                      >
                        <Icon size={15} aria-hidden="true" />
                        <span>{label}</span>
                        {requiresSignIn && <LockKeyhole size={12} aria-hidden="true" className="guest-landing-header__lock" />}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="guest-landing-header__actions">
          <div className="guest-landing-header__lang">
            <LanguageSwitcher compact />
          </div>
          <Link to="/login" className="guest-landing-header__signin">
            {t('signIn')}
          </Link>
          <button
            type="button"
            className="secondary guest-landing-header__menu"
            onClick={onOpenMenu}
            aria-label={t('guestOpenNavigation')}
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

// Menu trượt trên điện thoại.
export function GuestMobileDrawer({ open, onClose }) {
  const { t } = useTranslation('navigation');
  const closeRef = useRef(null);
  const drawerRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;
      const focusable = [...drawerRef.current.querySelectorAll('a[href], button:not([disabled])')];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  return <AnimatePresence>{open && <>
    <motion.button type="button" className="guest-drawer__backdrop" aria-label={t('guestCloseNavigation')} onClick={onClose} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} />
    <motion.aside ref={drawerRef} className="guest-drawer" role="dialog" aria-modal="true" aria-label={t('guestNavigation')} initial={{x:'-100%'}} animate={{x:0}} exit={{x:'-100%'}} transition={{type:'spring',damping:28,stiffness:280}}>
      <div className="guest-drawer__head">
        <Brand compact />
        <button className="hola-close-btn" ref={closeRef} type="button" onClick={onClose} aria-label={t('guestCloseNavigation')}><X/></button>
      </div>
      <GuestNavigation onNavigate={onClose}/>
      <div className="guest-drawer__actions"><Link to="/login" onClick={onClose}>{t('signIn')}</Link><Link to={ROUTES.TRIAL} onClick={onClose}>{t('guestTryLesson')}</Link></div>
    </motion.aside>
  </>}</AnimatePresence>;
}

export default GuestSidebar;
