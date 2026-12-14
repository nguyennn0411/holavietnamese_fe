/**
 * Các API xác thực: đăng nhập, đăng ký, đăng xuất, lấy hồ sơ, Google login…
 */
import axiosClient from '@/shared/api/axiosClient';

/** @typedef {import('@/shared/api/authApi.types').RegisterRequest} RegisterRequest */
/** @typedef {import('@/shared/api/authApi.types').RegisterResponse} RegisterResponse */
/** @typedef {import('@/shared/api/authApi.types').VerifyEmailOtpResponse} VerifyEmailOtpResponse */
/** @typedef {import('@/shared/api/authApi.types').ResendVerificationOtpResponse} ResendVerificationOtpResponse */

// Tập hợp hàm gọi API /api/auth/*.
const authApi = {
  login: async (username, password) => {
    return axiosClient.post('/api/auth/token', { username, password });
  },

  /** @param {RegisterRequest} payload @returns {Promise<RegisterResponse>} */
  register: async (payload) => {
    return axiosClient.post('/api/auth/register', payload);
  },

  /** @returns {Promise<VerifyEmailOtpResponse>} */
  verifyEmailOtp: async (email, otp) => {
    return axiosClient.post('/api/auth/verify-email/otp', { email, otp });
  },

  /** @returns {Promise<ResendVerificationOtpResponse>} */
  resendVerificationOtp: async (email) => {
    return axiosClient.post('/api/auth/verify-email/resend', { email });
  },

  getProfile: async () => {
    return axiosClient.get('/api/users/me');
  },

  refreshToken: async (token) => {
    return axiosClient.post('/api/auth/refresh', { token });
  },

  logout: async (token) => {
    return axiosClient.post('/api/auth/logout', { token }, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  loginWithGoogle: async (credential) => {
    return axiosClient.post('/api/auth/google', { credential });
  },
};

export default authApi;
