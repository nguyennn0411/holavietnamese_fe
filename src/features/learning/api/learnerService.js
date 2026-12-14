/**
 * Gọi API của học viên: xác minh email, quên mật khẩu, khảo sát, hồ sơ, ảnh đại diện,
 * cài đặt, tiến độ, điểm danh, tim, thành tích.
 */
import axiosClient from '@/shared/api/axiosClient';

const resultOf = (response) => response?.result ?? response;

export const learnerService = {
  // --- Xác minh email và quên mật khẩu ---
  verifyEmailByToken(token) {
    return axiosClient.get('/api/auth/verify-email', { params: { token } });
  },
  resendVerificationEmail(email) {
    return axiosClient.post('/api/auth/verify-email/resend', { email });
  },
  forgotPasswordInitiate(email) {
    return axiosClient.post('/api/auth/forgot-password/initiate', { email });
  },
  forgotPasswordVerifyOtp(email, otp) {
    return axiosClient.post('/api/auth/forgot-password/verify-otp', { email, otp });
  },
  forgotPasswordReset(email, otp, newPassword) {
    return axiosClient.post('/api/auth/forgot-password/reset-password', { email, otp, newPassword });
  },
  // Lưu kết quả khảo sát ban đầu.
  saveOnboarding(data) {
    return axiosClient.post('/api/users/onboarding', {
      nativeLanguage: data.nativeLanguage,
      learningGoal: data.learningGoal,
      targetLevel: data.targetLevel,
      dailyLearningGoalMinutes: data.dailyLearningGoalMinutes ?? data.dailyMinutes,
      country: data.country || '',
    });
  },
  // --- Hồ sơ và ảnh đại diện ---
  async getProfile() {
    return resultOf(await axiosClient.get('/api/users/me'));
  },
  updateProfile(data) {
    const fields = ['fullName', 'phoneNumber', 'avatarUrl', 'country', 'nativeLanguage', 'learningGoal', 'targetLevel'];
    const payload = Object.fromEntries(fields.filter((key) => data[key] !== undefined).map((key) => [key, data[key]]));
    return axiosClient.put('/api/users/me', payload);
  },
  getAvatarUploadSignature() {
    return axiosClient.post('/api/users/me/avatar/signature');
  },
  saveAvatarUrl(avatarUrl) {
    return axiosClient.put('/api/users/me/avatar', { avatarUrl });
  },
  // Tải ảnh đại diện lên Cloudinary rồi lưu URL.
  async uploadAvatar(file) {
    const signatureResponse = await this.getAvatarUploadSignature();
    const signature = resultOf(signatureResponse);
    const requiredFields = ['uploadUrl', 'apiKey', 'timestamp', 'signature'];
    if (!requiredFields.every((field) => signature?.[field] !== undefined && signature[field] !== '')) {
      throw new Error(signatureResponse?.message || 'Không nhận được thông tin tải ảnh hợp lệ.');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', signature.apiKey);
    formData.append('timestamp', String(signature.timestamp));
    formData.append('signature', signature.signature);
    if (signature.folder) formData.append('folder', signature.folder);
    if (signature.publicId) formData.append('public_id', signature.publicId);

    const cloudinaryResponse = await fetch(signature.uploadUrl, {
      method: 'POST',
      body: formData,
    });
    const uploaded = await cloudinaryResponse.json().catch(() => ({}));
    if (!cloudinaryResponse.ok) {
      throw new Error(uploaded?.error?.message || uploaded?.message || 'Upload ảnh thất bại.');
    }
    if (!uploaded?.secure_url) {
      throw new Error('Cloudinary không trả về đường dẫn ảnh.');
    }

    return this.saveAvatarUrl(uploaded.secure_url);
  },
  // --- Cài đặt ---
  async getSettings() {
    return resultOf(await axiosClient.get('/api/users/settings'));
  },
  updateSettings(data) {
    const payload = {
      audioSpeed: Number(data.audioSpeed),
      pronunciationHintsEnabled: data.pronunciationHintsEnabled ?? data.pronunciationTips ?? false,
      autoTranslateEnabled: data.autoTranslateEnabled ?? data.showTranslation ?? false,
      notificationsEnabled: data.notificationsEnabled ?? data.emailNotifications ?? false,
      dailyLearningGoalMinutes: Number(data.dailyLearningGoalMinutes ?? data.dailyGoalMinutes),
    };
    [
      'learningEmailEnabled',
      'learningReminderEmailEnabled',
      'vocabularyReminderEmailEnabled',
      'achievementEmailEnabled',
      'weeklyReportEmailEnabled',
      'systemEmailEnabled',
      'contentReviewEmailEnabled',
    ].forEach((field) => {
      if (typeof data[field] === 'boolean') {
        payload[field] = data[field];
      }
    });
    return axiosClient.put('/api/users/settings', payload);
  },
  /** Only the daily study goal; the other settings stay as they are. */
  updateDailyStudyMinutes(minutes) {
    return axiosClient.put('/api/users/settings', { dailyLearningGoalMinutes: Number(minutes) });
  },
  // --- Tiến độ, điểm danh, tim, thành tích ---
  async getProgressData() {
    return resultOf(await axiosClient.get('/api/users/progress'));
  },
  async checkInToday() {
    return resultOf(await axiosClient.post('/api/users/checkin'));
  },
  async updateHearts(hearts) {
    return resultOf(await axiosClient.put('/api/users/hearts', { hearts }));
  },
  async getMyLearningOverview() {
    return resultOf(await axiosClient.get('/api/users/progress'));
  },
  async getAchievements() {
    return resultOf(await axiosClient.get('/api/users/achievements'));
  },
};
