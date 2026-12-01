---
_provenance:
  writtenBy: stardust:replica
  writtenAt: 2026-11-30T16:47:32Z
  againstInput: https://michener.ca/
  readArtifacts:
    - stardust/current/PRODUCT.md
    - stardust/current/DESIGN.md
    - stardust/current/DESIGN.json
---

# Direction — preserve mode (same-design migration)

Mode: PRESERVE. The target spec is the captured current state of https://michener.ca/,
promoted verbatim (no direct invocation, no creative decisions).

Promoted: current/PRODUCT.md → PRODUCT.md · current/DESIGN.md → DESIGN.md ·
current/DESIGN.json → DESIGN.json (at 2026-11-30T16:47:32Z).

Permitted deltas: ONLY the entries of stardust/replica/inconsistency-register.md
(empty — pure replica).

Fidelity: ia verbatim · design verbatim · content verbatim.

## Link audit (E2-link-audit, 2026-11-30) — named decision

- Internal hrefs on the delivered tree: `/` (×2) and the search widget mount — all 200 on aem.live; `/search`, `/nav`, `/footer` 200. `localize-links.mjs --check`: 0 links still localizable.
- 37 distinct source-host targets (nav, footer, home body: programs, admissions, news, events, student life, portals) are outside this run's fixed page scope (site-plan: 1 page selected of 1 discovered) — SCOPE EXTENSION, so they stay pointed at the source site (https://michener.ca/…) and are listed as scope debt, never 404s on the new origin. No captured page is repointed; no locale roots were captured.
