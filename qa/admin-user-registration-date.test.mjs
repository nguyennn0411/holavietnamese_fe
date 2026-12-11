import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { formatRegistrationDate, parseBackendDateTime } from '../src/shared/utils/dateFormat.js';

test('parseBackendDateTime preserves LocalDateTime wall-clock time without timezone shifting', () => {
  const dt = parseBackendDateTime('2026-12-11T14:30:45.123456');
  assert.ok(dt instanceof Date);
  assert.equal(dt.getFullYear(), 2026);
  assert.equal(dt.getMonth(), 11); // December (0-indexed)
  assert.equal(dt.getDate(), 11);
  assert.equal(dt.getHours(), 14);
  assert.equal(dt.getMinutes(), 30);
  assert.equal(dt.getSeconds(), 45);
});

test('formatRegistrationDate formats VI and EN cleanly with tooltip seconds', () => {
  const vi = formatRegistrationDate('2026-12-11T14:30:09', 'vi');
  assert.equal(vi.isValid, true);
  assert.equal(vi.date, '11/12/2026');
  assert.equal(vi.time, '14:30');
  assert.equal(vi.full, '11/12/2026 14:30:09');

  const en = formatRegistrationDate('2026-12-11T14:30:09', 'en');
  assert.equal(en.isValid, true);
  assert.equal(en.date, 'Dec 11, 2026');
  assert.equal(en.time, '14:30');
  assert.equal(en.full, 'Dec 11, 2026, 14:30:09');
});

test('formatRegistrationDate returns em-dash for null, undefined, empty, or invalid inputs', () => {
  for (const invalid of [null, undefined, '', '   ', 'not-a-date', '2026-02-31T10:00:00']) {
    const res = formatRegistrationDate(invalid, 'vi');
    assert.equal(res.isValid, false);
    assert.equal(res.date, '—');
    assert.equal(res.time, '');
    assert.equal(res.full, '');
  }
});

test('AdminUsersPage displays Registration date column in exact position 5 before Actions', async () => {
  const src = await fs.readFile(
    new URL('../src/features/admin/pages/AdminUsersPage.jsx', import.meta.url),
    'utf8',
  );
  const idxStatus = src.indexOf('<th><BilingualText>{"Trạng thái"}</BilingualText></th>');
  const idxReg = src.indexOf('vi="Ngày đăng ký" en="Registration date"');
  const idxActions = src.indexOf('<th style={{ textAlign: \'right\' }}><BilingualText>{"Thao tác"}</BilingualText></th>');
  assert.ok(idxStatus > 0 && idxReg > idxStatus && idxActions > idxReg);
  assert.ok(src.includes('formatRegistrationDate(user.createdAt, language)'));
});

test('AdminUserDetailPage displays Registration date using shared formatter', async () => {
  const src = await fs.readFile(
    new URL('../src/features/admin/pages/AdminUserDetailPage.jsx', import.meta.url),
    'utf8',
  );
  assert.ok(src.includes('vi="Ngày đăng ký" en="Registration date"'));
  assert.ok(src.includes('formatRegistrationDate(user.createdAt, language)'));
});
