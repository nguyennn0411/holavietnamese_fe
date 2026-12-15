/**
 * Đọc thông tin tài khoản nằm trong token đăng nhập (JWT).
 * Chỉ dùng để biết token thuộc về ai, không dùng để kiểm tra quyền.
 */
export function tokenUserId(token) {
  if (typeof token !== 'string' || token.split('.').length !== 3) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    // Chỉ lấy userId (số): tên trong token có thể có dấu nên atob đọc không chuẩn, nhưng id thì luôn đúng.
    const id = payload?.userId;
    return id === undefined || id === null || String(id).trim() === '' ? null : String(id).trim().toLowerCase();
  } catch {
    return null;
  }
}

// Hai token có chắc chắn thuộc hai tài khoản khác nhau không (token làm mới của cùng người thì không tính).
export function isDifferentAccount(previousToken, nextToken) {
  const previousId = tokenUserId(previousToken);
  const nextId = tokenUserId(nextToken);
  return previousId !== null && nextId !== null && previousId !== nextId;
}
