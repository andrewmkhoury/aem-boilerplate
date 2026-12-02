/*
 * Michener stat tiles — port of the gated prototype section.stats
 * (stardust/prototypes/index-proposed.html; schema stardust/eds-schema/index.json).
 * Authored rows: one per tile = icon picture | statement; a row holding only a link
 * becomes the "learn more" arrow link. Authored nodes are MOVED; the arrow icon is CSS.
 * Motion: tiles fade in once on viewport entry (live animate.css fadeIn, 1750 ms).
 * @ew-exempt the link aria-label ("go to the … link", as on live) is a UI string.
 */

/* the live page labels every link "go to the <text> link" (aria-label, UI string) */
function labelLink(link) {
  link.removeAttribute('title');
  link.setAttribute('aria-label', `go to the ${link.textContent.trim()} link`);
}

/* presentational arrow glyph inside the link, as the source markup (no words, aria-hidden) */
function appendIcon(link, className) {
  if (link.querySelector(`.${className}`)) return;
  const icon = document.createElement('span');
  icon.className = className;
  icon.setAttribute('aria-hidden', 'true');
  link.append(icon);
}

function div(className) {
  const node = document.createElement('div');
  node.className = className;
  return node;
}

function revealOnEntry(targets) {
  const reveal = (t) => {
    t.classList.remove('scrolling');
    t.classList.add('animate-animated', 'animate-fade-in');
  };
  if (!('IntersectionObserver' in window)) {
    targets.forEach(reveal);
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        reveal(entry.target);
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0 });
  targets.forEach((t) => io.observe(t));
}

export default function decorate(block) {
  if (block.querySelector(':scope > .stat-tiles-list')) return;
  const list = div('stat-tiles-list');
  const more = div('stat-tiles-more');

  [...block.children].forEach((row) => {
    const pic = row.querySelector('picture, img');
    if (!pic) {
      if (!row.textContent.trim()) return;
      [...row.children].forEach((cell) => more.append(...cell.childNodes));
      return;
    }
    const tile = div('stat scrolling');
    const icon = div('stat-icon');
    const text = div('stat-text');
    icon.append(pic);
    [...row.children].forEach((cell) => {
      [...cell.childNodes].forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE && !node.textContent.trim()) return;
        text.append(node);
      });
    });
    tile.append(icon, text);
    list.append(tile);
  });

  block.replaceChildren(list);
  more.querySelectorAll('a[href]').forEach((a) => {
    labelLink(a);
    appendIcon(a, 'stat-tiles-more-icon');
  });
  if (more.childNodes.length) block.append(more);
  revealOnEntry([...list.querySelectorAll('.scrolling')]);
}
