/**
 * Lấy các ảnh minh họa không trùng lặp của hoạt động.
 */
export function distinctIllustrations(content, placement) {
  if (!Array.isArray(content?.illustrations)) return [];
  const seen = new Set();
  return content.illustrations.filter(image => {
    if (!image || (image.placement === 'inline') !== (placement === 'inline')) return false;
    const key = JSON.stringify([image.imageUrl || '', image.captionVi || '', image.captionEn || '', image.placement || '']);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
