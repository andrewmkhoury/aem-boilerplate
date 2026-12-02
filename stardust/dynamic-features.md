<!-- stardust provenance: skill=stardust:dynamics (via stardust:replica preserve-direction) · curated 2026-11-30T16:49:07Z · input stardust/current/_dynamics.json, stardust/dynamics/dynamic-features.generated-plan.md -->
# Dynamic features — michener.ca

Scope: the home page (1 of 1 planned). Hands-off run: every owner decision below is a named
assumption with an interim tier; none is decided-out.

## Listings contract
The home page carries two card bands (In the Spotlight, 3 cards; Announcements & News, 3 cards)
whose source pages are out of this run's scope. They ship as authored rows in the document
(document-first); no query index is read. Fields per card: image, date (news), title, teaser, link.

## Features
| # | id | feature | class | reach | disposition | target | reproducibility | status | pattern | decision / owner | evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | s-site-search-form | header search form (GET /?s=) | S | 1/1 | index-backed | widget | self | pending | search-index-backed | none — corpus = migrated pages (1 page vs the source's ~48 hits: parity note) | form.search--container action=https://michener.ca, input name=s; probe "ultrasound" on source: 8 result pages, top titles "Ultrasound Program", "Diaphragm Ultrasound: Physiology and Technique", "Ultrasound Guided Thyroid Biopsy" |
| 2 | l-home-card-bands | Spotlight + News card bands (3 + 3) | L | 1/1 | static-snapshot | block | needs-business-decision | interim | listing-index-backed | assumption: editorially curated rows; revisit when news pages migrate | link--banner-cards ×3, news cards ×3 |
| 3 | a-cms-app-settings-object-datalayer | dataLayer settings object | A | 1/1 | static-snapshot | content | self | pending | read-settings | none (GTM bootstrap only) | window.dataLayer |
| 4 | t-tags-analytics-marketing | GTM, Google Analytics/Ads, Meta, LinkedIn, X/Twitter, Metricool pixels (rows 6–16 + hosts www.google.com, px.ads.linkedin.com merged) | T | 1/1 | embed-passthrough | embed | needs-business-decision | scaffolded-awaiting-owner | consent-gated-tags | owner: which tags run on the new host, property ids (martech not requested → scaffolded off) | thirdPartyScriptHosts: googletagmanager, google-analytics, doubleclick, connect.facebook.net, snap.licdn.com, static.ads-twitter.com, tracker.metricool.com |
| 5 | t-ecwid-store-script | Ecwid store script (app.ecwid.com) | T | 1/1 | static-snapshot | — | needs-business-decision | interim | inspect | owner: is the Ecwid store used on migrated pages? none on home — undecided, revisit at rollout | script ecwid.com/script.js?114841507, no visible store widget on home |
| 6 | x-portal-links | MyMichener / Self-Service / MichBrite portal links | X | 1/1 | embed-passthrough | content | self | pending | link-passthrough | none — plain links to the external portals; no sign-in UI on the new host | footer pills #mymichener #self-service #michbrite |
| 7 | r-text-size-control | text-size control (A A A) | R | 1/1 | rebuild-native | runtime | self | pending | chrome-interaction | none | header utility bar buttons |
| 8 | r-cookie-consent | cookie notice ("We Use Cookies", Accept) | R | 1/1 | rebuild-native | runtime | needs-business-decision | interim | consent-banner | owner: CMP on the new host; interim = no tags fire, banner not shown until martech is enabled | consent dismissed via button "Accept" during capture |

## Decision batch
One message to the site owner (recorded under hands-off as named assumptions, interim tiers ship):
1. **Tags & consent:** which analytics/marketing tags (GTM, GA/Ads, Meta, LinkedIn, X, Metricool) run on the new host, with property ids and the consent platform. Interim: none fire.
2. **Ecwid:** is the Ecwid store used on any page to be migrated? Interim: script not carried.
3. **Card bands:** should Spotlight/News on the home page stay editorially curated or be index-driven once news pages migrate? Interim: authored rows.

## Register (decided-out)
| feature | reason | production statement |
|---|---|---|
| — | none | — |
