# Learnings — michener.ca replica run

- EDS renders a page's `JSON-LD` metadata row as a server-side `<script type="application/ld+json">`; carry a source's structured data that way — no client-side injector needed.
- `autofix-aem.mjs` `eds-metadata-description` on a widget-only page drafts the description from the first link (the widget href); review its content edits before deploying.
- `verify.mjs` counts the documented widget mount href (`/widgets/<name>/<name>.html?q=`) as a broken internal page link; the target serves 200 — record the page verified with the reason.
- `/search` built in D2 is `Robots: noindex` per the search pattern, so `assemble.mjs --verify-origin` reports it missing from the served sitemap once its coverage row exists; documented as intended.
