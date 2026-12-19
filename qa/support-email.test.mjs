import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUPPORT_EMAIL,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
  buildSupportMailto,
  resolveSupportEmail,
} from '@/config/support';

test('support email defaults to official huyldhe182012@fpt.edu.vn and builds safe mailto link', () => {
  assert.equal(DEFAULT_SUPPORT_EMAIL, 'huyldhe182012@fpt.edu.vn');
  assert.equal(SUPPORT_EMAIL, 'huyldhe182012@fpt.edu.vn');
  assert.equal(SUPPORT_MAILTO, 'mailto:huyldhe182012@fpt.edu.vn');
  assert.equal(resolveSupportEmail({}), 'huyldhe182012@fpt.edu.vn');
  assert.equal(resolveSupportEmail({ VITE_SUPPORT_EMAIL: '   ' }), 'huyldhe182012@fpt.edu.vn');
  assert.equal(resolveSupportEmail({ VITE_SUPPORT_EMAIL: ' care@holavietnamese.online ' }), 'care@holavietnamese.online');
  assert.equal(buildSupportMailto('care@holavietnamese.online'), 'mailto:care@holavietnamese.online');
});
