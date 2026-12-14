/**
 * Hiệu ứng chuyển trang (mờ dần); `still` tắt hiệu ứng cho trang làm bài kiểm tra để không bị nháy.
 */
import { motion, useReducedMotion } from 'motion/react';

/**
 * Fades a new page in. `still` skips the entrance (and the CSS content-rise stagger),
 * for pages where a fade reads as a flash, such as opening a quiz from its lesson.
 */
export function PageTransition({ children, className = '', still = false }) {
  const reduceMotion = useReducedMotion();
  const instant = reduceMotion || still;
  return (
    <motion.div
      className={`page-transition ${still ? 'page-transition--still' : ''} ${className}`.trim().replace(/\s+/g, ' ')}
      initial={instant ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}

      transition={{ duration: instant ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
