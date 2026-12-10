import assert from 'node:assert/strict';
import { createPluginRunner } from './blocks/faceted-listings/plugins.js';

const runner = createPluginRunner([
  {
    name: 'static',
    group: 'Recommended',
    limit: 3,
    items: [
      {
        terms: ['diag', 'cyto'],
        suggestion: 'Diagnostic Cytology',
        badge: 'Program',
        html: '<strong>Diagnostic Cytology</strong><small>Full-Time</small>',
      },
      {
        suggestion: 'Medical Laboratory Science',
        subtitle: 'Full-Time Program',
      },
    ],
  },
  {
    name: 'fields',
    group: 'From Michener.ca',
    fields: ['title', 'category'],
    limit: 4,
  },
]);

const hits = [
  { title: 'Diagnostic Cytology | The Michener Institute of Education at UHN', category: 'Programs', url: 'https://michener.ca/program/diagnostic-cytology/' },
  { title: 'Clinical Cytogenetics - Continuing Education & Professional Development', category: 'Programs', url: 'https://michener.ca/program/cytogenetics/' },
];

const results = await runner.suggest('cyto', hits);
assert.equal(results.length, 2);
assert.equal(results[0].suggestion, 'Diagnostic Cytology');
assert.equal(results[0].group, 'Recommended');
assert.equal(results[0].html, '<strong>Diagnostic Cytology</strong><small>Full-Time</small>');
assert.equal(results[1].suggestion, 'Clinical Cytogenetics');
assert.equal(results[1].group, 'From Michener.ca');
assert.equal(results[1].badge, 'Programs');

const labResults = await runner.suggest('lab', []);
assert.equal(labResults.length, 1);
assert.equal(labResults[0].suggestion, 'Medical Laboratory Science');

import { readFileSync } from 'node:fs';
const sheetJson = JSON.parse(readFileSync('./search-suggestions.json', 'utf8'));
globalThis.fetch = async () => ({ ok: true, json: async () => sheetJson });
const sheetRunner = createPluginRunner([{ name: 'sheet', url: '/search-suggestions.json', group: 'Recommended', limit: 3 }]);
const sheetResults = await sheetRunner.suggest('cyto', []);
assert.equal(sheetResults.length, 1);
assert.equal(sheetResults[0].suggestion, 'Diagnostic Cytology');
assert.equal(sheetResults[0].badge, 'Program');

console.log('search suggestions ok');
