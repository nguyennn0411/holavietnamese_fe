import { useEffect, useMemo, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, LockKeyhole, Menu, X } from 'lucide-react';
import { Brand } from '@/shared/components/layout/Brand';
import { LanguageSwitcher } from '@/shared/components/common/LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import { localizedSiteField, safeInternalPath, useSiteContent } from '@/features/admin/context/SiteContentContext';
import { siteContentIcon } from '@/shared/components/common/siteContentIcons';
import { MENU_PLACEMENTS } from '@/config/siteContentDefaults';
import { ROUTES } from '@/constants/routes';
import { TRIAL_COURSE_SUMMARIES } from '@/features/learning/trial/data/trialCourseSummaries';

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

export function GuestTopbar({ isHome = false, onOpenMenu }) {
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
    {isHome ? (
      <div className="guest-topbar__home-brand"><Brand compact /></div>
    ) : (
      <div className="guest-topbar__title"><small>HolaVietnamese</small>
        {isTrialPath ? <TrialBreadcrumb /> : <strong>{title}</strong>}
      </div>
    )}
    {isHome && (
      <nav className="guest-topbar__home-nav" aria-label={t('guestNavigation')}>
        <Link to="/#learning-path">{t('guestRoadmap')}</Link>
        <Link to="/#trial-courses">{t('guestSampleCourses')}</Link>
        <Link to="/#features">{t('practice', { defaultValue: 'Luyện tập' })}</Link>
        <Link to="/#culture">{t('culture', { defaultValue: 'Khám phá Việt Nam' })}</Link>
      </nav>
    )}
    <div className="guest-topbar__actions">
      <LanguageSwitcher compact />
      <Link to="/login" className="guest-topbar__signin">{t('signIn')}</Link>
      <Link to={ROUTES.TRIAL} className="guest-topbar__cta">{t('guestTryLesson')}</Link>
    </div>
  </header>;
}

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
      <div className="guest-drawer__head"><button ref={closeRef} type="button" onClick={onClose} aria-label={t('guestCloseNavigation')}><X/></button></div>
      <GuestNavigation onNavigate={onClose}/>
      <div className="guest-drawer__actions"><Link to="/login" onClick={onClose}>{t('signIn')}</Link><Link to={ROUTES.TRIAL} onClick={onClose}>{t('guestTryLesson')}</Link></div>
    </motion.aside>
  </>}</AnimatePresence>;
}

export default GuestSidebar;
