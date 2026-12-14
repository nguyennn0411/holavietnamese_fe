/**
 * Hàm ghép className cho Tailwind (bản rút gọn của clsx + tailwind-merge).
 */
function toVal(mix) {
  let k, y, str = '';

  if (typeof mix === 'string' || typeof mix === 'number') {
    str += mix;
  } else if (typeof mix === 'object') {
    if (Array.isArray(mix)) {
      const len = mix.length;
      for (k = 0; k < len; k++) {
        if (mix[k]) {
          if ((y = toVal(mix[k]))) {
            if (str) str += ' ';
            str += y;
          }
        }
      }
    } else {
      for (k in mix) {
        if (mix && mix[k]) {
          if (str) str += ' ';
          str += k;
        }
      }
    }
  }

  return str;
}

// Ghép nhiều className (chuỗi, mảng, object điều kiện) thành một chuỗi.
export function clsx(...args) {
  let i = 0, tmp, str = '', len = args.length;
  for (; i < len; i++) {
    if ((tmp = args[i])) {
      if ((tmp = toVal(tmp))) {
        if (str) str += ' ';
        str += tmp;
      }
    }
  }
  return str;
}

// Gộp className Tailwind (bản đơn giản: chỉ nối chuỗi).
export function twMerge(...args) {
  return clsx(...args);
}

// Hàm dùng chính: cn('a', cond && 'b').
export function cn(...inputs) {
  return clsx(...inputs);
}

export default cn;
