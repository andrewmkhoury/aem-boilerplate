export function toPagefindRecord(row, facetFields = [], searchable = ['title', 'description']) {
  if (/\bnoindex\b/i.test(String(row.robots || ''))) return null;
  const url = row.path || row.url;
  if (!url) return null;
  const meta = Object.fromEntries(Object.entries({
    title: row.header || row.title || url,
    description: row.description || '',
    brand: row.brand || '',
    country: row.country || '',
    sku: row.sku || '',
    image: row.image || '',
    path: row.path || url,
  }).filter(([, value]) => value !== undefined && value !== ''));
  return {
    url,
    language: row.language || row.lang || 'en',
    content: searchable.map((field) => row[field] || row[field === 'title' ? 'header' : field] || '').filter(Boolean).join(' '),
    meta,
    filters: Object.fromEntries(facetFields.map((field) => [field, row[field] ? [String(row[field])] : []]).filter(([, values]) => values.length)),
  };
}
