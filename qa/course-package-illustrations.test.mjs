import test from 'node:test';
import assert from 'node:assert/strict';
import { distinctIllustrations } from '../src/features/learning/lesson/utils/illustrations.js';
import { mediaSource } from '../src/shared/components/common/mediaSource.js';

test('context illustrations keep resolved photos and visible placeholders without duplicates', () => {
  const content = { illustrations: [
    { imageUrl: '/media/package-cache/market.img', placement: 'inline', captionVi: 'Chợ Hà Nội' },
    { imageUrl: '/media/package-cache/market.img', placement: 'inline', captionVi: 'Chợ Hà Nội' },
    { imageUrl: '', placement: 'inline', captionVi: 'Ảnh đang chờ xác minh' },
  ] };
  const images = distinctIllustrations(content, 'inline');
  assert.equal(images.length, 2);
  assert.equal(mediaSource(images[0].imageUrl), '/media/package-cache/market.img');
  assert.equal(images[1].captionVi, 'Ảnh đang chờ xác minh');
});
