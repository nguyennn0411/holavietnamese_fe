/**
 * Quản lý trạng thái đăng nhập toàn app: người dùng hiện tại, token, đăng nhập, đăng xuất,
 * đăng ký, làm mới thông tin; lưu người dùng vào localStorage.
 */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import authApi from '@/shared/api/authApi';
import { markHasAccount } from '@/utils/userState';
import { getRegistrationVerificationState } from '@/features/auth/emailVerificationFlow';
import { bilingualLabel } from '@/shared/components/common/BilingualText';
import { isDifferentAccount } from '@/shared/utils/authToken';
import { normalizeCefrLevel, USER_LEVEL_CHANGED_EVENT } from '@/shared/utils/userLevel';

const AuthContext = createContext(null);

// Đánh dấu tab vừa tự tải lại do tài khoản bị đổi ở tab khác (để hiện thông báo sau khi tải lại).
const ACCOUNT_SWITCHED_KEY = 'hola:account-switched';

// Chuẩn hóa tên vai trò (bỏ tiền tố ROLE_, viết hoa).
const normalizeRole = (role, fallback = '') => {
  const value = typeof role === 'string' ? role : (role?.name || role?.authority);
  return value ? value.replace(/^ROLE_/, '') : fallback;
};

// Chuẩn hóa danh sách quyền thành mảng chuỗi.
const normalizePermissions = (permissions) => {
  const list = Array.isArray(permissions) ? permissions : permissions ? [permissions] : [];
  return list.map((permission) => typeof permission === 'string' ? permission : (permission.name || permission.authority)).filter(Boolean);
};

// Chuẩn hóa thông tin người dùng từ BE.
const normalizeUser = (userInfo) => ({
  ...userInfo,
  role: normalizeRole(userInfo?.role),
  permissions: normalizePermissions(userInfo?.permissions),
});

// Lưu người dùng vào localStorage.
const persistUser = (userInfo) => {
  const normalizedUser = normalizeUser(userInfo);
  localStorage.setItem('user', JSON.stringify(normalizedUser));
  localStorage.removeItem('roles');
  ['userId', 'username', 'fullName', 'role', 'permissions'].forEach((key) => {
    if (normalizedUser[key] !== undefined) localStorage.setItem(key, key === 'permissions' ? JSON.stringify(normalizedUser[key]) : String(normalizedUser[key]));
  });
};

// Đọc người dùng đã lưu (khi tải lại trang).
const loadPersistedUser = () => {
  const saved = localStorage.getItem('user');
  if (!saved) return null;
  try {
    const normalizedUser = normalizeUser(JSON.parse(saved));
    localStorage.setItem('user', JSON.stringify(normalizedUser));
    localStorage.removeItem('roles');
    return normalizedUser;
  } catch {
    localStorage.removeItem('user');
    return null;
  }
};

/** Every login starts with the full (expanded) sidebar, whatever was saved before. */
const expandSidebarAfterLogin = () => {
  try {
    localStorage.setItem('hola:sidebar-collapsed', 'false');
    localStorage.setItem('hola:learner-sidebar', 'expanded');
    localStorage.setItem('hola:guest-sidebar', 'expanded');
  } catch {
    // Ignore storage errors (private mode).
  }
  window.dispatchEvent(new CustomEvent('hola:sidebar-expand'));
};

// Provider cung cấp user và các hàm đăng nhập/đăng xuất cho toàn app.
export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem('token'));
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem('token'));
  const [user, setUser] = useState(loadPersistedUser);
  const [loading, setLoading] = useState(true);
  // Token gần nhất mà tab này đang dùng, để biết tab khác có đăng nhập tài khoản khác không.
  const lastTokenRef = useRef(accessToken);

  useEffect(() => {
    const syncToken = (event) => {
      const nextToken = event?.detail?.token ?? localStorage.getItem('token');
      setAccessToken(nextToken || null);
      setIsAuthenticated(Boolean(nextToken));
      if (nextToken) lastTokenRef.current = nextToken;
    };
    // Các tab dùng chung một phiên đăng nhập. Khi tab khác đăng nhập tài khoản khác, tab này vẫn giữ
    // dữ liệu của người cũ nhưng gửi token của người mới (gây lỗi 403), nên phải tải lại trang.
    const syncStorageToken = (event) => {
      if (event.key !== 'token') return;
      if (isDifferentAccount(lastTokenRef.current, localStorage.getItem('token'))) {
        try {
          sessionStorage.setItem(ACCOUNT_SWITCHED_KEY, '1');
        } catch {
          // Không lưu được cờ thì chỉ mất thông báo, vẫn tải lại trang.
        }
        window.location.reload();
        return;
      }
      syncToken();
    };
    window.addEventListener('hola:auth-token-changed', syncToken);
    window.addEventListener('storage', syncStorageToken);
    return () => {
      window.removeEventListener('hola:auth-token-changed', syncToken);
      window.removeEventListener('storage', syncStorageToken);
    };
  }, []);

  // Giải thích vì sao trang vừa tự tải lại.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (sessionStorage.getItem(ACCOUNT_SWITCHED_KEY) !== '1') return;
        sessionStorage.removeItem(ACCOUNT_SWITCHED_KEY);
      } catch {
        return;
      }
      toast.info(bilingualLabel(
        'Bạn vừa đăng nhập tài khoản khác ở tab khác, nên trang này đã chuyển sang tài khoản đó.',
        'You signed in to another account in a different tab, so this page switched to that account.',
      ));
    }, 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const syncLevel = (event) => {
      const nextLevel = normalizeCefrLevel(event?.detail?.level);
      setUser((previous) => {
        if (!previous) return previous;
        const currentLevel = normalizeCefrLevel(previous.targetLevel);
        if (currentLevel === nextLevel) return previous;
        const merged = normalizeUser({ ...previous, targetLevel: nextLevel });
        persistUser(merged);
        return merged;
      });
    };
    window.addEventListener(USER_LEVEL_CHANGED_EVENT, syncLevel);
    return () => window.removeEventListener(USER_LEVEL_CHANGED_EVENT, syncLevel);
  }, []);

  // Fetch user profile when authenticated
  const fetchProfile = useCallback(async () => {
    if (!localStorage.getItem('token')) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      // `loading` (initially true) only covers the first auth check. Later profile refreshes run
      // in the background: toggling it again made RequireAuth unmount the page, which then
      // re-ran its effects and refreshed the profile again (endless flicker on /onboarding/completed).
      const data = await authApi.getProfile();
      if (data && data.code === 1000) {
        const profile = data.result;
        setUser(prev => {
          const merged = normalizeUser({ ...prev, ...profile });
          persistUser(merged);
          return merged;
        });
        return data.result;
      }
      return null;
    } catch (error) {
      console.error('Failed to load profile:', error);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateCurrentUser = useCallback((changes) => {
    setUser((previous) => {
      if (!previous) return previous;
      const hasChanges = Object.entries(changes || {}).some(([key, value]) => previous[key] !== value);
      if (!hasChanges) return previous;
      const merged = normalizeUser({ ...previous, ...changes });
      persistUser(merged);
      return merged;
    });
  }, []);

  // On mount: if token exists, load profile
  useEffect(() => {
    if (isAuthenticated) {
      fetchProfile();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, fetchProfile]);

  // LOGIN: call API, store token + user info with one role
  const login = async (username, password) => {
    try {
      const data = await authApi.login(username, password);

      if (data && data.code === 1000 && data.result?.token) {
        const { token, userId, username: uname, fullName, role, permissions, onboardingCompleted } = data.result;

        localStorage.setItem('token', token);
        markHasAccount();

        // Legacy account-agnostic data is unsafe. Keep the current tab's guest draft;
        // OnboardingProvider can claim it only for the freshly authenticated account.
        try {
          localStorage.removeItem('hola:onboarding:v1');
        } catch {
          // Storage can be unavailable in restricted browser contexts.
        }

        const userInfo = {
          userId,
          username: uname,
          fullName: fullName || uname,
          role: normalizeRole(role),
          permissions: normalizePermissions(permissions),
          onboardingCompleted: onboardingCompleted === true,
          targetLevel: null,
        };
        persistUser(userInfo);
        setUser(userInfo);

        const profile = await fetchProfile();
        setAccessToken(token);
        setIsAuthenticated(true);
        expandSidebarAfterLogin();
        // Announce the new token only once the profile (with onboardingCompleted) is loaded.
        // Announcing it earlier flipped isAuthenticated while the user still looked like a
        // fresh account, so the login page sent learners to /onboarding for a moment.
        window.dispatchEvent(new CustomEvent('hola:auth-token-changed', { detail: { token } }));
        return { success: true, user: { ...userInfo, ...profile } };
      }
      return { success: false, message: data?.message || 'Invalid credentials' };
    } catch (error) {
      return {
        success: false,
        status: error?.status,
        code: error?.code,
        data: error?.result,
        message: error?.message || 'Login failed. Please try again.',
      };
    }
  };

  // REGISTER: create an unverified account. Authentication only happens after
  // email verification and a separate login request.
  const register = async (payload) => {
    try {
      const data = await authApi.register(payload);
      const registration = getRegistrationVerificationState(data, import.meta.env.DEV);
      if (registration.success) {
        markHasAccount();
        return {
          success: true,
          data: data.result,
          email: registration.email,
          developmentOtp: registration.developmentOtp,
          message: registration.message,
        };
      }
      return {
        success: false,
        code: data?.code,
        message: data?.message || 'Đăng ký không thành công.',
      };
    } catch (error) {
      const errData = error;
      return {
        success: false,
        code: errData?.code,
        message: errData?.message || error?.message || 'Đăng ký thất bại. Vui lòng kiểm tra lại.',
      };
    }
  };

  // LOGIN WITH GOOGLE: send Google credential to BE
  const loginWithGoogle = async (credential) => {
    try {
      const data = await authApi.loginWithGoogle(credential);

      if (data && data.code === 1000 && data.result?.token) {
        const { token, userId, username: uname, fullName, role, permissions, onboardingCompleted } = data.result;

        localStorage.setItem('token', token);
        markHasAccount();

        // Preserve a current-tab guest draft for the authenticated account handoff.
        try {
          localStorage.removeItem('hola:onboarding:v1');
        } catch {
          // Storage can be unavailable in restricted browser contexts.
        }

        const userInfo = {
          userId,
          username: uname,
          fullName: fullName || uname,
          role: normalizeRole(role),
          permissions: normalizePermissions(permissions),
          onboardingCompleted: onboardingCompleted === true,
          targetLevel: null,
        };
        persistUser(userInfo);
        setUser(userInfo);

        const profile = await fetchProfile();
        setAccessToken(token);
        setIsAuthenticated(true);
        expandSidebarAfterLogin();
        // Announce the new token only once the profile (with onboardingCompleted) is loaded.
        // Announcing it earlier flipped isAuthenticated while the user still looked like a
        // fresh account, so the login page sent learners to /onboarding for a moment.
        window.dispatchEvent(new CustomEvent('hola:auth-token-changed', { detail: { token } }));
        return { success: true, user: { ...userInfo, ...profile } };
      }
      return { success: false, message: data?.message || 'Google login failed' };
    } catch (error) {
      return { success: false, message: error?.message || 'Google login failed. Please try again.' };
    }
  };

  // LOGOUT: call API, clear session, preserve account-scoped onboarding drafts
  const logout = async (options = {}) => {
    const redirectTo = typeof options?.redirectTo === 'string' ? options.redirectTo : '/';
    const token = localStorage.getItem('token');
    // Drop the token first: requests still running on the page being left must not see it
    // (their 401 would otherwise redirect to /login?from=<old page>).
    localStorage.removeItem('token');
    try {
      if (token) {
        await authApi.logout(token);
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('token');
      window.dispatchEvent(new CustomEvent('hola:auth-token-changed', { detail: { token: null } }));
      localStorage.removeItem('user');
      ['userId', 'username', 'fullName', 'role', 'roles', 'permissions'].forEach((key) => localStorage.removeItem(key));
      try {
        localStorage.removeItem('hola:onboarding:v1');
        localStorage.removeItem('hola:onboarding:guest');
        sessionStorage.removeItem('hola:onboarding:guest-session');
        window.dispatchEvent(new CustomEvent('hola:onboarding-reset'));
      } catch (err) {
        console.warn('Failed to reset active onboarding state on logout:', err);
      }
      setAccessToken(null);
      setIsAuthenticated(false);
      setUser(null);
      if (redirectTo) {
        try {
          if (typeof navigate === 'function') {
            navigate(redirectTo, { replace: true });
          } else {
            window.location.href = redirectTo;
          }
        } catch {
          window.location.href = redirectTo;
        }
      }
    }
  };

  const hasRole = (role) => {
    if (!user?.role) return false;
    return normalizeRole(user.role, '') === normalizeRole(role, '');
  };

  const hasPermission = (permission) => Boolean(user?.permissions?.includes(permission));

  const isAdmin = hasRole('ADMIN');
  const isContentCreator = hasRole('CONTENT_CREATOR');
  const isLearner = hasRole('LEARNER');

  const contextValue = {
    accessToken,
    isAuthenticated,
    user,
    loading,
    login,
    loginWithGoogle,
    register,
    logout,
    hasRole,
    hasPermission,
    isAdmin,
    isContentCreator,
    isLearner,
    fetchProfile,
    updateCurrentUser,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook dùng trong component: const { user, login, logout } = useAuth().
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
