const normalize = (value) => String(value ?? '').trim();
const sourceText = (plugin) => plugin.source || plugin.name || 'plugin';

function matchesQuery(text, query) {
  const haystack = normalize(text).toLocaleLowerCase();
  const needle = normalize(query).toLocaleLowerCase();
  if (!needle) return -1;
  if (haystack.startsWith(needle)) return 2;
  if (haystack.includes(needle)) return 1;
  return -1;
}

function fieldsPlugin({ fields = [], limit = 8, group = 'Results' }) {
  return {
    suggest(query, hits) {
      const candidates = [];
      const seen = new Set();
      hits.forEach((hit) => {
        fields.forEach((field) => {
          const value = normalize(hit[field]);
          if (!value) return;
          const key = value.toLocaleLowerCase();
          if (seen.has(key)) return;
          const score = matchesQuery(value, query);
          if (score < 0) return;
          seen.add(key);
          candidates.push({
            suggestion: value,
            title: value,
            badge: hit.category || hit.contentType || hit.brand || '',
            subtitle: field === 'title' ? (hit.category || hit.contentType || '') : (hit.title || ''),
            url: hit.url,
            hit,
            group,
            source: sourceText({ name: 'fields' }),
            _score: score,
          });
        });
      });
      return candidates
        .sort((a, b) => b._score - a._score)
        .slice(0, limit)
        .map(({ _score, ...item }) => item);
    },
  };
}

function normalizeStaticItem(entry) {
  if (typeof entry === 'string') {
    return { suggestion: normalize(entry), title: normalize(entry) };
  }
  const suggestion = normalize(entry.suggestion || entry.title || entry.label);
  return {
    ...entry,
    suggestion,
    title: normalize(entry.title || entry.label || suggestion),
  };
}

function staticPlugin({ values = [], items = [], limit = 8, group = 'Recommended' }) {
  const entries = [...items, ...values].map(normalizeStaticItem).filter((item) => item.suggestion || item.html);
  return {
    suggest(query) {
      const needle = normalize(query).toLocaleLowerCase();
      if (!needle) return [];
      return entries.filter((item) => {
        if (Array.isArray(item.terms) && item.terms.length) {
          return item.terms.some((term) => {
            const t = normalize(term).toLocaleLowerCase();
            return t && (needle.includes(t) || t.includes(needle));
          });
        }
        return matchesQuery(item.title || item.suggestion, needle) > 0;
      }).slice(0, limit).map((item) => ({
        ...item,
        group: item.group || group,
        source: item.source || 'static',
      }));
    },
  };
}

function sheetPlugin({ url, limit = 8, group = 'Featured' }) {
  let cachePromise;
  async function loadEntries() {
    if (!url) return [];
    cachePromise ||= fetch(url)
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => (Array.isArray(payload) ? payload : payload?.data || []))
      .catch(() => []);
    return cachePromise;
  }

  return {
    async suggest(query) {
      const rows = await loadEntries();
      const entries = rows.map((row) => ({
        ...row,
        terms: typeof row.terms === 'string'
          ? row.terms.split(',').map((t) => t.trim()).filter(Boolean)
          : row.terms,
      }));
      return staticPlugin({ items: entries, limit, group }).suggest(query);
    },
  };
}

const factories = { fields: fieldsPlugin, static: staticPlugin, sheet: sheetPlugin };

function normalizeConfig(config, root = {}) {
  return {
    ...root,
    ...config,
    allowSlots: config.allowSlots || root.allowSlots || [],
    featured: config.featured || root.featured || [],
  };
}

export function createPluginRunner(configured = [], options = {}) {
  const plugins = configured.map((config) => {
    const factory = factories[config.name];
    if (!factory) throw new Error(`Unknown autocomplete plugin: ${config.name}`);
    return { ...factory(config), limit: Math.max(1, Number(config.limit) || 8) };
  });

  return {
    async suggest(query, hits = []) {
      const batches = await Promise.all(plugins.map((plugin) => Promise.resolve(plugin.suggest(query, hits)).catch(() => [])));
      const all = batches.flat().filter(Boolean);
      const seen = new Set();
      return all.filter((item) => {
        const key = normalize(item.suggestion || item.title || item.html).toLocaleLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    },

    async applyFeatured(query, target, config = options) {
      const state = normalizeConfig(config, options);
      const normalized = normalize(query).toLocaleLowerCase();
      target.replaceChildren();
      for (const rule of state.featured) {
        const matches = (rule.terms || []).some((term) => normalized.includes(normalize(term).toLocaleLowerCase()));
        if (!matches) continue;
        if (!state.allowSlots.includes(rule.slot)) throw new Error(`Search slot "${rule.slot}" is not allowlisted`);
        return this.inject(rule.slot, target, state);
      }
      return null;
    },

    inject(slot, target, config = options) {
      const state = normalizeConfig(config, options);
      if (!state.allowSlots.includes(slot)) throw new Error(`Search slot "${slot}" is not allowlisted`);
      const source = [...document.querySelectorAll('[data-search-slot]')].find((element) => element.dataset.searchSlot === slot);
      if (!source) return null;
      const clone = source.cloneNode(true);
      clone.hidden = false;
      target.replaceChildren(clone);
      return clone;
    },

    async classify(query, context = {}) {
      if (!options.relevanceEndpoint) return null;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Number(options.timeout) || 800);
      try {
        const response = await fetch(options.relevanceEndpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ query, context }),
          signal: controller.signal,
        });
        if (!response.ok) return null;
        const result = await response.json();
        if (result.action === 'navigate' && typeof result.path === 'string' && result.path.startsWith('/')) return result;
        if (result.action === 'inject' && options.allowSlots.includes(result.slot)) return result;
        return null;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
