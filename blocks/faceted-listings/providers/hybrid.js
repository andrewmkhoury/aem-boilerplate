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
  let pagefindPromise;
  function pagefind() {
    pagefindPromise ||= (async () => {
      pagefindFactory ||= (await import('./pagefind.js')).createPagefindProvider;
      return pagefindFactory(config);
    })();
    return pagefindPromise;
  }

  return {
    async search(query, filters = {}) {
      const id = ++searchId;
      let primary = { total: 0, hits: [], facets: {} };
      try { primary = await (await client()).search(query, filters); } catch { /* Whole-site search can work without a query index. */ }
      void (async () => {
        let secondary;
        try { secondary = await (await pagefind()).search(query, filters); } catch { return; }
        if (id !== searchId) return;
        const primaryUrls = new Set(primary.hits.map((hit) => canonicalUrl(hit.url || hit.id)));
        const visibleDuplicateCount = secondary.hits.filter((hit) => primaryUrls.has(canonicalUrl(hit.url || hit.id))).length;
        const combined = {
          total: primary.total + Math.max(0, secondary.total - visibleDuplicateCount),
          hits: dedupeHits([...primary.hits, ...secondary.hits], pageSize),
          facets: { ...secondary.facets, ...primary.facets },
        };
        listeners.forEach((listener) => listener(combined));
      })();
      return primary;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async suggest(query) {
      let primary = [];
      try { primary = await (await client()).suggest(query); } catch { /* Pagefind suggestions can work without a query index. */ }
      let secondary = [];
      try { secondary = await (await pagefind()).suggest(query); } catch { /* Keep any available provider suggestions. */ }
      const unique = new Map();
      [...primary, ...secondary].forEach((item) => {
        const key = item.suggestion.toLocaleLowerCase();
        if (!unique.has(key)) unique.set(key, item);
      });
      return [...unique.values()].slice(0, 8);
    },
    destroy() {
      listeners.clear();
      clientPromise?.then((provider) => provider.destroy?.());
      pagefindPromise?.then((provider) => provider.destroy?.());
    },
  };
}
