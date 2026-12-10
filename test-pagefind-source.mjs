import assert from 'node:assert/strict';
import { resolvePublishedUrl, pageUrlsFromSitemap, prepareHtmlForPagefind } from './scripts/pagefind-source.mjs';

assert.equal(resolvePublishedUrl('https://michener.ca/').indexUrl, 'https://michener.ca/query-index.json');
assert.deepEqual(pageUrlsFromSitemap('<urlset><url><loc>https://michener.ca/programs</loc></url><url><loc>https://other.test/no</loc></url></urlset>', 'https://michener.ca'), ['https://michener.ca/programs']);
const prepared = prepareHtmlForPagefind('<html><head><title>Nursing | Michener</title></head><body><div class="cookie--compliance-container">We Use Cookies</div><main id="main"><p>Program details</p></main></body></html>');
assert.match(prepared, /<main data-pagefind-body id="main">/);
assert.match(prepared, /<div data-pagefind-ignore class="cookie--compliance-container">/);
console.log('pagefind source ok');
