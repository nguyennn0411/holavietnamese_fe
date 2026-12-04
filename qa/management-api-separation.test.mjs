
import assert from 'node:assert/strict';
import test from 'node:test';

const moduleUrl = new URL('../src/shared/api/managementApiPath.js', import.meta.url);

const localStorageStub = initial => {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
};

test('CONTENT_CREATOR and ADMIN use different management API namespaces', async () => {
  globalThis.localStorage = localStorageStub({ role: 'CONTENT_CREATOR' });

  try {
    const paths = await import(`${moduleUrl.href}?separation=${Date.now()}`);

    assert.equal(paths.managementApiPath('/courses'), '/api/content/courses');
    assert.equal(paths.managementResourcePath('/lessons/1'), '/content/lessons/1');

    globalThis.localStorage.setItem('role', 'ADMIN');

    assert.equal(paths.managementApiPath('/courses'), '/api/admin/courses');
    assert.equal(paths.managementResourcePath('/lessons/1'), '/admin/lessons/1');
  } finally {
    delete globalThis.localStorage;
  }
});
