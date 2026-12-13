import assert from 'node:assert/strict';
import test from 'node:test';
import { lockedActivityIds, nextOpenActivityIndex } from '../src/features/learning/lesson/utils/activityLocks.js';

const act = (id, extra = {}) => ({ id, activityType: 'TEXT', isRequired: true, ...extra });
const done = (...ids) => ({ activities: ids.map((activityId) => ({ activityId, status: 'COMPLETED' })) });
const locked = (...args) => [...lockedActivityIds(...args)];

test('only the first unfinished required activity is open', () => {
  const list = [act(1), act(2), act(3), act(4)];
  assert.deepEqual(locked(list, null), ['2', '3', '4']);
  assert.deepEqual(locked(list, done(1)), ['3', '4']);
  assert.deepEqual(locked(list, done(1, 2, 3, 4)), []);
});

test('an activity finished out of order earlier stays open, the ones between do not', () => {
  const list = [act(1), act(2), act(3), act(4)];
  assert.deepEqual(locked(list, done(1, 4)), ['3']);
  assert.equal(nextOpenActivityIndex(list, done(1, 4)), 1);
});

test('optional and not yet completable activities do not hold back later ones', () => {
  const list = [act(1, { isRequired: false }), act(2, { activityType: 'PRONUNCIATION' }), act(3), act(4)];
  assert.deepEqual(locked(list, null), ['4']);
});

test('an activity in progress still counts as unfinished', () => {
  const progress = { activities: [{ activityId: 1, status: 'IN_PROGRESS' }] };
  assert.deepEqual(locked([act(1), act(2)], progress), ['2']);
});
