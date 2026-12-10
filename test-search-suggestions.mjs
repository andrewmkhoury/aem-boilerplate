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
  { title: 'Diagnostic Cytology | Acme Health Institute', category: 'Programs', url: 'https://michener.ca/program/diagnostic-cytology/' },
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

const clusterRunner = createPluginRunner([{ name: 'fields', fields: ['title'], limit: 5 }]);
const clustered = await clusterRunner.suggest('nursing', [
  { title: 'Registered Nurse - Critical Care Nursing | Hospital A', description: 'Apply for Critical Care Nursing.', category: 'Jobs' },
  { title: 'Critical Care Nursing Certificate | Continuing Education', description: 'Advance your Critical Care Nursing skills.', category: 'CE' },
  { title: 'Acute & Critical Care Nursing Program', description: 'Full-time nursing track.', category: 'Programs' },
]);
assert.equal(clustered[0].suggestion, 'Critical Care Nursing');
assert.equal(clustered[0].subtitle, 'Related across 3 results');

const apostropheResults = await clusterRunner.suggest('michener', [
  { title: 'Michener’s Continuing Education Programs', description: 'Explore <mark>Mic</mark>hener&#39;s courses.' },
]);
assert.ok(apostropheResults.every((r) => !/\bs$/i.test(r.suggestion)));
assert.ok(apostropheResults.some((r) => /Michener/i.test(r.suggestion)));

console.log('search suggestions ok');
