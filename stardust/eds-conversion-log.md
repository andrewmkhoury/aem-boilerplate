# EDS conversion log

- Publish decision (2026-11-30, run instruction, hands-off): publish. Every delivered page, the redirects sheet and the chrome documents (nav, footer and locale variants) go live on the aem.live origin.

## C0 foundation (2026-11-30, hands-off)
- Tokens/base lifted from stardust/prototypes/index-proposed.css into styles/styles.css; fonts = the gate's Inter (variable, normal+italic) + Mulish 700 woff2 (OFL) under fonts/, declared in styles/fonts.css; metric fallbacks inter-fallback / mulish-fallback (local Arial / Liberation Sans / Arimo, computed against Liberation Sans).
- Deviation from deploy step 3 (#106): NO global border-box reset — the prototype is content-box by default and opts in per element; adding it would change gated geometry (e.g. text-size buttons, pill links).
- Prototype BEM classes renamed kebab-case for stylelint (`a__b--c` → `a-b-c`, `animate__fadeIn` → `animate-fade-in`). Archetype blocks lifting prototype CSS should apply the same rename.
- Desktop-first ranges (1200–1440, 1441–1749 header; 1200–1366, 1441–1700 footer) rewritten mobile-first; breakpoint-lint wired into `npm run lint`.
- --nav-height = prototype header height per tier: 139 / 205 (>=1200) / 220 (>=1441) / 245 (>=1750).
- The prototype's dark top band (.home-main::after, 300px #192958) is global: body::before in styles.css.
- Header: template-slotted from /nav (logo+home link, primary list with nested sub lists, utility list); text-size A/A/A (zoom 90/110 %, fontSize cookie), mobile drawer, desktop search panel. Search form → GET /search?q= (results page = D2). Sub menus stay hidden as on live (no hover action in the header contract).
- Hidden header <h1>Michener</h1> of the prototype is NOT in the chrome: the page document owns its single h1.
- Footer: portals (plain external links), social icons (/icons/*.svg from the prototype's inline SVGs), logos (DA media/chrome), footer links, copyright; scroll-entrance fade as prototype.
- Out-of-scope page links stay absolute https://michener.ca/... (integration boundary); home link `/`.
- Favicon: stardust/prototypes/assets/favicon.png → /favicon.png + one head.html link; boilerplate favicon.ico removed.

## C-archetype index (2026-11-30, hands-off)
- Page `/` = DA document `index` (content/index.html): metadata Title/Description from stardust/migrated/_meta.json; single `<h1>` = hero "We Get You Working" (h2 look kept, role parity); section titles h2, card titles h3 (prototype h3/h4 canonicalised).
- Blocks (template-slotted, authored nodes MOVED; schema stardust/eds-schema/index.json): hero (rewritten), stat-tiles, spotlight-cards, testimonial-quote, news-cards, virtual-tour (live DOM carries it display:none — mirrored hidden). Section heads of spotlight/news are default content reabsorbed by the block.
- D1/D3 🟡 justified: hero + testimonial are bespoke fixed compositions; the 1-cell "more" row of stat-tiles/news-cards is the arrow link.
- Card links: authored "go to the … link" paragraph (the live anchor's hidden span text) moved into the card overlay, visually hidden; aria-labels "go to the … link" generated as on live (@ew-exempt UI strings); decorateButtons() title= removed in-block (foundation request).
- Spotlight clip shapes: the source's six SVG clipPaths per card become CSS masks (same viewBoxes/paths, aspect-ratio per breakpoint) on the authored picture — content-diff reports the source inline SVGs as advisory MISSING ICON.
- Arrow glyphs: aria-hidden empty icon spans inside the links with content:url glyphs (content-diff icon parity).
- Media: 11 editorial images → DA media/index (stardust/deploy/media-ledger.json).
- Gate on preview (pub4): 1440 pixel 0.05 % Δh 0, 360 aligned 0.31 % Δh −1; content 0🔴/0🟡; clipped 0; no overflow; gate-all PASS at both. Header MISSING HEADING "Michener" + 2 header EXTRA texts accepted in stardust/replica/accepted.json (run decision / frozen foundation).
- D-site (2026-11-30): no redirects sheet published — the run's only in-scope page is the source root, which serves a page and is delivered as the root `index` document; no source redirects were recorded, so there is no row to wire. `/nav` and `/footer` re-published with `Robots: noindex`; served sitemap 1 = assembled 1.
- D2-dynamic (2026-11-30): site search rebuilt as `helix-query.yaml` (`/query-index.json`, total 1) + the `/search` results page (search widget, `?q=` and the source's `?s=`). `/search` carries `Robots: noindex` and is excluded from the index (search-index-backed pattern), so the served sitemap (1: `/`) intentionally omits it while its coverage row (origin dynamics) makes the assembled set 2 — a named decision, not a publishing gap. The search parity check is scoped to the run's 1-page corpus; the source probe (term "ultrasound") is kept under `sourceProbe` in `stardust/dynamics/parity.json`.
- E-full-site (2026-11-30): `/search` recorded verified by hand — verify.mjs counts its widget mount href `/widgets/search/search.html?q=` (the documented search-index-backed mount; serves 200) as a broken page link.
- G-aem (2026-11-30): home JSON-LD carried verbatim from the source capture (URLs keep the michener.ca production host, SearchAction `?s=` included — content rule: verbatim). `/search` has no JSON-LD (noindex utility page with no source equivalent); its P2 stays open by decision.
