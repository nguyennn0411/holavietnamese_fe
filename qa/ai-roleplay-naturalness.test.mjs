import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { aiRoleplayService, evaluateObjectives, SCENARIOS } from '../src/features/ai/api/aiRoleplayService.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: key => store.delete(key),
    clear: () => store.clear(),
  };
}

test('ride-hailing scenario initial session, hints, and offline fallback use natural chu-chau Vietnamese', async () => {
  globalThis.localStorage = createMemoryStorage();

  const session = aiRoleplayService.getRoleplaySession('bat-xe-om-cong-nghe');
  assert.equal(session.messages.length, 1);
  assert.doesNotMatch(session.messages[0].explanation || '', /Cô Mai|phở bò/i);
  assert.doesNotMatch(session.messages[0].translation || '', /pho/i);

  const suggestions = aiRoleplayService.getSuggestions('bat-xe-om-cong-nghe', 1);
  assert.ok(suggestions.length >= 2);
  assert.match(suggestions[0].text, /cháu|chú/i);
  assert.doesNotMatch(suggestions[0].text, /\btôi\b|\bbạn\b/i);

  const { aiMsg } = await aiRoleplayService.sendRoleplayMessage(
    'bat-xe-om-cong-nghe',
    'Cháu mặc áo trắng đứng ở trạm xe buýt trước cổng ạ',
  );
  assert.match(aiMsg.text, /chú/i);
  assert.match(aiMsg.text, /cháu/i);
  assert.doesNotMatch(aiMsg.text, /^Dạ\b/i);
  assert.doesNotMatch(aiMsg.text, /\btôi mừng lắm\b|\bHay quá bạn ơi\b/i);
});

test('family visit elder host greeting does not open with deferential Da chao chau', () => {
  const familyScenario = SCENARIOS.find(s => s.id === 'ra-mat-gia-dinh-ban');
  assert.ok(familyScenario);
  assert.doesNotMatch(familyScenario.aiRole.initialGreeting, /^Dạ\s+chào\s+cháu/i);
});

test('objectives only complete when matching keywords are mentioned and never jump to 4/4 after 2 turns', async () => {
  globalThis.localStorage = createMemoryStorage();
  const scenario = aiRoleplayService.getScenario('bat-xe-om-cong-nghe');

  // Simulate exact UI flow: RoleplaySessionPage optimistic save + sendRoleplayMessage
  const turn1Text = 'Cháu mặc áo màu trắng, đứng cạnh trạm xe bus đó ạ';
  let current = aiRoleplayService.getRoleplaySession('bat-xe-om-cong-nghe');
  aiRoleplayService.saveRoleplaySession('bat-xe-om-cong-nghe', {
    ...current,
    completedTasks: evaluateObjectives(scenario, current.completedTasks, turn1Text),
  });
  const res1 = await aiRoleplayService.sendRoleplayMessage('bat-xe-om-cong-nghe', turn1Text);
  assert.deepEqual(res1.session.completedTasks, ['task-1']);

  const turn2Text = 'Đường xá ở Việt Nam hay bị tắc như này hả chú?';
  current = aiRoleplayService.getRoleplaySession('bat-xe-om-cong-nghe');
  aiRoleplayService.saveRoleplaySession('bat-xe-om-cong-nghe', {
    ...current,
    completedTasks: evaluateObjectives(scenario, current.completedTasks, turn2Text),
  });
  const res2 = await aiRoleplayService.sendRoleplayMessage('bat-xe-om-cong-nghe', turn2Text);
  assert.deepEqual(res2.session.completedTasks, ['task-1', 'task-3']);

  // Unrelated chitchat (>= 4 words) must NOT auto-complete pending objectives
  const turn3Text = 'Chú chạy xe ở đây lâu năm chưa ạ?';
  const res3 = await aiRoleplayService.sendRoleplayMessage('bat-xe-om-cong-nghe', turn3Text);
  assert.deepEqual(res3.session.completedTasks, ['task-1', 'task-3']);

  // Mentioning license plate / helmet completes task-2
  const res4 = await aiRoleplayService.sendRoleplayMessage(
    'bat-xe-om-cong-nghe',
    'Biển số xe khớp trên app rồi, chú đưa mũ bảo hiểm cho cháu nhé',
  );
  assert.deepEqual(res4.session.completedTasks, ['task-1', 'task-2', 'task-3']);

  // Mentioning QR / payment completes task-4 and shows numeric/masked account xxxxxxxxx1234 (never license plate)
  const res5 = await aiRoleplayService.sendRoleplayMessage(
    'bat-xe-om-cong-nghe',
    'Tới nơi rồi, chú cho cháu quét mã QR thanh toán nhé',
  );
  assert.deepEqual(res5.session.completedTasks, ['task-1', 'task-2', 'task-3', 'task-4']);
  assert.match(res5.aiMsg.text, /xxxxxxxxx1234/);
  assert.doesNotMatch(res5.aiMsg.text, /29-B1/);
  assert.match(res2.aiMsg.text, /^Ừ,/);

  // Stale localStorage sessions with premature 4/4 completion are repaired from actual user messages
  aiRoleplayService.saveRoleplaySession('bat-xe-om-cong-nghe', {
    scenarioId: 'bat-xe-om-cong-nghe',
    messages: [
      { id: 'm0', sender: 'ai', text: scenario.aiRole.initialGreeting },
      { id: 'm1', sender: 'user', text: turn1Text },
      { id: 'm2', sender: 'user', text: turn2Text },
    ],
    completedTasks: ['task-1', 'task-2', 'task-3', 'task-4'],
    completionReported: true,
  });
  const repaired = aiRoleplayService.getRoleplaySession('bat-xe-om-cong-nghe');
  assert.deepEqual(repaired.completedTasks, ['task-1', 'task-3']);
  assert.equal(repaired.completionReported, false);
});

test('RoleplayResultPage shows visible sonner popup toast, prevents duplicate saves, and sends note field', async () => {
  const source = await fs.readFile(
    new URL('../src/features/ai/pages/roleplay/RoleplayResultPage.jsx', import.meta.url),
    'utf8',
  );
  const heritageCss = await fs.readFile(
    new URL('../src/styles/heritage.css', import.meta.url),
    'utf8',
  );

  assert.match(source, /import\s*\{\s*toast\s*\}\s*from\s*['"]sonner['"]/);
  assert.match(source, /toast\.success\(/);
  assert.match(source, /toast\.info\(/);
  assert.match(source, /note:\s*`Biểu thức Roleplay:/);
  assert.doesNotMatch(source, /notes:\s*`Biểu thức Roleplay:/);
  assert.match(source, /Đã lưu/);
  assert.doesNotMatch(heritageCss, /\.ui-notice,\.auth-message,\.p4-toast/);
});


test('offline objective matching does not treat a shared word as the same action', () => {
  const scenario = {
    id: 'admin-created-family-visit',
    objectives: [
      { id: 'task-1', label: 'Chào hỏi bằng kính ngữ "Dạ con chào hai bác ạ"' },
      { id: 'task-4', label: 'Cảm ơn lòng hiếu khách trước khi xin phép ra về' },
    ],
  };
  assert.deepEqual(evaluateObjectives(scenario, [], 'Dạ con xin phép vào ạ'), []);
  assert.deepEqual(
    evaluateObjectives(scenario, [], 'Con cảm ơn lòng hiếu khách của hai bác, giờ con xin phép ra về ạ'),
    ['task-4'],
  );
});
