import test from 'node:test';
import assert from 'node:assert/strict';
import axiosClient from '../src/shared/api/axiosClient.js';
import { aiRoleplayService } from '../src/features/ai/api/aiRoleplayService.js';
import { getCurrentUserStorageKey } from '../src/features/ai/api/aiTutorService.js';
import { isDifferentAccount, tokenUserId } from '../src/shared/utils/authToken.js';

const SCENARIO = 'goi-mon-pho-ha-noi';
const token = (userId, jti = '1') => `h.${Buffer.from(JSON.stringify({ userId, jti, fullName: 'Nguyễn Văn Á' })).toString('base64url')}.s`;

function setup(serve) {
  const store = new Map();
  globalThis.localStorage = {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
  };
  const redirects = [];
  globalThis.window = { location: { pathname: `/ai-roleplay/${SCENARIO}`, search: '', assign: url => redirects.push(url) }, dispatchEvent() {} };
  const calls = [];
  axiosClient.defaults.adapter = async (config) => {
    calls.push(config.url);
    const { status, data } = serve(config);
    const response = { status, data, config, headers: {} };
    if (status >= 400) throw Object.assign(new Error(`HTTP ${status}`), { config, response });
    return response;
  };
  return { redirects, calls };
}

test('token refresh of the same account is not an account switch', () => {
  assert.equal(tokenUserId(token(7)), '7');
  assert.equal(isDifferentAccount(token(7, 'a'), token(7, 'b')), false);
  assert.equal(isDifferentAccount(token(7), token(8)), true);
  assert.equal(isDifferentAccount(null, token(8)), false);
  assert.equal(isDifferentAccount('not-a-jwt', token(8)), false);
});

test('AI data follows the account of the token even when the stored user is stale', () => {
  setup(() => ({ status: 200, data: {} }));
  localStorage.setItem('user', JSON.stringify({ userId: 7 }));
  localStorage.setItem('token', token(8));
  assert.equal(getCurrentUserStorageKey(), '8');
});

test('a rejected roleplay session is reopened once and never redirects to /forbidden', async () => {
  const { redirects, calls } = setup((config) => {
    if (config.url.includes('/start/')) return { status: 200, data: { result: { id: 'new-session' } } };
    if (config.url.includes('old-session')) return { status: 403, data: { code: 1002, message: 'Bạn không có quyền truy cập' } };
    return { status: 200, data: { result: { id: 'ai-1', text: 'Mời cháu ngồi!' } } };
  });
  localStorage.setItem('token', token(8));
  const session = aiRoleplayService.getRoleplaySession(SCENARIO);
  aiRoleplayService.saveRoleplaySession(SCENARIO, { ...session, backendSessionId: 'old-session' });

  const result = await aiRoleplayService.sendRoleplayMessage(SCENARIO, 'Cháu chào cô ạ');
  assert.equal(result.aiMsg.text, 'Mời cháu ngồi!');
  assert.equal(result.session.backendSessionId, 'new-session');
  assert.equal(calls.length, 3);
  assert.deepEqual(redirects, []);
});

test('other forbidden APIs still open the forbidden page', async () => {
  const { redirects } = setup(() => ({ status: 403, data: { code: 1002 } }));
  localStorage.setItem('token', token(8));
  await assert.rejects(axiosClient.get('/api/admin/users'));
  assert.deepEqual(redirects, ['/forbidden']);
});
