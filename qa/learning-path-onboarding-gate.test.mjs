import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { needsLearningPathOnboarding } from '../src/features/learning/learning-path/utils/onboardingGate.js';

const read = (path) => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('Learning Path only offers onboarding after loading saved path data', async () => {
  const [app, page] = await Promise.all([
    read('../src/app/router/AppRouter.jsx'),
    read('../src/features/learning/learning-path/pages/LearningPathPage.jsx'),
  ]);
  assert.match(app, /<RequireAuth fallbackFeature="learning" \/>/);
  assert.match(app, /path=\{ROUTES\.LEARNING_PATH\} element=\{<LearningPathPage \/>\}/);
  assert.match(page, /if \(!path\.data\) return <LearningPathSkeleton\/>;\s*if \(needsLearningPathOnboarding\(user, path\.data\)\)/);
  assert.match(page, /to="\/onboarding\/reason"/);
  assert.match(page, /onboardingGate: true/);
  assert.match(page, /path\.data\?\.requiresLevel/);
  assert.match(page, /Hãy xác định trình độ hiện tại/);
});

test('returning learners stay on the path even if their onboarding flag is missing or false', () => {
  const learner = { role: 'LEARNER', onboardingCompleted: false };
  const empty = { activePath: [], preferences: { pathRevision: 0 }, progression: { completedAssessments: [] } };
  assert.equal(needsLearningPathOnboarding(learner, null), false);
  assert.equal(needsLearningPathOnboarding(learner, empty), true);
  assert.equal(needsLearningPathOnboarding({ ...learner, onboardingCompleted: true }, empty), false);
  assert.equal(needsLearningPathOnboarding({ role: 'ROLE_ADMIN' }, empty), false);
  assert.equal(needsLearningPathOnboarding({ role: 'CONTENT_CREATOR' }, empty), false);
  assert.equal(needsLearningPathOnboarding(learner, { ...empty, activePath: [{ id: 1, courseCompleted: true }] }), false);
  assert.equal(needsLearningPathOnboarding(learner, { ...empty, preferences: { pathRevision: 2 } }), false);
  assert.equal(needsLearningPathOnboarding({ role: 'LEARNER' }, { ...empty, progression: { completedAssessments: [{ level: 'A2' }] } }), false);
});

test('onboarding completion redirects to the canonical Learning Path route', async () => {
  const [engine, service, login, pages] = await Promise.all([
    read('../src/features/onboarding/services/recommendationEngine.js'),
    read('../src/features/onboarding/services/onboardingService.js'),
    read('../src/features/auth/pages/auth/LoginPage.jsx'),
    read('../src/features/onboarding/pages/OnboardingPages.jsx'),
  ]);
  assert.match(engine, /return `\/learning-path\?\$\{params\.toString\(\)\}`/);
  assert.match(service, /learningPathService\.updatePreferences/);
  assert.match(login, /user\?\.onboardingCompleted !== true/);
  assert.doesNotMatch(login, /loggedUser\?\.targetLevel\)\s*\? defaultLearningPath/);
  assert.match(pages, /await onboardingService\.syncProgress\(\);\s*await fetchProfile\(\);/);
});

test('onboarding remembers a requested Learning Path destination', async () => {
  const pages = await read('../src/features/onboarding/pages/OnboardingPages.jsx');
  assert.match(pages, /\['\/learning-path', '\/edtech\/dashboard'\]/);
  assert.match(pages, /requestedDestination/);
  assert.match(pages, /LƯU VÀ XEM LỘ TRÌNH ĐỀ XUẤT/);
});
