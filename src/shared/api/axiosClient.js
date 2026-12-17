/**
 * Axios dùng chung cho cả app: gắn token, tự làm mới token khi hết hạn (401),
 * chuẩn hóa thông báo lỗi và xử lý chế độ bảo trì.
 */
import axios from 'axios';
import { isLearningAccessError } from '@/features/learning/shared/utils/learningAccessErrors';

const API_BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) || 'http://localhost:8080';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Phiên trò chuyện AI không còn hoặc thuộc tài khoản khác cũng trả 403. Đó không phải là thiếu quyền vào
// trang, nên để màn chat tự xử lý thay vì chuyển sang trang "Không có quyền truy cập".
const AI_CHAT_PREFIXES = ['/api/ai/sessions', '/api/ai/roleplay', '/api/ai/coach'];
const isAiChatRequest = (url = '') => AI_CHAT_PREFIXES.some((prefix) => url.startsWith(prefix));

// Public API endpoints that don't need a Bearer token
const PUBLIC_API_PREFIXES = [
  '/api/auth/token',
  '/api/auth/logout',
  '/api/auth/refresh',
  '/api/auth/google',
  '/api/auth/register',
  '/api/users/register',
  '/api/auth/verify-email',
  '/api/auth/forgot-password',
  '/api/system/maintenance',
  '/api/culture',
];

const isPublicApiRequest = (url = '') => PUBLIC_API_PREFIXES.some((prefix) => url.startsWith(prefix));

// REQUEST interceptor: auto-attach Bearer token
axiosClient.interceptors.request.use(
  (config) => {
    // Let the browser create the multipart boundary for file uploads.
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      if (typeof config.headers?.delete === 'function') config.headers.delete('Content-Type');
      else delete config.headers['Content-Type'];
    }
    const isPublic = isPublicApiRequest(config.url);
    if (!isPublic) {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Xóa toàn bộ dữ liệu đăng nhập lưu trên trình duyệt (khi token không còn hợp lệ).
const clearAuthStorage = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  ['userId', 'username', 'fullName', 'role', 'roles'].forEach((key) => localStorage.removeItem(key));
};

// Single-flight refresh promise so concurrent 401 responses share one refresh call.
let refreshPromise = null;

function refreshAccessToken(currentToken) {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(
        `${API_BASE_URL}/api/auth/refresh`,
        { token: currentToken },
        { headers: { 'Content-Type': 'application/json' } },
      )
      .then((res) => {
        const body = res?.data;
        const payload = body?.result ?? body?.data ?? body;
        const refreshedToken = payload?.token ?? payload?.accessToken;
        if (!refreshedToken) {
          const err = new Error(body?.message || 'Không thể làm mới phiên đăng nhập.');
          err.status = res?.status || 401;
          err.errorCode = body?.errorCode || 'TOKEN_REFRESH_FAILED';
          throw err;
        }
        return refreshedToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

const ERROR_MESSAGES_BY_CODE = {
  INVALID_CREDENTIALS: 'Tài khoản hoặc mật khẩu không đúng.',
  JWT_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  JWT_INVALID: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.',
  REFRESH_TOKEN_EXPIRED: 'Phiên làm mới đã hết hạn. Vui lòng đăng nhập lại.',
  TOKEN_REFRESH_FAILED: 'Không thể làm mới phiên đăng nhập. Vui lòng đăng nhập lại.',
  ACCESS_DENIED: 'Bạn không có quyền truy cập chức năng này.',
  VALIDATION_FAILED: 'Dữ liệu nhập vào chưa hợp lệ. Vui lòng kiểm tra lại.',
  DATABASE_CONNECTION_FAILED: 'Không thể kết nối cơ sở dữ liệu. Vui lòng thử lại sau.',
  DATABASE_CONSTRAINT_VIOLATION: 'Dữ liệu bị trùng lặp hoặc xung đột với bản ghi hiện có.',
  EXTERNAL_SERVICE_UNAVAILABLE: 'Dịch vụ bên ngoài tạm thời không khả dụng. Vui lòng thử lại sau.',
  INTERNAL_SERVER_ERROR: 'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.',
};

function resolveErrorMessage(responseBody, error, status) {
  if (responseBody?.message && typeof responseBody.message === 'string') {
    return responseBody.message;
  }
  const codeKey = responseBody?.errorCode;
  if (codeKey && ERROR_MESSAGES_BY_CODE[codeKey]) {
    return ERROR_MESSAGES_BY_CODE[codeKey];
  }
  if (!error?.response) {
    return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }
  if (status === 400) return ERROR_MESSAGES_BY_CODE.VALIDATION_FAILED;
  if (status === 401) return ERROR_MESSAGES_BY_CODE.JWT_EXPIRED;
  if (status === 403) return ERROR_MESSAGES_BY_CODE.ACCESS_DENIED;
  if (status === 404) return 'Không tìm thấy dữ liệu được yêu cầu.';
  if (status === 409) return ERROR_MESSAGES_BY_CODE.DATABASE_CONSTRAINT_VIOLATION;
  if (status >= 500) return ERROR_MESSAGES_BY_CODE.INTERNAL_SERVER_ERROR;
  return error?.message || 'Đã xảy ra lỗi không xác định.';
}

// RESPONSE interceptor: unwrap ApiResponse and centralize authentication failures
axiosClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    // Request cancellation is expected during navigation and React StrictMode
    // remounts. Preserve the original cancellation metadata so feature hooks
    // can ignore it instead of presenting "canceled" as an application error.
    if (
      axios.isCancel(error)
      || error?.code === 'ERR_CANCELED'
      || error?.name === 'CanceledError'
      || error?.name === 'AbortError'
    ) {
      return Promise.reject(error);
    }

    const status = error.response?.status;
    const responseBody = error.response?.data;
    const originalRequest = error.config;
    const isPublic = PUBLIC_API_PREFIXES.some(prefix => originalRequest?.url?.startsWith(prefix));

    if (status === 503 && Number(responseBody?.code) === 6001) {
      window.dispatchEvent(new CustomEvent('hola:system-maintenance', {
        detail: { active: true, notice: responseBody?.message || '' },
      }));
    }

    // A request sent with a token that is no longer the current one (the user logged out or
    // switched account meanwhile) must not refresh, clear storage or redirect to the login page:
    // that used to remember the old page as ?from= and send the next account there.
    const authHeader = originalRequest?.headers?.Authorization || originalRequest?.headers?.authorization;
    const sentToken = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '') : null;
    if (status === 401 && sentToken && sentToken !== localStorage.getItem('token')) {
      const staleError = new Error(responseBody?.message || 'Phiên đăng nhập đã thay đổi.');
      staleError.status = status;
      staleError.code = responseBody?.code;
      staleError.errorCode = responseBody?.errorCode;
      staleError.requestId = responseBody?.requestId;
      return Promise.reject(staleError);
    }

    // Single-flight refresh: concurrent 401 requests await one shared refresh Promise.
    let refreshNetworkFailure = false;
    if (status === 401 && !isPublic && !originalRequest?._retry) {
      const currentToken = localStorage.getItem('token');
      if (currentToken) {
        originalRequest._retry = true;
        try {
          const refreshedToken = await refreshAccessToken(currentToken);
          localStorage.setItem('token', refreshedToken);
          window.dispatchEvent(new CustomEvent('hola:auth-token-changed', { detail: { token: refreshedToken } }));
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
          return axiosClient(originalRequest);
        } catch (refreshError) {
          if (!refreshError?.response && refreshError?.status == null) {
            refreshNetworkFailure = true;
          }
        }
      }
    }

    // Only clear session & redirect to /login when the server confirmed 401 (never on transient network failure).
    if (status === 401 && !refreshNetworkFailure) {
      const path = window.location.pathname;
      clearAuthStorage();
      if (!isPublicApiRequest(error.config?.url) && path !== '/login') {
        const returnTo = `${path}${window.location.search}`;
        window.location.assign(`/login?from=${encodeURIComponent(returnTo)}`);
      }
    } else if (status === 403 && !originalRequest?.handleRoleplayAccessError && !isAiChatRequest(error.config?.url) && !isLearningAccessError({ status, code: responseBody?.code })
        && !isPublicApiRequest(error.config?.url) && window.location.pathname !== '/forbidden') {
      window.location.assign('/forbidden');
    }

    const normalizedError = new Error(resolveErrorMessage(responseBody, error, status));
    normalizedError.status = status;
    normalizedError.code = responseBody?.code;
    normalizedError.errorCode = responseBody?.errorCode ?? (typeof responseBody?.code === 'string' ? responseBody.code : undefined);
    normalizedError.requestId = responseBody?.requestId || error.response?.headers?.['x-request-id'];
    normalizedError.fieldErrors = responseBody?.fieldErrors;
    normalizedError.details = responseBody?.error ?? responseBody?.details ?? responseBody;
    normalizedError.result = responseBody?.result;
    return Promise.reject(normalizedError);
  },
);

export default axiosClient;
