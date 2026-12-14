/**
 * Hướng dẫn tham quan app lần đầu (tour): lần lượt chỉ vào các mục sidebar/header kèm giải thích.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import {
  arrow,
  autoUpdate,
  computePosition,
  flip,
  offset,
  shift,
} from '@floating-ui/react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { BilingualText, useTextLanguage } from '@/shared/components/common/BilingualText';
import './app-tour.css';

/** Set when onboarding is finished; the tour then runs once on the learning path page. */
export const APP_TOUR_PENDING_KEY = 'hola:app-tour-pending';

const APP_TOUR_START_EVENT = 'hola:app-tour-start';

/** Replays the tour right away on the current page ("Replay Nghé guide" on the Learn page). */
export function startAppTour() {
  window.dispatchEvent(new CustomEvent(APP_TOUR_START_EVENT));
}

export function requestAppTour() {
  try {
    localStorage.setItem(APP_TOUR_PENDING_KEY, 'true');
  } catch {
    // Ignore storage errors (private mode): the learner just does not get the tour.
  }
}

// Selector của một mục trong sidebar học viên.
const sidebarItem = (code) => `.learner-sidebar [data-tour="${code}"]`;

// Steps whose element is not on the page (menu item hidden by an admin, AI button hidden
// during a test, small screens) are skipped.
const STEPS = [
  {
    id: 'welcome',
    vi: { title: 'Chào mừng bạn đến với Hola Vietnamese! 🎉', body: 'Lộ trình của bạn đã sẵn sàng. Mình sẽ giới thiệu nhanh các nút quan trọng để bạn dễ bắt đầu nhé.' },
    en: { title: 'Welcome to Hola Vietnamese! 🎉', body: 'Your learning path is ready. Here is a quick look at the main buttons so you know where everything is.' },
  },
  {
    id: 'learning-path',
    target: sidebarItem('LEARNER_LEARNING_PATH'),
    placement: 'right',
    vi: { title: 'Lộ trình học', body: 'Lộ trình cá nhân theo trình độ và mục tiêu của bạn. Bấm "Áp dụng" để bắt đầu học theo lộ trình.' },
    en: { title: 'Learning Path', body: 'A personal path built from your level and goals. Apply it to start learning step by step.' },
  },
  {
    id: 'home',
    target: sidebarItem('LEARNER_HOME'),
    placement: 'right',
    vi: { title: 'Học tập', body: 'Trang chính: tiếp tục bài đang học, xem chuỗi ngày học và mục tiêu hôm nay.' },
    en: { title: 'Learn', body: 'Your home page: continue your current lesson and check your streak and daily goal.' },
  },
  {
    id: 'courses',
    target: sidebarItem('LEARNER_COURSES'),
    placement: 'right',
    vi: { title: 'Khóa học', body: 'Tất cả khóa học theo từng cấp độ, kể cả các khóa ngoài lộ trình của bạn.' },
    en: { title: 'Courses', body: 'Every course by level, including the ones outside your path.' },
  },
  {
    id: 'vocabulary',
    target: sidebarItem('LEARNER_VOCABULARY'),
    placement: 'right',
    vi: { title: 'Từ vựng', body: 'Tra từ, lưu vào sổ tay và ôn lại những từ bạn đã học.' },
    en: { title: 'Vocabulary', body: 'Look up words, save them to your notebook and review what you learned.' },
  },
  {
    id: 'explore',
    target: sidebarItem('LEARNER_EXPLORE'),
    placement: 'right',
    vi: { title: 'Khám phá Việt Nam', body: 'Học tiếng Việt qua các vùng miền và địa danh trên bản đồ.' },
    en: { title: 'Explore Vietnam', body: 'Learn Vietnamese through regions and places on the map.' },
  },
  {
    id: 'culture',
    target: sidebarItem('LEARNER_CULTURE'),
    placement: 'right',
    vi: { title: 'Văn hóa Việt Nam', body: 'Bài viết về phong tục, ẩm thực và lễ hội để bạn hiểu người Việt hơn.' },
    en: { title: 'Vietnamese Culture', body: 'Articles on customs, food and festivals to understand Vietnam better.' },
  },
  {
    id: 'pronunciation',
    target: sidebarItem('LEARNER_PRONUNCIATION'),
    placement: 'right',
    vi: { title: 'Phát âm', body: 'Luyện bảng chữ cái, âm và 6 thanh điệu tiếng Việt.' },
    en: { title: 'Pronunciation', body: 'Practise the alphabet, sounds and the six Vietnamese tones.' },
  },
  {
    id: 'speaking',
    target: sidebarItem('LEARNER_SPEAKING'),
    placement: 'right',
    vi: { title: 'Luyện nói', body: 'Nhập vai các tình huống thực tế như gọi món, hỏi đường, mua sắm.' },
    en: { title: 'Speaking Practice', body: 'Role-play real situations: ordering food, asking the way, shopping.' },
  },
  {
    id: 'ai-conversation',
    target: sidebarItem('LEARNER_AI_CONVERSATION'),
    placement: 'right',
    vi: { title: 'Hội thoại AI', body: 'Trò chuyện tự do với Hola AI để hỏi về từ vựng, ngữ pháp hay văn hóa.' },
    en: { title: 'AI Conversation', body: 'Chat freely with Hola AI about vocabulary, grammar or culture.' },
  },
  {
    id: 'stats',
    target: '.learner-topbar__stats',
    placement: 'bottom',
    vi: { title: 'Tiến độ của bạn', body: 'Trình độ hiện tại, chuỗi ngày học liên tiếp và tổng XP. Học mỗi ngày để giữ chuỗi nhé!' },
    en: { title: 'Your progress', body: 'Your current level, daily streak and total XP. Learn every day to keep the streak going!' },
  },
  {
    id: 'hola-ai',
    target: '.learner-topbar__ai-btn',
    placement: 'bottom',
    vi: { title: 'Hola AI', body: 'Mở trợ lý AI ngay cạnh trang đang học để hỏi bất cứ lúc nào, không phải rời bài học.' },
    en: { title: 'Hola AI', body: 'Open the AI assistant next to any page and ask questions without leaving your lesson.' },
  },
  {
    id: 'language',
    target: '.learner-topbar .language-switcher',
    placement: 'bottom',
    vi: { title: 'Ngôn ngữ giao diện', body: 'Chuyển giao diện giữa tiếng Anh và tiếng Việt bất cứ lúc nào.' },
    en: { title: 'Interface language', body: 'Switch the interface between English and Vietnamese at any time.' },
  },
  {
    id: 'notifications',
    target: '.learner-topbar .notification-menu__trigger',
    placement: 'bottom',
    vi: { title: 'Thông báo', body: 'Nhắc lịch học, huy hiệu mới và các cập nhật về lộ trình của bạn.' },
    en: { title: 'Notifications', body: 'Study reminders, new badges and updates about your path.' },
  },
  {
    id: 'account',
    target: '.learner-topbar .user-menu__trigger',
    placement: 'bottom-end',
    vi: { title: 'Tài khoản', body: 'Hồ sơ, cài đặt, thành tích và đăng xuất. Chúc bạn học vui! 🚀' },
    en: { title: 'Your account', body: 'Profile, settings, achievements and log out. Enjoy learning! 🚀' },
  },
];

const SPOTLIGHT_PADDING = 6;
/** The card edge the arrow sits on, for each side the card can be placed on. */
const ARROW_EDGE = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };

// Tìm phần tử trên trang cho một bước tour.
function findTarget(step) {
  if (!step?.target) return null;
  const el = document.querySelector(step.target);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  return el;
}

// Đọc cờ "cần hiện tour" đã lưu.
function readPending() {
  try {
    return localStorage.getItem(APP_TOUR_PENDING_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * First-visit guided tour of the learner header and sidebar. Each step dims the page, highlights
 * one control and points at it with an arrowed popover.
 */
export function AppTour() {
  const { pathname } = useLocation();
  // Follows the interface language (the same one chosen during onboarding).
  const language = useTextLanguage();
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  // The page the tour was started on; leaving it ends the tour.
  const [tourPath, setTourPath] = useState(null);
  const [target, setTarget] = useState(null);
  const [rect, setRect] = useState(null);
  const [cardEl, setCardEl] = useState(null);
  const [position, setPosition] = useState(null);
  const arrowRef = useRef(null);

  const onLearningPath = pathname.startsWith('/learning-path');

  // Start once the learning path page has rendered, with the sidebar open so its labels show.
  useEffect(() => {
    if (active || !onLearningPath || !readPending()) return undefined;
    window.dispatchEvent(new CustomEvent('hola:sidebar-expand'));
    const timer = setTimeout(() => {
      setIndex(0);
      setTourPath(pathname);
      setActive(true);
    }, 700);
    return () => clearTimeout(timer);
  }, [active, onLearningPath, pathname]);

  // Replay on demand, on whatever learner page is open.
  useEffect(() => {
    const start = () => {
      window.dispatchEvent(new CustomEvent('hola:sidebar-expand'));
      setIndex(0);
      setTourPath(pathname);
      setActive(true);
    };
    window.addEventListener(APP_TOUR_START_EVENT, start);
    return () => window.removeEventListener(APP_TOUR_START_EVENT, start);
  }, [pathname]);

  const finish = useCallback(() => {
    try {
      localStorage.removeItem(APP_TOUR_PENDING_KEY);
    } catch {
      // Ignore
    }
    setActive(false);
    setTarget(null);
    setRect(null);
  }, []);

  // Leaving the page ends the tour (it is not shown again).
  useEffect(() => {
    if (active && tourPath && pathname !== tourPath) finish();
  }, [active, tourPath, pathname, finish]);

  const visibleSteps = active ? STEPS.filter((step) => !step.target || findTarget(step)) : [];
  const step = visibleSteps[index] || null;
  const isLast = index >= visibleSteps.length - 1;

  // Resolve the highlighted element for the current step.
  useLayoutEffect(() => {
    if (!active || !step) return;
    const el = findTarget(step);
    if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    setTarget(el);
  }, [active, step?.id]);

  // Follow the element while the sidebar animates open, the page scrolls or the window resizes.
  useEffect(() => {
    if (!active || !target) {
      setRect(null);
      return undefined;
    }
    let frame = 0;
    let last = '';
    const tick = () => {
      const r = target.getBoundingClientRect();
      const key = `${r.left}|${r.top}|${r.width}|${r.height}`;
      if (key !== last) {
        last = key;
        setRect({ left: r.left, top: r.top, width: r.width, height: r.height });
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [active, target]);

  // Place the popover next to the highlighted control. The position is stored together with the
  // element it was computed for, and the popover stays hidden until it matches the current one: a
  // step never shows the popover at a stale spot (or the top-left corner) while it is measured.
  const stepPlacement = step?.placement || 'bottom';
  useLayoutEffect(() => {
    setPosition(null);
    if (!target || !cardEl) return undefined;
    let cancelled = false;
    const update = () => {
      computePosition(target, cardEl, {
        strategy: 'fixed',
        placement: stepPlacement,
        middleware: [
          offset(16),
          flip({ padding: 12 }),
          shift({ padding: 12 }),
          arrow({ element: arrowRef.current, padding: 16 }),
        ],
      }).then(({ x, y, placement, middlewareData }) => {
        if (cancelled) return;
        setPosition({ x, y, placement, arrow: middlewareData.arrow || {}, target });
      });
    };
    const stop = autoUpdate(target, cardEl, update);
    return () => {
      cancelled = true;
      stop();
    };
  }, [target, cardEl, stepPlacement]);

  const next = useCallback(() => {
    if (isLast) finish();
    else setIndex((i) => i + 1);
  }, [isLast, finish]);

  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') finish();
      else if (event.key === 'ArrowRight' || event.key === 'Enter') next();
      else if (event.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, next, back, finish]);

  if (!active || !step) return null;

  const centered = !step.target;
  const card = (
    <div className="app-tour__card-body">
      <button className="app-tour__close hola-close-btn" type="button" onClick={finish} aria-label={language === 'vi' ? 'Đóng hướng dẫn' : 'Close tour'}>
        <X size={16} />
      </button>
      <span className="app-tour__count">{index + 1} / {visibleSteps.length}</span>
      <h3 className="app-tour__title"><BilingualText vi={step.vi.title} en={step.en.title} /></h3>
      <p className="app-tour__text"><BilingualText vi={step.vi.body} en={step.en.body} /></p>
      <div className="app-tour__actions">
        <button type="button" className="app-tour__skip secondary" onClick={finish}>
          <BilingualText vi="Bỏ qua" en="Skip" />
        </button>
        <div className="app-tour__nav">
          {index > 0 && (
            <button type="button" className="app-tour__btn app-tour__btn--ghost secondary" onClick={back}>
              <ArrowLeft size={15} />
              <BilingualText vi="Quay lại" en="Back" />
            </button>
          )}
          <button type="button" className="app-tour__btn app-tour__btn--primary" onClick={next}>
            {isLast ? (
              <>
                <BilingualText vi="Bắt đầu học" en="Start learning" />
                <Check size={15} />
              </>
            ) : (
              <>
                <BilingualText vi={index === 0 ? 'Bắt đầu' : 'Tiếp'} en={index === 0 ? 'Show me' : 'Next'} />
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(
    <div className="app-tour" role="dialog" aria-modal="true" aria-live="polite">
      {centered || !rect ? (
        <div className="app-tour__backdrop" />
      ) : (
        <div
          className="app-tour__spotlight"
          style={{
            left: rect.left - SPOTLIGHT_PADDING,
            top: rect.top - SPOTLIGHT_PADDING,
            width: rect.width + SPOTLIGHT_PADDING * 2,
            height: rect.height + SPOTLIGHT_PADDING * 2,
          }}
        />
      )}
      {centered ? (
        <div className="app-tour__card app-tour__card--center">{card}</div>
      ) : (
        <div
          ref={setCardEl}
          className="app-tour__card"
          style={{
            left: position?.x ?? 0,
            top: position?.y ?? 0,
            visibility: position && position.target === target ? 'visible' : 'hidden',
          }}
        >
          <div
            ref={arrowRef}
            className="app-tour__arrow"
            style={{
              left: position?.arrow?.x != null ? position.arrow.x : undefined,
              top: position?.arrow?.y != null ? position.arrow.y : undefined,
              [ARROW_EDGE[(position?.placement || stepPlacement).split('-')[0]]]: -7,
            }}
          />
          {card}
        </div>
      )}
    </div>,
    document.body,
  );
}

export default AppTour;
