import assert from 'node:assert/strict';
import { resolvePublishedUrl, pageUrlsFromSitemap } from './scripts/pagefind-source.mjs';

assert.equal(resolvePublishedUrl('https://michener.ca/').indexUrl, 'https://michener.ca/query-index.json');
assert.deepEqual(pageUrlsFromSitemap('<urlset><url><loc>https://michener.ca/programs</loc></url><url><loc>https://other.test/no</loc></url></urlset>', 'https://michener.ca'), ['https://michener.ca/programs']);
console.log('pagefind source ok');
