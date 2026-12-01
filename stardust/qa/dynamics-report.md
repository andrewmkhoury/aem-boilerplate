# Dynamics parity check — https://main--fd1bbf1a--aemcoder.aem.live — 2026-11-30T18:33:58.338Z

Replayed 5 checks over 8 features · pass 5 · fail 0. Flows, not presence.

| feature | class | status | check | result | detail | third-party requests |
|---|---|---|---|---|---|---|
| header search form (GET /?s=) | S | done | search-query | PASS | 1 results (source 1) · first: applied health sciences education / the michener institute · matches the source |  |
| Spotlight + News card bands (3 + 3) | L | done | dom-count | PASS | 3 × .spotlight-card (min 3) |  |
| Spotlight + News card bands (3 + 3) | L | done | dom-count | PASS | 3 × .news-card (min 3) |  |
| GTM, Google Analytics/Ads, Meta, LinkedIn, X/Twitter, Metricool pixels (rows 6–16 + hosts www.google.com, px.ads.linkedin.com merged) | T | done | consent-gate | PASS | no request to 6 gated host pattern(s) before consent |  |
| text-size control (A A A) | R | done | no-page-errors | PASS | none on 2 page(s) |  |

## Features without checks

- dataLayer settings object (A) — pending
- Ecwid store script (app.ecwid.com) (T) — interim · owner: is the Ecwid store used on migrated pages? none on home — undecided, revisit at rollout
- MyMichener / Self-Service / MichBrite portal links (X) — pending
- cookie notice ("We Use Cookies", Accept) (R) — interim · owner: CMP on the new host; interim = no tags fire, banner not shown until martech is enabled
