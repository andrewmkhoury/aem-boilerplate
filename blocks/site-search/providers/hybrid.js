let clientFactory;
let pagefindFactory;

function canonicalUrl(value, base = 'https://search.invalid/') {
  const raw = String(value || '');
  try {
    const url = new URL(raw, base);
    url.hash = '';
    url.search = '';
    url.pathname = url.pathname.replace(/\/$/, '') || '/';
    return url.href;
  } catch {
    return raw;
  }
}

export function dedupeHits(hits, size) {
  const merged = new Map();
  hits.filter(Boolean).forEach((hit) => {
    const key = canonicalUrl(hit.url || hit.id);
    if (!merged.has(key)) merged.set(key, hit);
  });
  return [...merged.values()].slice(0, size);
}

export async function createHybridProvider(config = {}) {
  clientFactory ||= (await import('./client.js')).createClientProvider;
  let clientPromise;
  const client = () => {
    clientPromise ||= clientFactory(config);
    return clientPromise;
  };
  const listeners = new Set();
  let searchId = 0;
  const pageSize = Math.max(1, Math.min(100, Number(config.pageSize) || 20));
  const clientEnabled = config['client-enabled'] !== 'false';
  let pagefindPromise;
  function pagefind() {
    pagefindPromise ||= (async () => {
      pagefindFactory ||= (await import('./pagefind.js')).createPagefindProvider;
      return pagefindFactory(config);
    })();
    return pagefindPromise;
  }

  return {
    async preload(query = '') {
      try { await (await pagefind()).preload?.(query); } catch { /* Preload is optional. */ }
    },
    async search(query, filters = {}, options = {}) {
      if (options.offset > 0) {
        return pagefind()
          .then((provider) => provider.search(query, filters, options))
          .catch(() => ({
            total: 0, hits: [], hasMore: false, facets: {},
          }));
      }
      searchId += 1;
      const id = searchId;
      const searches = [
        clientEnabled
          ? client().then((provider) => provider.search(query, filters, options)).catch(() => null)
          : Promise.resolve(null),
        pagefind().then((provider) => provider.search(query, filters, options)).catch(() => null),
      ];
      Promise.all(searches).then(([primary, secondary]) => {
        if (!primary && !secondary) return;
        if (id !== searchId) return;
        const catalog = primary || { total: 0, hits: [], facets: {} };
        const site = secondary || { total: 0, hits: [], facets: {} };
        const primaryUrls = new Set(catalog.hits.map((hit) => canonicalUrl(hit.url || hit.id)));
        const visibleDuplicateCount = site.hits
          .filter((hit) => primaryUrls.has(canonicalUrl(hit.url || hit.id))).length;
        const hits = dedupeHits([...catalog.hits, ...site.hits], pageSize);
        const total = catalog.total + Math.max(0, site.total - visibleDuplicateCount);
        listeners.forEach((listener) => listener({
          total,
          hits,
          hasMore: Boolean(site.hasMore || catalog.hasMore || hits.length < total),
          facets: { ...site.facets, ...catalog.facets },
        }));
      });
      const first = await Promise.race(
        searches.map((promise) => promise.then((value) => value || new Promise(() => {}))),
      );
      return first || { total: 0, hits: [], facets: {} };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async suggest(query) {
      const searches = [
        clientEnabled
          ? client().then((provider) => provider.suggest(query)).catch(() => [])
          : Promise.resolve([]),
        pagefind().then((provider) => provider.suggest(query)).catch(() => []),
      ];
      const results = await Promise.race([
        Promise.any(searches.map(async (promise) => {
          const values = await promise;
          if (values.length) return values;
          throw new Error('No suggestions');
        })),
        new Promise((resolve) => {
          setTimeout(() => resolve([]), 1200);
        }),
      ]).catch(() => []);
      const deduped = new Map(
        results.map((item) => [item.suggestion.toLocaleLowerCase(), item]),
      );
      return [...deduped.values()].slice(0, 8);
    },
    destroy() {
      listeners.clear();
      clientPromise?.then((provider) => provider.destroy?.());
      pagefindPromise?.then((provider) => provider.destroy?.());
    },
  };
}
