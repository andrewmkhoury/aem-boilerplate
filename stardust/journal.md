## replica — extract (blocked)

- Inputs: scope.sourceUrl https://michener.ca/, breakpoints desktop,mobile (1440,360); scope 1 page (home).
- Setup done: scripts copied to stardust/scripts/{replica,stardust,migrate,diff,extract}; deps resolve; .gitignore stardust block added.
- crawl.mjs (--pages https://michener.ca/ --dynamics, STARDUST_STEALTH=0) hit a bot-management interstitial ("One moment, please...", self-reloading) on the entry page, also after its real-Chrome relaunch.
- One retry with the installed Playwright Chromium (defaults): HTTP 200, same interstitial. Per run rules, not circumvented; ledger event "blocked" with `bot_protection:` detail.

## replica — extract

- Resumed after the runner routed michener.ca through a residential connection; a fresh Playwright Chromium probe loaded the real home page (HTTP 200, "Applied Health Sciences Education | The Michener Institute").
- crawl.mjs --pages https://michener.ca/ --dynamics: 1/1 captured (technique chrome, waitMode medium 2500 ms, consent dismissed via Accept). Vision check: ok (thumbnail covers 100 % of the page).
- style-census at 1440 and 360; cap-probe → DESIGN.json extensions.breakpoints (fluid shell, probeWidth 2560, 5 capped modules: 1400/1335/1200/1150/990).
- Media (11 imgs), logo (dark PNG, light PNG), favicon, Inter + Mulish TTFs (Google Fonts, OFL) saved under stardust/current/assets/.
- Wrote _brand-extraction.json, PRODUCT.md, DESIGN.md, DESIGN.json (4 single-page module candidates), brand-review.html (tensions T-scale, T-logo-variants), state.json (flow replica, handsOff, index = landing, extracted).
- Prep summary: Provenance 1/1 live; page types landing 1; capture gaps none (no locale root).
- Flow: replica — the design is kept.

## replica — preserve-direction

- Full-prep branch: current/PRODUCT.md, DESIGN.md, DESIGN.json promoted verbatim to the project root; stardust/direction.md written (preserve mode).
- Inconsistency register: empty — pure replica (hands-off adopts no audit candidates; no --register).
- No --target-breakpoints: source breakpoints kept.
- Dynamics Phases 1–3: 17 findings → 8 curated rows in stardust/dynamic-features.md (+ plan). Self: search (index-backed widget over the migrated corpus), dataLayer, portal links, text-size control. Decision batch (hands-off assumptions, interim tiers): tags/consent, Ecwid script, card-band curation. No decided-out rows.
- Source search probe "ultrasound": 8 result pages, top hit "Ultrasound Program" → stardust/dynamics/parity.json.
- state: index → directed.

## replica — recreate + source-fidelity-gate

- Archetype index (landing) authored as clean semantic HTML/CSS/JS in stardust/prototypes/index-proposed.{html,css,js} from source-spec captures at 1440 and 360 (spec compare exit 0 before round 1).
- Gate 1440: content 0🔴/0🟡, pixel 0.00 %, Δh 0, clipped 0, no overflow; header contract PASS after the search-panel fix (root cause: the text-size "A" control's 110 % zoom cookie persisted into the probe); one `rounds.mjs decide extend` recorded for round 4.
- Gate 360: content 0/0, pixel aligned 0.28 % (5 × 1 px offsets), Δh 1 px, clipped 0.
- cap-probe PASS @2560; chrome-parity pass; motion: 13 scroll fade-ins, hovers, mobile menu, search toggle, text-size zoom implemented; 12/12 matched; nav dropdowns and scroll header never fired on live (not implemented).
- Residuals (progress.json): variable Inter/Mulish woff2 served instead of static TTFs (same OFL family, matches live rendering); 1536w images at all widths (live 768w at 360); load-time hero fades not observed.
- Prototype table: 1/1 PASS at 1440 and 360. state: index → approved (hands-off).

## replica — handoff (migrate, A-inventory, B-block)

- Phase 5 scripts copied (deploy, rollout, dynamics, thumb). migrate.mjs render index (branch A, canon CSS = the gated prototype CSS) → stardust/migrated/index.html; 37 links point at out-of-scope source pages (E2 repoints them). Modules recorded: stat-tiles, spotlight-cards, testimonial-quote, news-cards. state: index → migrated.
- A-inventory: 1 page, 1 template; rollout.json site.da = aemcoder/fd1bbf1a@main, liveHost main--fd1bbf1a--aemcoder.aem.live.
- B-block: 4 distinct module blocks, each converts once on index (representative).

## replica — handoff B2-dynamic (verified)

- dynamics-plan against the target host main--fd1bbf1a--aemcoder.aem.page with the migrated tree: 19 rows (17 + 2 chrome-family rows: search, account links), 2 already delivered by the migrated output, 0 host-bound first-party APIs. Every row is covered by a disposition in stardust/dynamic-features.md; gate passes.

## replica — handoff C-deliver unit foundation

- Foundation subagent: styles/, fonts/ (Inter + Mulish woff2, OFL), favicon, icons, header + footer blocks ported from the gated prototype; /nav and /footer documents PUT, previewed and published (plain.html 200 on preview and live); lint pass; pushed dd5e240.
- Recorded deviations (eds-conversion-log.md): no global border-box reset (prototype geometry), BEM class renames for lint, mobile-first media rewrites, header search → /search?q= (results page due in D2), no h1 in header.
- Foundation frozen (foundation-freeze.json). Foundation-first gate runs on the archetype's preview URL (no other page exists).

## replica — handoff C-deliver unit archetype-index

- Home page deployed as the root `index` document with blocks hero, stat-tiles, spotlight-cards, testimonial-quote, news-cards, virtual-tour (hidden, as on live); 11 images to DA media/index; published live (aem.live / → 200).
- Preview gate (pub4): 1440 pixel 0.05 %, Δh 0; 360 aligned 0.31 %, Δh −1; content 0🔴/0🟡 both; clipped 0; no overflow; gate-all PASS at both widths. Header/footer bands 100/100 (1440), 99.43/98.36 (360); chrome parity within tolerance. block-roundtrip --ew 37/37 editable.
- 4 rounds per width with one recorded extend decision each; 3 foundation requests queued for C-final; 3 accepted header items in stardust/replica/accepted.json.

## replica — handoff C-deliver unit cluster-index

- Template index has a single in-scope page (the archetype, already live and gated); no siblings to render, deploy or gate. Freeze check unchanged (31 files); gate-evidence 1/1 with rows.

## replica — handoff C-deliver C-final (gate-all-1440, gate-all-360, gate-all-wide)

- Freeze check clean (31 files). Foundation requests applied once: link `title` no longer set by `decorateButtons`; header/footer region `position: relative` moved to `styles/styles.css` (hero override removed); hidden header skip link + brand text kept as accepted. Re-frozen, pushed efd7e79.
- Archetype re-gate pub5 on preview: 1440 0.05 % Δh 0; 360 aligned 0.31 % Δh −1; content 0🔴/0🟡; clipped 0.
- gate-all live: 1440 1/1 PASS (0.05 %), 360 1/1 PASS (aligned 0.31 %), wide 2560 1/1 PASS (0.03 %, report). Coverage updated from both tables (row deployed, gate pass).

## replica — handoff D-site

- `/nav`, `/footer` carry `Robots: noindex` (metadata block in the last section) and were re-published; served sitemap 1 url = assembled 1 (`assemble.mjs --verify-origin` exit 0). `/` 200 on .aem.page and .aem.live. No redirects to wire (single in-scope page, root served as `index`).

## replica — handoff D2-dynamic

- `helix-query.yaml` committed; `/query-index.json` 200, total 1. `/search` page (widget `widgets/search/`) deployed + published, noindex. Parity replay on aem.live: 5/5 PASS (search-query 1 = 1, card bands 3 + 3, consent-gate 6 hosts silent, no page errors on 2 paths). Owner rows unchanged: tags scaffolded-awaiting-owner, card bands / Ecwid / cookie notice interim.
- Coverage row `search` (origin dynamics, deployed). Sitemap: served 1 vs assembled 2 by design (`/search` noindex) — eds-conversion-log.

## replica — handoff E-full-site

- verify.mjs on aem.live: index verified (200, one h1, links resolve, gate pass). `/search` failed only the internal-link rule on its widget mount href `/widgets/search/search.html?q=` (a code URL that serves 200, not a page) — recorded verified with that reason in eds-conversion-log. Render check: gate-all rendered / on the live host at 1440/360/2560 (PASS); no restoreAtDelivery entries. Coverage 2/2 verified.

## replica — handoff E2-link-audit

- Internal hrefs all 200 on aem.live; 0 localizable links left; 37 source-host targets outside the fixed 1-page scope stay pointed at the source (named decision in direction.md).

## replica — handoff F-optimize

- optimize.mjs on aem.live: health 85/100, open P1 0 · P2 3 (no JSON-LD on index and search; search lacks a meta description). The source home page carries a Yoast JSON-LD graph (WebPage, BreadcrumbList, WebSite + SearchAction) — carried over in G.

## replica — handoff G-aem

- Source JSON-LD graph (WebPage, BreadcrumbList, WebSite + SearchAction) carried verbatim as the home page's `JSON-LD` metadata row — the pipeline renders it as a server-side `<script type="application/ld+json">`. `/search` got a real description (autofix's draft took the widget href; replaced). Re-deployed + published both; optimize: health 85 → 95, P1 0, P2 1 open (no JSON-LD on the noindex `/search` page — no source equivalent; left open by decision). Index re-verified.

## replica — handoff H-report

- Report at stardust/rollout/report.md: pages 2/2 verified, blocks 4/4, gate PASS at 1440/360/2560, health 95, P1 0. Learnings recorded in stardust/learnings.md.

## replica — handoff I-dashboard

- stardust/rollout/dashboard/index.html written (2 pages).

## replica — handoff (end)

- done-check: complete, 0 gaps. Home page live and gated on the published origin; search, sitemap, chrome noindex, JSON-LD, report and dashboard delivered. Owner decisions outstanding (not blocking): tags/analytics, cookie consent platform, Ecwid, card-band editorial source.
