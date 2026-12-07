import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

const read = (relPath) => fs.readFile(new URL(`../${relPath}`, import.meta.url), 'utf8');

test('computeGoogleButtonWidth clamps dynamic width from parent container width with iframe gutter margin', async () => {
  const source = await read('src/features/auth/pages/auth/LoginPage.jsx');
  const match = source.match(/const MIN_GOOGLE_BTN_WIDTH[\s\S]*?const computeGoogleButtonWidth = [\s\S]*?\};/);
  assert.ok(match, 'Expected computeGoogleButtonWidth helper in LoginPage.jsx');

  const script = `${match[0].replace('export ', '')}\nmodule.exports = { computeGoogleButtonWidth };`;
  const context = { module: { exports: {} }, Math, Number };
  vm.runInNewContext(script, context);
  const { computeGoogleButtonWidth } = context.module.exports;

  // Desktop container (420px) reserves 20px gutter -> capped at 400px.
  assert.equal(computeGoogleButtonWidth(420), 400);
  assert.equal(computeGoogleButtonWidth(460), 400);
  // Narrower / scrollbar-reduced desktop container scales proportionally instead of hardcoding 380px.
  assert.equal(computeGoogleButtonWidth(390), 370);
  // Tablet / mobile containers reserve 20px gutter so pill border never clips on the right.
  assert.equal(computeGoogleButtonWidth(350), 330);
  assert.equal(computeGoogleButtonWidth(320), 300);
  assert.equal(computeGoogleButtonWidth(280), 260);
  // Respects Google GSI minimum button width and invalid/hidden measurements.
  assert.equal(computeGoogleButtonWidth(180), 200);
  assert.equal(computeGoogleButtonWidth(0), 0);
  assert.equal(computeGoogleButtonWidth(NaN), 0);
});

test('LoginPage measures parent section instead of 1px button container, uses ResizeObserver, and initializes GSI once', async () => {
  const source = await read('src/features/auth/pages/auth/LoginPage.jsx');

  // Measures googleSectionRef (100% width parent), not googleBtnRef (1px while not ready)
  assert.match(source, /<div ref=\{googleSectionRef\} className="auth-google-section">/);
  assert.match(source, /const sectionHost = googleSectionRef\.current;/);
  assert.match(source, /sectionHost\.getBoundingClientRect\(\)\.width/);
  assert.doesNotMatch(source, /width:\s*380/);

  // Keeps official Google button & pill styling, dynamic width, and ResizeObserver updates
  assert.match(source, /window\.google\.accounts\.id\.renderButton\(buttonHost,\s*\{[\s\S]*?shape:\s*'pill'[\s\S]*?width:\s*targetWidth/);
  assert.match(source, /new ResizeObserver\(/);
  assert.match(source, /observer\.observe\(sectionEl\)/);

  // Guarded single GSI initialization and preserved callback/auth flow
  assert.match(source, /if \(!gsiInitializedRef\.current\)\s*\{\s*gsiInitializedRef\.current = true;/);
  assert.match(source, /window\.google\.accounts\.id\.initialize\(/);
  assert.match(source, /loginWithGoogle\(response\.credential\)/);
});

test('auth.css prevents clipping on Google button container, wrapper div, and GSI iframe across viewports', async () => {
  const css = await read('src/styles/auth.css');

  const sectionBlock = css.match(/\.auth-google-section\s*\{[^}]*\}/)?.[0] || '';
  const containerBlock = css.match(/\.auth-google-btn-container\s*\{[^}]*\}/)?.[0] || '';
  const notReadyBlock = css.match(/\.auth-google-btn-container:not\(\.is-ready\)\s*\{[^}]*\}/)?.[0] || '';
  const childDivBlock = css.match(/\.auth-google-btn-container\s*>\s*div\s*\{[^}]*\}/)?.[0] || '';
  const iframeBlock = css.match(/\.auth-google-btn-container\s+iframe\s*\{[^}]*\}/)?.[0] || '';

  assert.match(sectionBlock, /align-items:\s*center/);
  assert.match(sectionBlock, /width:\s*100%/);
  assert.match(sectionBlock, /overflow:\s*visible/);

  assert.match(containerBlock, /justify-content:\s*center/);
  assert.match(containerBlock, /overflow:\s*visible/);

  assert.match(notReadyBlock, /width:\s*1px/);
  assert.match(notReadyBlock, /overflow:\s*hidden/);

  assert.match(childDivBlock, /justify-content:\s*center/);
  assert.match(childDivBlock, /flex-shrink:\s*0/);
  assert.match(childDivBlock, /max-width:\s*none/);
  assert.match(childDivBlock, /overflow:\s*visible/);

  assert.match(iframeBlock, /flex-shrink:\s*0\s*!important/);
  assert.match(iframeBlock, /max-width:\s*none\s*!important/);
});
