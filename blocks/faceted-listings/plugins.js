import { loadFragment } from '../fragment/fragment.js';
import { sanitizeHtml } from './ui.js';

const normalize = (value) => String(value ?? '').trim();
const sourceText = (plugin) => plugin.source || plugin.name || 'plugin';
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'is', 'of', 'on', 'or', 'the', 'to', 'with',
]);

function matchesQuery(text, query) {
  const haystack = normalize(text).toLocaleLowerCase();
  const needle = normalize(query).toLocaleLowerCase();
  if (!needle) return -1;
  if (haystack.startsWith(needle)) return 2;
  if (haystack.includes(needle)) return 1;
  return -1;
}

function stripTags(value) {
  return normalize(value)
    .replace(/<\/?(?:mark|strong|em|b|i|span|small)[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#39;|&apos;|&rsquo;|&#8217;/gi, "'")
    .replace(/&quot;|&ldquo;|&rdquo;|&#8220;|&#8221;/gi, '"')
    .replace(/&ndash;|&#8211;/gi, '–')
    .replace(/&mdash;|&#8212;/gi, '—')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function clusterPhrases(query, hits, fields) {
  const needle = normalize(query).toLocaleLowerCase();
  if (!needle || !hits.length) return [];

  const clusters = new Map();
  const addPhrase = (phrase, hitIndex, hit, weight) => {
    const key = phrase.toLocaleLowerCase();
    if (key.length < needle.length) return;
    let entry = clusters.get(key);
    if (!entry) {
      entry = {
        label: phrase,
        hits: new Set(),
        score: 0,
        sampleHit: hit,
      };
      clusters.set(key, entry);
    }
    if (!entry.hits.has(hitIndex)) {
      entry.hits.add(hitIndex);
      const wordCount = phrase.split(/\s+/).length;
      const prefixBonus = key.startsWith(needle) ? 2 : 0;
      const phraseBonus = wordCount >= 2 ? 1.5 : 0;
      entry.score += weight + prefixBonus + phraseBonus;
    }
  };

  hits.forEach((hit, hitIndex) => {
    const sources = [
      ...fields.map((f) => ({ text: stripTags(hit[f]), weight: f === 'title' ? 3 : 1.5 })),
      { text: stripTags(hit.description), weight: 1 },
    ];
    sources.forEach(({ text, weight }) => {
      if (!text) return;
      const clauses = text.split(/\s*(?:\||–|—| - |: |\/|\(|\)|,|;|\.|!|\?)\s*/).filter(Boolean);
      clauses.forEach((clause) => {
        const tokens = (clause.match(/[\p{L}\p{N}'\u2019-]+/gu) || [])
          .filter((t) => t.length > 1 || /^\d+$/.test(t));
        const isMultiWord = needle.includes(' ');
        for (let i = 0; i < tokens.length; i += 1) {
          if (!STOP_WORDS.has(tokens[i].toLocaleLowerCase())) {
            for (let size = 1; size <= 3 && i + size <= tokens.length; size += 1) {
              const slice = tokens.slice(i, i + size);
              if (!STOP_WORDS.has(slice.at(-1).toLocaleLowerCase())) {
                const phrase = slice.join(' ');
                const matches = isMultiWord
                  ? phrase.toLocaleLowerCase().includes(needle)
                  : slice.some((t) => t.toLocaleLowerCase().startsWith(needle));
                if (matches) {
                  addPhrase(phrase, hitIndex, hit, weight);
                }
              }
            }
          }
        }
      });
    });
  });

  const ranked = [...clusters.values()].sort(
    (a, b) => (b.hits.size * 4 + b.score) - (a.hits.size * 4 + a.score),
  );

  // Prune redundant shorter sub-phrases covered by a stronger multi-word cluster
  return ranked.filter((candidate) => {
    const key = candidate.label.toLocaleLowerCase();
    const isSubsumed = ranked.some((other) => {
      if (other === candidate) return false;
      const otherKey = other.label.toLocaleLowerCase();
      if (!otherKey.includes(key)) return false;
      return other.hits.size >= candidate.hits.size * 0.7;
    });
    return !isSubsumed;
  });
}

function shortenSuggestion(value, query) {
  const raw = normalize(value);
  const needle = normalize(query).toLocaleLowerCase();
  const clauses = raw
    .split(/\s*(?:\||–|—| - |: |\/|\()\s*/)
    .map((c) => c.replace(/\)$/, '').trim())
    .filter(Boolean);
  let text = clauses.find((c) => c.toLocaleLowerCase().includes(needle)) || clauses[0] || raw;
  if (text.length <= 42) return text;

  const words = text.split(/\s+/);
  const matchIdx = words.findIndex((w) => w.toLocaleLowerCase().includes(needle));
  if (matchIdx === -1) return words.slice(0, 4).join(' ');
  const start = Math.max(0, matchIdx - 1);
  const end = Math.min(words.length, start + 4);
  text = words.slice(start, end).join(' ');
  return text;
}

function fieldsPlugin({
  fields = [], limit = 8, group = 'Suggestions', cluster = true,
}) {
  return {
    suggest(query, hits) {
      if (cluster) {
        const clustered = clusterPhrases(query, hits, fields);
        if (clustered.length) {
          return clustered.slice(0, limit).map(({ label, hits: matchedHits, sampleHit }) => ({
            suggestion: label,
            title: label,
            badge: sampleHit.category || sampleHit.contentType || sampleHit.brand || '',
            subtitle: matchedHits.size > 1
              ? `Related across ${matchedHits.size} results`
              : (sampleHit.category || sampleHit.contentType || ''),
            url: sampleHit.url,
            hit: sampleHit,
            group,
            source: sourceText({ name: 'fields' }),
          }));
        }
      }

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

function staticPlugin({
  values = [], items = [], limit = 8, group = 'Recommended',
}) {
  const entries = [...items, ...values]
    .map(normalizeStaticItem)
    .filter((item) => item.suggestion || item.html);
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

  const featuredSheetCache = new Map();
  async function loadFeaturedRules(state) {
    if (!state.featuredSheet) return state.featured;
    if (!featuredSheetCache.has(state.featuredSheet)) {
      featuredSheetCache.set(
        state.featuredSheet,
        fetch(state.featuredSheet)
          .then((r) => (r.ok ? r.json() : null))
          .then((payload) => (Array.isArray(payload) ? payload : payload?.data || []))
          .then((rows) => rows.map((row) => ({
            ...row,
            terms: typeof row.terms === 'string'
              ? row.terms.split(',').map((t) => t.trim()).filter(Boolean)
              : row.terms,
          })))
          .catch(() => []),
      );
    }
    const sheetRules = await featuredSheetCache.get(state.featuredSheet);
    return [...sheetRules, ...state.featured];
  }

  return {
    async suggest(query, hits = []) {
      const batches = await Promise.all(
        plugins.map((plugin) => Promise.resolve(plugin.suggest(query, hits)).catch(() => [])),
      );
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
      const allRules = await loadFeaturedRules(state);
      const rule = allRules.find((entry) => (entry.terms || [])
        .some((term) => normalized.includes(normalize(term).toLocaleLowerCase())));
      if (!rule) return null;

      if (rule.fragment && rule.fragment.startsWith('/') && !rule.fragment.startsWith('//')) {
        const fragment = await loadFragment(rule.fragment).catch(() => null);
        if (!fragment) return null;
        const wrap = document.createElement('div');
        wrap.className = 'faceted-listings-featured-banner';
        wrap.append(fragment);
        target.replaceChildren(wrap);
        return wrap;
      }

      if (rule.html) {
        const wrap = document.createElement('div');
        wrap.className = 'faceted-listings-featured-banner';
        wrap.innerHTML = sanitizeHtml(rule.html);
        target.replaceChildren(wrap);
        return wrap;
      }

      if (!state.allowSlots.includes(rule.slot)) {
        throw new Error(`Search slot "${rule.slot}" is not allowlisted`);
      }
      return this.inject(rule.slot, target, state);
    },

    inject(slot, target, config = options) {
      const state = normalizeConfig(config, options);
      if (!state.allowSlots.includes(slot)) throw new Error(`Search slot "${slot}" is not allowlisted`);
      const source = [...document.querySelectorAll('[data-search-slot]')]
        .find((element) => element.dataset.searchSlot === slot);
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

export default createPluginRunner;
