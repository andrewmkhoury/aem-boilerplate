import test from 'node:test';
import assert from 'node:assert/strict';
import { createPagefindProvider } from '../blocks/faceted-listings/providers/pagefind.js';

test('createPagefindProvider passes baseUrl (never bundlePath) and paginates synonym queries', async () => {
  globalThis.window = { location: { href: 'https://example.com/search' } };
  const receivedOptions = [];
  const docsHits = [
    { data: async () => ({ url: '/a', meta: { title: 'Doc A' }, excerpt: 'A' }) },
    { data: async () => ({ url: '/b', meta: { title: 'Doc B' }, excerpt: 'B' }) },
    { data: async () => ({ url: '/c', meta: { title: 'Doc C' }, excerpt: 'C' }) },
  ];
  const fakePagefind = {
    async options(opts) { receivedOptions.push(opts); },
    async init() {},
    async filters() { return {}; },
    async search(query) {
      if (query === 'documentation') return { results: docsHits, unfilteredResultCount: 3 };
      return { results: [], unfilteredResultCount: 0 };
    },
  };

  const provider = await createPagefindProvider(
    { bundle: '/pagefind/pagefind.js', pageSize: 2 },
    async () => fakePagefind,
  );

  assert.equal(receivedOptions.length, 1);
  assert.equal(receivedOptions[0].baseUrl, 'https://example.com/pagefind/');
  assert.equal('bundlePath' in receivedOptions[0], false);

  const page1 = await provider.search('docs', {}, { offset: 0, limit: 2 });
  assert.equal(page1.hits.length, 2);
  assert.equal(page1.correctedQuery, 'documentation');
  assert.equal(page1.hasMore, true);

  const page2 = await provider.search('docs', {}, { offset: 2, limit: 2 });
  assert.equal(page2.hits.length, 1);
  assert.equal(page2.hits[0].title, 'Doc C');
  assert.equal(page2.hasMore, false);
});
