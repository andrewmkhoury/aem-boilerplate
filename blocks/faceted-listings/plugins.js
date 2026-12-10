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

function shortenSuggestion(value, query) {
  let text = normalize(value)
    .replace(/\s*[|–—-]\s*The Michener.*$/i, '')
    .trim();
  const needle = normalize(query).toLocaleLowerCase();
  if (text.length <= 42) return text;

  const clauses = text.split(/\s*(?:\||–|—| - |: |\/|\()\s*/).map((c) => c.replace(/\)$/, '').trim()).filter(Boolean);
  const matchingClause = clauses.find((c) => c.toLocaleLowerCase().includes(needle)) || clauses[0] || text;
  text = matchingClause;
  if (text.length <= 42) return text;

  const words = text.split(/\s+/);
  const matchIdx = words.findIndex((w) => w.toLocaleLowerCase().includes(needle));
  if (matchIdx === -1) return words.slice(0, 4).join(' ');
  const start = Math.max(0, matchIdx - 1);
  const end = Math.min(words.length, start + 4);
  return words.slice(start, end).join(' ');
}

function fieldsPlugin({ fields = [], limit = 8, group = 'Suggestions' }) {
  return {
    suggest(query, hits) {
      const candidates = [];
      const seen = new Set();
      hits.forEach((hit) => {
        fields.forEach((field) => {
          const raw = normalize(hit[field]);
          if (!raw) return;
          const score = matchesQuery(raw, query);
          if (score < 0) return;
          const value = shortenSuggestion(raw, query);
          const key = value.toLocaleLowerCase();
          if (!value || seen.has(key)) return;
          seen.add(key);
          candidates.push({
            score,
            item: {
              suggestion: value,
              title: value,
              badge: hit.category || hit.contentType || hit.brand || '',
              subtitle: field === 'title' ? (hit.category || hit.contentType || '') : '',
              url: hit.url,
              hit,
              group,
              source: sourceText({ name: 'fields' }),
            },
          });
        });
      });
      return candidates
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(({ item }) => item);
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
      const rule = state.featured.find((entry) => (entry.terms || [])
        .some((term) => normalized.includes(normalize(term).toLocaleLowerCase())));
      if (!rule) return null;
      if (!state.allowSlots.includes(rule.slot)) throw new Error(`Search slot "${rule.slot}" is not allowlisted`);
      return this.inject(rule.slot, target, state);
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
