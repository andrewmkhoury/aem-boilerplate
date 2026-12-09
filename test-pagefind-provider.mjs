import assert from 'node:assert/strict';
import { resolveResultUrl } from './blocks/faceted-listings/providers/pagefind.js';

assert.equal(resolveResultUrl('/announcements-news/example/', 'https://michener.ca'), 'https://michener.ca/announcements-news/example/');
assert.equal(resolveResultUrl('https://other.test/story', 'https://michener.ca'), 'https://other.test/story');
assert.equal(resolveResultUrl('/programs', 'local'), '/programs');
console.log('pagefind provider ok');
