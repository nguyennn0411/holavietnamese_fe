import test from 'node:test';
import assert from 'node:assert/strict';

import { studySourceForPath } from '../src/shared/hooks/useStudyTimeTracker.js';

test('study screens are counted with the right source', () => {
  assert.equal(studySourceForPath('/courses/12/lessons/40'), 'lesson');
  assert.equal(studySourceForPath('/courses/12/learn'), 'lesson');
  assert.equal(studySourceForPath('/courses/12/lessons/40/quizzes/3'), 'quiz');
  assert.equal(studySourceForPath('/courses/12/quiz-attempts/9/result'), 'quiz');
  assert.equal(studySourceForPath('/quiz-attempts/9'), 'quiz');
  assert.equal(studySourceForPath('/vocabulary/review'), 'vocabulary');
  assert.equal(studySourceForPath('/alphabet'), 'pronunciation');
  assert.equal(studySourceForPath('/ai-tutor'), 'ai');
  assert.equal(studySourceForPath('/ai/roleplay/5'), 'roleplay');
  assert.equal(studySourceForPath('/culture/7'), 'culture');
  assert.equal(studySourceForPath('/explore/3'), 'explore');
});

test('browsing pages are not study time, unless the AI Coach panel is open', () => {
  for (const path of ['/', '/profile', '/settings', '/courses', '/courses/12', '/learning-path', '/culture', '/ai-scenarios']) {
    assert.equal(studySourceForPath(path), null, path);
  }
  assert.equal(studySourceForPath('/courses/12', true), 'ai');
});
