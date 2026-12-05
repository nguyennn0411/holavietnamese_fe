import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  extractLearningPathLevel,
  normalizeCefrLevel,
  resolveHeaderLevel,
  USER_LEVEL_CHANGED_EVENT,
} from '../src/shared/utils/userLevel.js';

const read = (path) => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('normalizeCefrLevel validates and normalizes CEFR levels strictly', () => {
  assert.equal(normalizeCefrLevel('a1'), 'A1');
  assert.equal(normalizeCefrLevel('  b2  '), 'B2');
  assert.equal(normalizeCefrLevel('C2'), 'C2');
  assert.equal(normalizeCefrLevel(''), null);
  assert.equal(normalizeCefrLevel('   '), null);
  assert.equal(normalizeCefrLevel('A0'), null);
  assert.equal(normalizeCefrLevel('UNKNOWN'), null);
  assert.equal(normalizeCefrLevel(null), null);
  assert.equal(normalizeCefrLevel(undefined), null);
});

test('extractLearningPathLevel reads backend resolved CEFR level accurately', () => {
  assert.equal(
    extractLearningPathLevel({ preferences: { level: 'B1' }, progression: { currentLevel: 'A2' } }),
    'B1',
  );
  assert.equal(
    extractLearningPathLevel({ requiresLevel: true, preferences: { level: null }, progression: { currentLevel: 'B2' } }),
    null,
  );
  assert.equal(
    extractLearningPathLevel({ preferences: {}, progression: { currentLevel: 'a2' } }),
    'A2',
  );
  assert.equal(extractLearningPathLevel(null), null);
});

test('resolveHeaderLevel maps dynamically to each user without hardcoded fallback', () => {
  // Authoritative learning-path result overrides stale profile level
  assert.equal(
    resolveHeaderLevel({
      stats: { level: 'A1', levelLoaded: true },
      user: { targetLevel: 'B2' },
    }),
    'A1',
  );

  // User with no level yet displays dash rather than stale/hardcoded B2 or A2
  assert.equal(
    resolveHeaderLevel({
      stats: { level: null, levelLoaded: true },
      user: { targetLevel: 'B2' },
    }),
    '—',
  );

  // Before learning-path loads, use the authenticated user profile targetLevel
  assert.equal(
    resolveHeaderLevel({
      stats: { level: null, levelLoaded: false },
      user: { targetLevel: 'C1' },
    }),
    'C1',
  );

  // Unplaced user before learning-path loads still shows dash
  assert.equal(
    resolveHeaderLevel({
      stats: { level: null, levelLoaded: false },
      user: { targetLevel: null },
    }),
    '—',
  );
});

test('header, layout, auth context, learning path, onboarding, and profile stay synced on user level', async () => {
  const [shell, layout, auth, hook, lpPage, obService, obPages, profile] = await Promise.all([
    read('../src/shared/components/learner/LearnerShell.jsx'),
    read('../src/shared/layouts/MainLayout.jsx'),
    read('../src/features/auth/context/AuthContext.jsx'),
    read('../src/features/learning/learning-path/hooks/useLearningPath.js'),
    read('../src/features/learning/learning-path/pages/LearningPathPage.jsx'),
    read('../src/features/onboarding/services/onboardingService.js'),
    read('../src/features/onboarding/pages/OnboardingPages.jsx'),
    read('../src/features/account/pages/profile/ProfilePage.jsx'),
  ]);

  assert.match(shell, /resolveHeaderLevel\(\{\s*stats,\s*user\s*\}\)/);
  assert.doesNotMatch(shell, /['"]B2['"]|['"]A2['"]/);

  assert.match(layout, /learningPathService\.me/);
  assert.match(layout, /extractLearningPathLevel/);
  assert.match(layout, /USER_LEVEL_CHANGED_EVENT/);
  assert.match(layout, /\[isAuthenticated,\s*userId,\s*updateCurrentUser\]/);

  assert.match(auth, /USER_LEVEL_CHANGED_EVENT/);
  assert.match(auth, /targetLevel:\s*null/);

  assert.match(hook, /notifyUserLevelChanged\(extractLearningPathLevel\(next\)\)/);
  assert.match(lpPage, /updateCurrentUser\?\.\(\{\s*targetLevel:/);
  assert.match(obService, /notifyUserLevelChanged\(recommendation\.targetLevel\)/);
  assert.match(obPages, /targetLevel:\s*recommendation\.targetLevel/);
  assert.match(profile, /learningPathService/);
  assert.equal(USER_LEVEL_CHANGED_EVENT, 'hola:learning-level-changed');
});
