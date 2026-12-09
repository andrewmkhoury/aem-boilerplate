const normalize = (value) => String(value ?? '').trim();
const sourceText = (plugin) => plugin.source || plugin.name || 'plugin';

function fieldsPlugin({ fields = [], limit = 8 }) {
  return {
    suggest(query, hits) {
      const prefix = normalize(query).toLocaleLowerCase();
      const values = hits.flatMap((hit) => fields.map((field) => normalize(hit[field]))).filter(Boolean);
      return [...new Set(values)].filter((value) => value.toLocaleLowerCase().startsWith(prefix)).slice(0, limit)
        .map((suggestion) => ({ suggestion, source: sourceText({ name: 'fields' }) }));
    },
  };
}

function staticPlugin({ values = [], limit = 8 }) {
  return {
    suggest(query) {
      const prefix = normalize(query).toLocaleLowerCase();
      return values.filter((value) => normalize(value).toLocaleLowerCase().startsWith(prefix)).slice(0, limit)
        .map((value) => ({ suggestion: normalize(value), source: 'static' }));
    },
  };
}

const factories = { fields: fieldsPlugin, static: staticPlugin };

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
      const all = plugins.flatMap((plugin) => plugin.suggest(query, hits));
      return all.filter((item, index) => item && all.findIndex((candidate) => candidate.suggestion === item.suggestion) === index);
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
