import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_USER_SETTINGS,
  getStoredSettings,
  saveStoredSettings,
  getStoredAudioSpeed,
  isPronunciationHintsEnabled,
  isAutoTranslateEnabled,
  isNotificationsEnabled,
  playAudioSpeedSample,
  sendTestNotification,
} from '../src/features/account/services/userSettingsService.js';

test('user settings defaults and local persistence', async () => {
  assert.equal(DEFAULT_USER_SETTINGS.audioSpeed, 1.0);
  assert.equal(DEFAULT_USER_SETTINGS.dailyLearningGoalMinutes, 15);
  assert.equal(DEFAULT_USER_SETTINGS.pronunciationHintsEnabled, true);
  assert.equal(DEFAULT_USER_SETTINGS.autoTranslateEnabled, true);
  assert.equal(DEFAULT_USER_SETTINGS.notificationsEnabled, true);

  // Initial read without window.localStorage
  const settings = getStoredSettings();
  assert.equal(settings.audioSpeed, 1.0);
  assert.equal(settings.dailyLearningGoalMinutes, 15);

  // Partial save
  const updated = saveStoredSettings({ audioSpeed: 0.85, dailyLearningGoalMinutes: 30 });
  assert.equal(updated.audioSpeed, 0.85);
  assert.equal(updated.dailyLearningGoalMinutes, 30);

  // Helper methods
  assert.equal(typeof getStoredAudioSpeed(), 'number');
  assert.equal(typeof isPronunciationHintsEnabled(), 'boolean');
  assert.equal(typeof isAutoTranslateEnabled(), 'boolean');
  assert.equal(typeof isNotificationsEnabled(), 'boolean');

  // Audio sample playback handles absence of window gracefully
  let ended = false;
  const played = playAudioSpeedSample(1.0, 'test', () => { ended = true; });
  assert.equal(played, false);
  assert.equal(ended, true);

  // Notification test handles absence of window gracefully
  const notifResult = await sendTestNotification();
  assert.equal(notifResult.success, false);
  assert.equal(notifResult.status, 'unsupported');
});

test('settings uses HolaSelect and profile goals match the learning path', async () => {
  const { readFileSync } = await import('node:fs');
  const settingsSource = readFileSync(new URL('../src/features/account/pages/settings/SettingsPage.jsx', import.meta.url), 'utf8');
  const profileSource = readFileSync(new URL('../src/features/account/pages/profile/ProfilePage.jsx', import.meta.url), 'utf8');

  assert.match(settingsSource, /import\s*\{\s*HolaSelect\s*\}\s*from\s*['"]@\/shared\/components\/common\/HolaSelect['"]/);
  assert.doesNotMatch(settingsSource, /<select/);
  assert.match(settingsSource, /options=\{audioSpeedOptions\}/);
  assert.match(settingsSource, /options=\{dailyGoalOptions\}/);

  // Profile goals use the same list as the Learning Path preferences (multi-select chips).
  assert.doesNotMatch(profileSource, /<select/);
  assert.match(profileSource, /from\s*['"]@\/features\/learning\/learning-path\/constants\/goalOptions['"]/);
  assert.match(profileSource, /GOAL_OPTIONS\.map/);
  assert.match(profileSource, /learningPathService\.updatePreferences\(\{\s*learningGoals/);
  assert.doesNotMatch(profileSource, /nativeLanguageOptions|targetLevelOptions/);

  // Notification & Email preferences defaults, security lock, role gate, and rollback on failure
  assert.equal(DEFAULT_USER_SETTINGS.learningEmailEnabled, true);
  assert.equal(DEFAULT_USER_SETTINGS.learningReminderEmailEnabled, true);
  assert.equal(DEFAULT_USER_SETTINGS.vocabularyReminderEmailEnabled, false);
  assert.equal(DEFAULT_USER_SETTINGS.achievementEmailEnabled, true);
  assert.equal(DEFAULT_USER_SETTINGS.weeklyReportEmailEnabled, false);
  assert.equal(DEFAULT_USER_SETTINGS.systemEmailEnabled, false);
  assert.equal(DEFAULT_USER_SETTINGS.contentReviewEmailEnabled, true);

  const cardSource = readFileSync(
    new URL('../src/features/account/components/EmailNotificationPreferencesCard.jsx', import.meta.url),
    'utf8',
  );
  assert.match(cardSource, /vocabularyReminderEmailEnabled/);
  assert.match(cardSource, /weeklyReportEmailEnabled/);
  assert.match(cardSource, /roles:\s*\['ADMIN',\s*'CONTENT_CREATOR'\]/);
  assert.match(cardSource, /checked=\{true\}\s+disabled\s+readOnly/);
  assert.match(settingsSource, /EmailNotificationPreferencesCard/);
  assert.match(settingsSource, /committedFormRef/);
  assert.match(settingsSource, /setPrefsSyncError/);
});
