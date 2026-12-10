import assert from 'node:assert/strict';
import { dedupeHits } from './blocks/faceted-listings/providers/hybrid.js';

const hits = [
  { url: 'https://michener.ca/programs/', title: 'Program' },
  { url: 'https://michener.ca/programs', title: 'Duplicate Program' },
  { url: 'https://michener.ca/jobs/', title: 'Jobs' },
];
assert.deepEqual(dedupeHits(hits, 10).map(({ title }) => title), ['Program', 'Jobs']);
assert.deepEqual(dedupeHits(hits, 1).map(({ title }) => title), ['Program']);
console.log('hybrid dedupe ok');
