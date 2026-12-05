import assert from 'node:assert/strict';
import test from 'node:test';

import { youtubeEmbedSource } from '../src/shared/components/common/mediaSource.js';

test('normalizes supported YouTube links to privacy-enhanced embeds', () => {
  assert.equal(
    youtubeEmbedSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
  );
  assert.equal(
    youtubeEmbedSource('https://youtu.be/dQw4w9WgXcQ?t=1m5s'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=65&rel=0',
  );
  assert.equal(
    youtubeEmbedSource('https://youtube.com/shorts/dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
  );
});

test('rejects unsupported hosts and invalid video identifiers', () => {
  assert.equal(youtubeEmbedSource('https://example.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(youtubeEmbedSource('https://youtube.com/watch?v=invalid'), null);
});
