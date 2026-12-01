<!-- stardust:provenance
  writtenBy: stardust:extract
  writtenAt: 2026-11-30T17:00:00Z
  readArtifacts:
    - stardust/current/_brand-extraction.json
    - stardust/current/_computed-styles.json
  synthesizedInputs: []
  stardustVersion: 0.49.0
-->
---
name: The Michener Institute of Education at UHN — current state
colors:
  primary: "#192958"
  secondary: "#c0233c"
  accent: "#255caa"
  background: "#ffffff"
  text: "#000000"
  surface-tint: "#1929581a"
  border-accent: "#ca4858"
  neutral: "#d3d3d3"
typography:
  display: { fontFamily: Inter, fontSize: 64px, fontWeight: 700 }
  h2: { fontFamily: Inter, fontSize: 39px, fontWeight: 700 }
  h3: { fontFamily: Inter, fontSize: 22px, fontWeight: 700 }
  body-lg: { fontFamily: Inter, fontSize: 18px, fontWeight: 400 }
  body: { fontFamily: Inter, fontSize: 16px, fontWeight: 400 }
rounded:
  card: 25px
  pill: 50px
  cta-asym: "0 50px 0 0"
  section: "50px 0 0"
  circle: 100%
---

# Design — current state (descriptive)

Captured from https://michener.ca/ (home page, 1440 and 360 px). Every value
cites `_computed-styles.json` / `_brand-extraction.json`.

## Colour
Navy `#192958` carries the hero, the spotlight band and the footer; UHN red
`#c0233c` is the action colour (primary CTAs, stat-tile markers, quote marker,
back-to-top). Blue `#255caa` is the link colour. White and black for surface
and text; a 10 % navy tint backs icon chips.

## Typography
Inter throughout (Google Fonts, OFL), 700 for headings and 400 for body.
Sizes are ad-hoc: 64 / 39 / 38 / 28 / 22 / 20 / 18 / 16 px. Mulish 700 is
loaded but no measured element renders it.

## Shape and motifs
- CTAs: red-to-navy gradient blocks with an asymmetric `0 50px 0 0` corner
  and a circular arrow chip.
- Cards: 25 px radius, white fill on soft gradient planes.
- Large diagonal navy/red planes behind the hero and spotlight band.
- Pill quick links (50 px) in the footer; no box shadows anywhere.

## Components
Site header (utility bar + main nav + text-size control), hero, four stat
tiles, spotlight cards (3), testimonial quote band, news cards (3), site
footer with quick-link pills, social row and funding logo.
