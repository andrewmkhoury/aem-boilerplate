let clientFactory;
let pagefindFactory;

function mergeHits(groups, size) {
  const merged = new Map();
  groups.flat().filter(Boolean).forEach((hit) => {
    const key = hit.url || hit.id;
    if (!merged.has(key)) merged.set(key, hit);
  });
  return [...merged.values()].slice(0, size);
}

export async function createHybridProvider(config = {}) {
  clientFactory ||= (await import('./client.js')).createClientProvider;
  const client = await clientFactory(config);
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
      try { primary = await client.search(query, filters); } catch { /* Whole-site search can work without a query index. */ }
      void (async () => {
        let secondary;
        try { secondary = await (await pagefind()).search(query, filters); } catch { return; }
        if (id !== searchId) return;
        const primaryUrls = new Set(primary.hits.map((hit) => hit.url || hit.id));
        const visibleDuplicateCount = secondary.hits.filter((hit) => primaryUrls.has(hit.url || hit.id)).length;
        const combined = {
          total: primary.total + Math.max(0, secondary.total - visibleDuplicateCount),
          hits: mergeHits([primary.hits, secondary.hits], pageSize),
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
      const primary = await client.suggest(query);
      let secondary = [];
      try { secondary = await (await pagefind()).suggest(query); } catch { /* Keep catalog suggestions authoritative. */ }
      return [...new Map([...primary, ...secondary].map((item) => [item.suggestion.toLocaleLowerCase(), item])).values()].slice(0, 8);
    },
    destroy() {
      listeners.clear();
      client.destroy?.();
      pagefindPromise?.then((provider) => provider.destroy?.());
    },
  };
}
