#!/usr/bin/env node
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createIndex, close } from 'pagefind';
import { toPagefindRecord } from './pagefind-record.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, value, index, all) => {
  if (!value.startsWith('--')) return pairs;
  pairs.push([value.slice(2), all[index + 1]?.startsWith('--') ? true : all[index + 1]]);
  return pairs;
}, []));

const source = args.source || 'query-index.json';
const site = args.site;
const output = resolve(args.output || '.pagefind');
const language = args.language || 'en';
const limit = args.limit ? Number(args.limit) : Infinity;
const facetFields = String(args.facets || 'brand,country').split(',').map((field) => field.trim()).filter(Boolean);
const searchable = String(args.fields || 'header,title,description,brand,sku,path,product_type,dealer,city,state,country').split(',').map((field) => field.trim()).filter(Boolean);

const loaded = JSON.parse(await readFile(source, 'utf8'));
const rows = Array.isArray(loaded) ? loaded : loaded.data || [];
const selected = rows.slice(0, limit).filter((row) => !/\bnoindex\b/i.test(String(row.robots || '')));
const { errors, index } = await createIndex({ forceLanguage: language, writePlayground: false });
if (errors.length || !index) throw new Error(errors.join('\n') || 'Pagefind index creation failed');

const started = performance.now();
for (const row of selected) {
  const record = toPagefindRecord({ ...row, language: row.language || language }, facetFields, searchable);
  if (!record) continue;
  const result = await index.addCustomRecord(record);
  if (result.errors.length) throw new Error(`${record.url}: ${result.errors.join(', ')}`);
}
if (site) {
  const result = await index.addDirectory({ path: resolve(site), glob: args.glob || '**/*.html' });
  if (result.errors.length) throw new Error(result.errors.join('\n'));
}

const written = await index.writeFiles({ outputPath: output });
if (written.errors.length) throw new Error(written.errors.join('\n'));
const bytes = await directoryBytes(output);
await index.deleteIndex();
await close();
console.log(JSON.stringify({ records: selected.length, output, bytes, elapsedMs: +(performance.now() - started).toFixed(1) }));

async function directoryBytes(path) {
  const { readdir } = await import('node:fs/promises');
  const entries = await readdir(path, { withFileTypes: true });
  let total = 0;
  for (const entry of entries) {
    const child = `${path}/${entry.name}`;
    total += entry.isDirectory() ? await directoryBytes(child) : (await stat(child)).size;
  }
  return total;
}
