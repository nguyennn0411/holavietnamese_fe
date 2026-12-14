/**
 * Tải cấu hình site (menu, banner, cờ bật/tắt tính năng) từ BE và cung cấp cho toàn app;
 * dùng giá trị mặc định khi BE lỗi.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BUNDLED_BANNER_IMAGES, DEFAULT_BANNERS, DEFAULT_MENU_ITEMS, RETIRED_MENU_CODES } from '@/config/siteContentDefaults';
import { siteContentService } from '@/features/admin/api/siteContentService';

const SiteContentContext = createContext(null);
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const normalizedKey = (value) => String(value || '').trim().toUpperCase();
const byDisplayOrder = (left, right) => (
  (Number(left?.displayOrder) || 0) - (Number(right?.displayOrder) || 0)
  || String(left?.code || '').localeCompare(String(right?.code || ''))
);

const retiredMenuCodes = new Set(RETIRED_MENU_CODES.map(normalizedKey));
const fallbackMenusByCode = new Map(DEFAULT_MENU_ITEMS.map((item) => [normalizedKey(item.code), item]));
const fallbackBannersByCode = new Map(DEFAULT_BANNERS.map((item) => [normalizedKey(item.code), item]));
const fallbackBannersBySlot = new Map();
DEFAULT_BANNERS.forEach((item) => {
  fallbackBannersBySlot.set(`${item.placement}:${item.displayOrder}`, item);
  const normalizedOrder = Math.floor(Number(item.displayOrder) / 10);
  if (normalizedOrder > 0) {
    fallbackBannersBySlot.set(`${item.placement}:${normalizedOrder}`, item);
  }
});

// Chuẩn hóa danh sách cờ tính năng.
function normalizeFeatures(value) {
  const source = Array.isArray(value) ? value : (Array.isArray(value?.content) ? value.content : value);
  if (Array.isArray(source)) {
    return Object.fromEntries(source.flatMap((item) => {
      const key = normalizedKey(item?.key ?? item?.code ?? item?.featureKey);
      return key ? [[key, item?.enabled !== false]] : [];
    }));
  }
  if (!source || typeof source !== 'object') return {};
  return Object.fromEntries(Object.entries(source).map(([key, setting]) => [
    normalizedKey(key),
    typeof setting === 'object' && setting !== null ? setting.enabled !== false : setting !== false,
  ]));
}

// Chuẩn hóa mục menu (bỏ các mục đã gỡ như Blog/Nghe).
function normalizeMenuItems(value, fallback = DEFAULT_MENU_ITEMS) {
  if (!Array.isArray(value)) return [...fallback];
  return value.filter((item) => !retiredMenuCodes.has(normalizedKey(item?.code))).map((item) => {
    const defaults = fallbackMenusByCode.get(normalizedKey(item?.code)) || {};
    return { ...defaults, ...item };
  }).sort(byDisplayOrder);
}

// Chuẩn hóa banner.
function normalizeBanners(value, fallback = DEFAULT_BANNERS) {
  if (!Array.isArray(value)) return [...fallback];
  return value.map((item) => {
    const defaults = fallbackBannersByCode.get(normalizedKey(item?.code))
      || fallbackBannersBySlot.get(`${item?.placement}:${item?.displayOrder}`)
      || fallbackBannersBySlot.get(`${item?.placement}:${Math.floor(Number(item?.displayOrder) / 10)}`)
      || {};
    const bundledImageUrl = defaults.imageUrl || BUNDLED_BANNER_IMAGES[normalizedKey(item?.code)] || null;
    return {
      ...defaults,
      ...item,
      bundledImageUrl,
    };
  }).sort(byDisplayOrder);
}

// Kiểm tra một (hoặc nhiều) tính năng có đang bật không.
function featureEnabled(features, keyOrKeys, fallback = true) {
  const keys = (Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys]).map(normalizedKey).filter(Boolean);
  for (const key of keys) {
    if (hasOwn(features, key)) return features[key] !== false;
  }
  return fallback;
}

// Kiểm tra banner/menu có nằm trong khoảng thời gian hiển thị không.
function scheduledNow(item, now = Date.now()) {
  const startsAt = item?.startsAt ? Date.parse(item.startsAt) : Number.NaN;
  const endsAt = item?.endsAt ? Date.parse(item.endsAt) : Number.NaN;
  if (Number.isFinite(startsAt) && startsAt > now) return false;
  if (Number.isFinite(endsAt) && endsAt <= now) return false;
  return true;
}

// Lấy trường theo ngôn ngữ (vd titleVi / titleEn).
export function localizedSiteField(item, field, language = 'en') {
  if (!item) return '';
  const vietnamese = String(language || '').toLowerCase().startsWith('vi');
  const preferred = item[`${field}${vietnamese ? 'Vi' : 'En'}`];
  const alternate = item[`${field}${vietnamese ? 'En' : 'Vi'}`];
  return preferred ?? alternate ?? item[field] ?? '';
}

// Chỉ chấp nhận đường dẫn nội bộ an toàn.
export function safeInternalPath(value) {
  if (typeof value !== 'string') return null;
  const path = value.trim();
  const hasUnsafeCharacter = [...path].some((character) => {
    const code = character.charCodeAt(0);
    return character === '\\' || code <= 31 || code === 127;
  });
  if (!path.startsWith('/') || path.startsWith('//') || hasUnsafeCharacter) return null;
  return path;
}

// Chỉ chấp nhận URL ngoài dạng http(s).
export function safeExternalUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export const isLegacyOrAiImage = (url) => {
  if (!url || typeof url !== 'string') return false;
  const lower = url.toLowerCase();
  return lower.includes('/design/hero/slide')
    || lower.includes('slide1_welcome')
    || lower.includes('slide2_speaking')
    || lower.includes('slide3_culture')
    || lower.includes('slide4_journey')
    || lower.includes('slide5_aitutor')
    || lower.includes('gemini_generated')
    || lower.includes('ai-generated');
};

// Chọn ảnh banner phù hợp (bỏ ảnh cũ/AI không còn dùng).
export function resolveBannerImage(banner) {
  const code = normalizedKey(banner?.code);
  const slotKey = `${banner?.placement}:${banner?.displayOrder}`;
  const slotFallback = fallbackBannersBySlot.get(slotKey)
    || fallbackBannersBySlot.get(`${banner?.placement}:${Math.floor(Number(banner?.displayOrder) / 10)}`);

  const bundled = banner?.bundledImageUrl
    || BUNDLED_BANNER_IMAGES[code]
    || slotFallback?.bundledImageUrl
    || slotFallback?.imageUrl
    || null;

  const source = typeof banner?.imageUrl === 'string' ? banner.imageUrl.trim() : '';

  // Reject legacy AI artwork paths and force authentic cultural bundled photos
  if (isLegacyOrAiImage(source)) {
    return bundled || null;
  }

  // If source is a relative asset token that won't resolve at runtime in production
  const isSourceAssetToken = /^(?:\/?src\/|@\/)assets\//i.test(source)
    || /^\/assets\/images\/(?:guest|learner)-carousel\//i.test(source);

  // If it's a genuine remote upload (like Cloudinary) or custom public asset that isn't AI-generated
  if (source && !isSourceAssetToken) {
    if (/^https?:\/\//i.test(source) || /^\/uploads\//i.test(source)) {
      return source;
    }
  }

  return bundled || source || null;
}

const fallbackState = Object.freeze({
  menuItems: [...DEFAULT_MENU_ITEMS],
  banners: DEFAULT_BANNERS.map((banner) => ({ ...banner, bundledImageUrl: banner.imageUrl })),
  features: {},
  source: 'fallback',
});

// Provider cấu hình site.
export function SiteContentProvider({ children }) {
  const [content, setContent] = useState(fallbackState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);

  const refresh = useCallback(async (options = {}) => {
    const requestId = ++requestRef.current;
    setLoading(true);
    try {
      const result = await siteContentService.getPublic(options);
      if (requestId !== requestRef.current) return null;
      const next = {
        menuItems: normalizeMenuItems(result?.menuItems),
        banners: normalizeBanners(result?.banners),
        features: normalizeFeatures(result?.features),
        source: 'remote',
      };
      setContent(next);
      setError(null);
      return next;
    } catch (requestError) {
      if (requestError?.name === 'AbortError' || requestError?.name === 'CanceledError') return null;
      if (requestId === requestRef.current) {
        setContent(fallbackState);
        setError(requestError);
      }
      return null;
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refresh({ signal: controller.signal });
    return () => {
      controller.abort();
      requestRef.current += 1;
    };
  }, [refresh]);

  const isFeatureEnabled = useCallback(
    (keyOrKeys, fallback = true) => featureEnabled(content.features, keyOrKeys, fallback),
    [content.features],
  );

  const getMenuItems = useCallback((placement, { includeDisabled = false } = {}) => (
    content.menuItems.filter((item) => (
      item?.placement === placement
      && (includeDisabled || item?.enabled !== false)
      && (includeDisabled || featureEnabled(content.features, item?.featureKey, true))
    )).sort(byDisplayOrder)
  ), [content.features, content.menuItems]);

  const getBanners = useCallback((placement, { includeDisabled = false } = {}) => {
    const now = Date.now();
    return content.banners.filter((item) => (
      item?.placement === placement
      && (includeDisabled || item?.enabled !== false)
      && (includeDisabled || featureEnabled(content.features, item?.featureKey, true))
      && (includeDisabled || scheduledNow(item, now))
    )).sort(byDisplayOrder);
  }, [content.banners, content.features]);

  const value = useMemo(() => ({
    ...content,
    loading,
    error,
    refresh,
    getMenuItems,
    getBanners,
    isFeatureEnabled,
  }), [content, error, getBanners, getMenuItems, isFeatureEnabled, loading, refresh]);

  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

// Hook đọc cấu hình site.
export function useSiteContent() {
  const context = useContext(SiteContentContext);
  if (!context) throw new Error('useSiteContent must be used within a SiteContentProvider');
  return context;
}

export default SiteContentContext;
