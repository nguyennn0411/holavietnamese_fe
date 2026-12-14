/**
 * Tính "ngày huấn luyện" (YYYY-MM-DD theo giờ máy) để AI Coach biết đã chào hôm nay chưa.
 */
export function getCoachDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
}
