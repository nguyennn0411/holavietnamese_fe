import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {
  extractLearningPathLevel,
  nextAutoVocabularyLevel,
  resolveHeaderLevel,
  resolveLearnerCefrLevel,
  USER_LEVEL_CHANGED_EVENT,
} from '../src/shared/utils/userLevel.js';

const read = (path) => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('1 & 2. Header A1 with course A2 -> default filter A1; Header A2 with course B1 -> default filter A2', () => {
  // Learner A1 enrolled in A2.1 course: authoritative path is A1
  const statsA1 = { level: extractLearningPathLevel({ preferences: { level: 'A1' } }), levelLoaded: true };
  assert.equal(resolveHeaderLevel({ stats: statsA1, user: { targetLevel: 'A1' } }), 'A1');
  const learnerA1 = resolveLearnerCefrLevel({ stats: statsA1, user: { targetLevel: 'A1' } });
  assert.equal(learnerA1, 'A1');
  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: '',
      hasOtherSearchCriteria: false,
      learnerLevel: learnerA1,
      levelReady: true,
      autoAppliedLevel: null,
      manuallyOverridden: false,
    }),
    { shouldUpdate: true, nextLevel: 'A1' },
  );

  // Learner A2 enrolled in B1 course: authoritative path is A2
  const statsA2 = { level: extractLearningPathLevel({ progression: { currentLevel: 'A2' } }), levelLoaded: true };
  assert.equal(resolveHeaderLevel({ stats: statsA2, user: {} }), 'A2');
  const learnerA2 = resolveLearnerCefrLevel({ stats: statsA2, user: {} });
  assert.equal(learnerA2, 'A2');
  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: '',
      hasOtherSearchCriteria: false,
      learnerLevel: learnerA2,
      levelReady: true,
      autoAppliedLevel: null,
      manuallyOverridden: false,
    }),
    { shouldUpdate: true, nextLevel: 'A2' },
  );
});

test('3. Learner B1 with no enrolled course still receives default B1 filter', () => {
  const learnerB1 = resolveLearnerCefrLevel({
    pathData: { preferences: { level: 'B1' } },
    pathLoaded: true,
    user: {},
  });
  assert.equal(learnerB1, 'B1');
  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: '',
      hasOtherSearchCriteria: false,
      learnerLevel: learnerB1,
      levelReady: true,
      autoAppliedLevel: null,
      manuallyOverridden: false,
    }),
    { shouldUpdate: true, nextLevel: 'B1' },
  );
});

test('4. Explicitly selected filter or URL criteria is preserved', () => {
  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: 'B2',
      hasOtherSearchCriteria: false,
      learnerLevel: 'A1',
      levelReady: true,
      autoAppliedLevel: null,
      manuallyOverridden: true,
    }),
    { shouldUpdate: false, nextLevel: 'B2' },
  );

  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: '',
      hasOtherSearchCriteria: true,
      learnerLevel: 'A1',
      levelReady: true,
      autoAppliedLevel: null,
      manuallyOverridden: false,
    }),
    { shouldUpdate: false, nextLevel: '' },
  );
});

test('5 & 6. Learner-level change updates auto-applied filter but never overwrites manual selection', () => {
  // Auto-applied A1 -> learner progresses to A2 => update filter to A2
  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: 'A1',
      hasOtherSearchCriteria: false,
      learnerLevel: 'A2',
      levelReady: true,
      autoAppliedLevel: 'A1',
      manuallyOverridden: false,
    }),
    { shouldUpdate: true, nextLevel: 'A2' },
  );

  // User manually selected B2 -> learner progresses to A2 => keep B2
  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: 'B2',
      hasOtherSearchCriteria: false,
      learnerLevel: 'A2',
      levelReady: true,
      autoAppliedLevel: 'A1',
      manuallyOverridden: true,
    }),
    { shouldUpdate: false, nextLevel: 'B2' },
  );
});

test('7. Loading, requiresLevel, or missing Learning Path never falls back to course level', () => {
  // While loading (levelReady=false): do not apply any filter
  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: '',
      hasOtherSearchCriteria: false,
      learnerLevel: 'A1',
      levelReady: false,
      autoAppliedLevel: null,
      manuallyOverridden: false,
    }),
    { shouldUpdate: false, nextLevel: '' },
  );

  // requiresLevel=true => null level, no auto filter applied
  const requiresLevelResolved = resolveLearnerCefrLevel({
    pathData: { requiresLevel: true, preferences: { level: null }, progression: { currentLevel: 'B2' } },
    pathLoaded: true,
    user: { targetLevel: 'B2' },
  });
  assert.equal(requiresLevelResolved, null);
  assert.deepEqual(
    nextAutoVocabularyLevel({
      queryLevel: '',
      hasOtherSearchCriteria: false,
      learnerLevel: requiresLevelResolved,
      levelReady: true,
      autoAppliedLevel: null,
      manuallyOverridden: false,
    }),
    { shouldUpdate: false, nextLevel: '' },
  );
});

test('8, 9 & 10. VocabularyCatalogPage separates learnerLevel from activeCourseLevel, handles account switch, and renders accurate VI/EN labels', async () => {
  const [catalog, layout] = await Promise.all([
    read('../src/features/vocabulary/pages/VocabularyCatalogPage.jsx'),
    read('../src/shared/layouts/MainLayout.jsx'),
  ]);

  // MainLayout provides shared LearnerLevelContext
  assert.match(layout, /LearnerLevelContext\.Provider/);

  // VocabularyCatalogPage uses shared LearnerLevelContext and fallback learningPathService.me()
  assert.match(catalog, /useLearnerLevel\(\)/);
  assert.match(catalog, /extractLearningPathLevel/);
  assert.match(catalog, /USER_LEVEL_CHANGED_EVENT/);

  // Must NEVER derive learnerLevel from activeCourse?.level
  assert.doesNotMatch(catalog, /activeCourse\?\.level\s*\|\|\s*profile/);
  assert.doesNotMatch(catalog, /learnerLevel\s*=\s*progress\?\.cefrLevel/);

  // Must NOT render current-course section or call courseService.myCourses / learningService.relatedContent
  assert.doesNotMatch(catalog, /dictionary-current-course|courseService\.myCourses|learningService\.relatedContent|activeCourse/);

  // Resets refs on account switch / authUserKey change
  assert.match(catalog, /autoAppliedLevelRef\.current\s*=\s*null/);
  assert.match(catalog, /\[isAuthenticated,\s*authUserKey\]/);

  // Card suitability label checks actual learnerLevel only (NOT || item.cefrLevel === query.level)
  assert.doesNotMatch(catalog, /item\.cefrLevel\s*===\s*query\.level/);
  assert.match(catalog, /levelReady\s*&&\s*learnerLevel\s*&&\s*item\.cefrLevel\s*===\s*learnerLevel/);

  // Accurate VI and EN messages distinguishing learner level vs manual filter
  assert.match(catalog, /Đang ưu tiên trình độ \$\{learnerLevel\} của bạn\./);
  assert.match(catalog, /Prioritizing your \$\{learnerLevel\} level\./);
  assert.match(catalog, /Trình độ hiện tại của bạn là \$\{learnerLevel\}\. Bạn đang lọc từ vựng trình độ \$\{query\.level\}\./);
  assert.match(catalog, /Your current level is \$\{learnerLevel\}\. You are filtering \$\{query\.level\} vocabulary\./);
  assert.match(catalog, /Phù hợp trình độ \$\{item\.cefrLevel\} của bạn\./);
  assert.match(catalog, /Matches your \$\{item\.cefrLevel\} level\./);
  assert.equal(USER_LEVEL_CHANGED_EVENT, 'hola:learning-level-changed');
});
