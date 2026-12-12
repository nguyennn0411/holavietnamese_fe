import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('DestinationExploreContent uses comparison cards with 10-group pagination and no table', async () => {
  const explore = await read('src/features/explore/components/DestinationExploreContent.jsx');
  const page = await read('src/features/explore/pages/ExplorePages.jsx');
  assert.match(explore, /RegionalVocabularyComparisonCards/);
  assert.match(explore, /REGIONAL_GROUP_PAGE_SIZE = 10/);
  assert.doesNotMatch(explore, /<table\b/);
  assert.doesNotMatch(explore, /alwaysVisible/);
  assert.match(page, /destinationRegion=\{destination\.region\}/);
});

test('RegionalVocabularyComparisonCard is unified with Catalog/Notebook and removes Other regional expressions', async () => {
  const cards = await read('src/features/explore/regional/components/RegionalVocabularyComparisonCards.jsx');
  const card = await read('src/features/explore/regional/components/RegionalVocabularyComparisonCard.jsx');
  const css = await read('src/features/explore/regional/components/regional.css');
  const designSystem = await read('src/styles/design-system.css');

  assert.match(cards, /groupRegionalVocabularyCards/);
  assert.match(cards, /totalPages > 1/);
  assert.doesNotMatch(cards, /alwaysVisible/);
  assert.doesNotMatch(card, /Xem các cách gọi khác|Other regional expressions|Thu gọn/);
  assert.doesNotMatch(cards, /loadOtherRegions/);

  assert.match(card, /ArrowLeftRight/);
  assert.match(card, /ArrowUpRight/);
  assert.match(card, /SaveVocabularyButton/);
  assert.match(card, /SpeakButton/);
  assert.match(card, /regional-vocabulary-card__audio-row/);
  assert.match(card, /vocab-action-btn/);
  assert.match(card, /Xem chi tiết/);

  assert.match(css, /var\(--font-editorial\)/);
  assert.match(css, /@container regional-vocab-grid/);
  assert.match(css, /repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(designSystem, /:not\(\[class\*="vocab-action-"\]\):hover/);
  assert.match(designSystem, /:not\(\[class\*="vocab-action-"\]\):active/);
});
