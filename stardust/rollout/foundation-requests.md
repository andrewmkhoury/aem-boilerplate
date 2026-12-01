- archetype-index | scripts/scripts.js decorateButtons() sets title=<link text> on every p > a (incl. non-button links); the source has no title attributes | content-diff pub1 @1440: 11 🟡 EXTRA TITLE [main] (hero CTAs, arrow links, card links); scoped override: blocks remove the title in decorate() | index
- archetype-index | header/footer region wrappers (body > header, body > footer) compute position:static; live and the gated prototype are position:relative | chrome-parity pub3 @1440/360: REGION STYLE position relative → static (header + footer); scoped override shipped in blocks/hero/hero.css | index
- archetype-index | header block renders hidden extra texts "Skip to Main Content" (<a>) and "Michener" (<span>) with no live source | chrome-parity pub3 @1440/360: 2 EXTRA deltas in header region (13/13 texts paired); accepted in stardust/replica/accepted.json pending a foundation decision | index

## Applied at C-final (2026-11-30)

1. decorateButtons title — APPLIED: `scripts/scripts.js` no longer sets `title` on links (block-level removals kept, now no-ops).
2. header/footer region position — APPLIED: `body > header, body > footer { position: relative; }` moved to `styles/styles.css`; the scoped override in `blocks/hero/hero.css` removed.
3. header hidden skip link + brand text — DECIDED keep: visually hidden accessibility texts, no visual delta; stays accepted in `stardust/replica/accepted.json`.
