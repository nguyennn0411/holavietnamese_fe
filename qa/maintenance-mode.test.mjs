import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('maintenance guard keeps staff authentication and recovery routes reachable', async () => {
  const [guard, login] = await Promise.all([
    read('src/features/maintenance/components/MaintenanceGuard.jsx'),
    read('src/features/auth/pages/auth/LoginPage.jsx'),
  ]);
  assert.match(guard, /ROUTES\.LOGIN/);
  assert.match(guard, /ROUTES\.FORGOT_PASSWORD/);
  assert.match(guard, /ADMIN.*CONTENT_CREATOR/s);
  assert.match(login, /if \(!maintenanceMode\)/);
});

test('maintenance page supports retry, bilingual staff login and responsive mobile layout', async () => {
  const [page, css, context] = await Promise.all([
    read('src/features/maintenance/pages/MaintenancePage.jsx'),
    read('src/features/maintenance/pages/maintenance-page.css'),
    read('src/features/maintenance/context/MaintenanceContext.jsx'),
  ]);
  assert.match(page, /Kiểm tra lại/);
  assert.match(page, /Staff sign in/);
  assert.match(page, /SUPPORT_MAILTO/);
  assert.match(page, /nghe-thinking\.webp/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /@media \(max-width: 380px\)/);
  assert.match(context, /requestRef\.current/);
});
