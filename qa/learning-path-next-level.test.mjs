import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const read = path => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('Learning Path API & hook support next-level recommendation, course focus, and selective advancement', async () => {
  const [service, hook] = await Promise.all([
    read('../src/features/learning/learning-path/api/learningPathService.js'),
    read('../src/features/learning/learning-path/hooks/useLearningPath.js'),
  ]);

  assert.match(service, /\/api\/learning-path\/next-recommendation/);
  assert.match(service, /\/api\/learning-path\/next/);
  assert.match(service, /async advance\(revision, courseIds\)/);
  assert.match(hook, /selectCourse:/);
  assert.match(hook, /advance:/);
});

test('NextLevelProgressionCard renders CEFR progression, active path quiz checklist, and next-level path selector', async () => {
  const [card, page, assessment] = await Promise.all([
    read('../src/features/learning/learning-path/components/NextLevelProgressionCard.jsx'),
    read('../src/features/learning/learning-path/pages/LearningPathPage.jsx'),
    read('../src/features/learning/learning-path/components/PathFinalAssessment.jsx'),
  ]);

  for (const state of [
    'IN_PROGRESS',
    'READY_FOR_ASSESSMENT',
    'READY_TO_ADVANCE',
    'NEXT_LEVEL_UNAVAILABLE',
    'MAX_LEVEL_COMPLETED',
  ]) {
    assert.match(card, new RegExp(state));
  }

  assert.match(card, /learning-path-cefr-stepper/);
  assert.match(card, /finalQuizPassed/);
  assert.match(card, /type="checkbox"/);
  assert.match(card, /onAdvance\(progression\.revision, selectedNextCourses\)/);
  assert.match(page, /NextLevelProgressionCard/);
  assert.match(page, /advanceToNextPath/);
  assert.match(page, /path\.advance\(revision, targetCourses\.map\(courseIdOf\)\)/);
  assert.match(page, /learning-path-roadmap-tabs/);
  assert.match(assessment, /canAdvanceWithoutAssessment/);
});

test('the level-up assessment uses the shared quiz controls and shows results on the Learning Path', async () => {
  const [card, assessment, attempt, result] = await Promise.all([
    read('../src/features/learning/learning-path/components/NextLevelProgressionCard.jsx'),
    read('../src/features/learning/learning-path/components/PathFinalAssessment.jsx'),
    read('../src/features/learning/learning-path/components/PathAssessmentAttempt.jsx'),
    read('../src/features/learning/learning-path/components/PathAssessmentResult.jsx'),
  ]);
  assert.doesNotMatch(card + assessment + result, /\/onboarding\/|restartOnboarding/);
  assert.match(attempt, /<QuizProgressPanel/);
  assert.match(attempt, /<QuestionInput/);
  assert.match(assessment, /setShowResult\(\['COMPLETED', 'NEEDS_REVIEW'\]/);
  assert.match(result, /'Để sau'/);
  assert.match(result, /onClick=\{onShowNextPath\}/);
  assert.doesNotMatch(result, /learningPathService\.advance/);
});
