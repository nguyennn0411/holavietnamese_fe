import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUPPORT_EMAIL,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
  buildSupportMailto,
  resolveSupportEmail,
} from '@/config/support';

test('support email defaults to official support@holavietnamese.online and builds safe mailto link', () => {
  assert.equal(DEFAULT_SUPPORT_EMAIL, 'support@holavietnamese.online');
  assert.equal(SUPPORT_EMAIL, 'support@holavietnamese.online');
  assert.equal(SUPPORT_MAILTO, 'mailto:support@holavietnamese.online');
  assert.equal(resolveSupportEmail({}), 'support@holavietnamese.online');
  assert.equal(resolveSupportEmail({ VITE_SUPPORT_EMAIL: '   ' }), 'support@holavietnamese.online');
  assert.equal(resolveSupportEmail({ VITE_SUPPORT_EMAIL: ' care@holavietnamese.online ' }), 'care@holavietnamese.online');
  assert.equal(buildSupportMailto('care@holavietnamese.online'), 'mailto:care@holavietnamese.online');
});
