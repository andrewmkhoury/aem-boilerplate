function normalizeHit({ document }) {
  const url = document.path || document.url || '#';
  return {
    ...document,
    id: document.id || url,
    title: document.header || document.title || '',
    url,
    brand: document.brand || '',
  };
}

function list(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

export async function createClientProvider({
  source = '/query-index.json',
  facets = '',
  suggestions = 'title',
  paths = '',
  'exclude-paths': excludePaths = '',
  pageSize = 20,
}) {
  const facetFields = list(facets);
  const suggestionFields = list(suggestions);
  const includeRules = list(paths);
  const excludeRules = list(excludePaths);
  const resultPageSize = Math.max(1, Math.min(100, Number(pageSize) || 20));
  let requestId = 0;
  const pending = new Map();
  const worker = new Worker(new URL('./client/search-worker.js', import.meta.url), { type: 'module' });

  worker.addEventListener('message', ({ data }) => {
    const request = pending.get(data.requestId);
    if (!request) return;
    if (data.type === 'error') {
      pending.delete(data.requestId);
      request.reject(new Error(data.message));
      return;
    }
    if (data.type === 'results' && data.complete) {
      pending.delete(data.requestId);
      const hits = data.results.map(normalizeHit);
      request.resolve({
        total: data.total ?? hits.length,
        hits: hits.slice(0, resultPageSize),
        facets: data.facets || {},
      });
    }
  });
  worker.addEventListener('error', (event) => {
    const error = new Error(event.message || 'Search worker failed');
    pending.forEach(({ reject }) => reject(error));
    pending.clear();
  });
  worker.postMessage({
    type: 'init',
    source,
    locale: document.documentElement.lang || 'en',
    facets: facetFields,
    suggestions: suggestionFields,
    paths: includeRules,
    excludePaths: excludeRules,
    pageSize: resultPageSize,
  });

  return {
    suggest(query) {
      requestId += 1;
      return new Promise((resolve, reject) => {
        pending.set(requestId, {
          resolve: ({ hits }) => resolve([...new Map(
            hits.flatMap((hit) => suggestionFields
              .map((field) => [hit[field], { suggestion: hit[field], hit }]))
              .filter(([suggestion]) => suggestion),
          ).values()].slice(0, 8)),
          reject,
        });
        worker.postMessage({
          type: 'search', query, requestId, facets: facetFields, filters: {},
        });
      });
    },
    search(query, filters = {}) {
      requestId += 1;
      return new Promise((resolve, reject) => {
        pending.set(requestId, { resolve, reject });
        worker.postMessage({
          type: 'search', query, requestId, facets: facetFields, filters,
        });
      });
    },
    destroy() {
      worker.terminate();
      pending.clear();
    },
  };
}

export default createClientProvider;
