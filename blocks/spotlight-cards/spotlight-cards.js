/*
 * Michener spotlight cards — port of the gated prototype section.spotlight
 * (stardust/prototypes/index-proposed.html; schema stardust/eds-schema/index.json).
 * Section head: the default-content heading before the block is reabsorbed (moved) as the title.
 * Authored rows: one per card = picture | heading + description + link paragraph. The link
 * paragraph is MOVED into the card overlay (the whole card is the link; its label is visually
 * hidden as on live, where the anchor holds a hidden "go to the … link" span).
 * The source's clip-shape artwork is CSS (mask) on the authored picture, by card position.
 * Motion: title and card list fade in once on viewport entry (live animate.css fadeIn).
 * @ew-exempt the card/link aria-labels repeat the authored link label (as on live).
 */

function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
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

function isLinkOnly(node) {
  if (node.nodeType !== Node.ELEMENT_NODE || /^H[1-6]$/.test(node.tagName)) return false;
  const link = node.matches('a[href]') ? node : node.querySelector('a[href]');
  return !!link && node.textContent.trim() === link.textContent.trim();
}

function buildCard(row, index) {
  const card = el('article', `spotlight-card spotlight-card-${(index % 3) + 1}`);
  const body = el('div', 'spotlight-card-body');
  const text = el('div', 'spotlight-card-text');
  const media = el('div', 'spotlight-card-media');
  const shape = el('div', 'spotlight-card-shape');
  const pic = row.querySelector('picture, img');
  if (pic) shape.append(pic);
  media.append(shape);

  const linkWrap = el('div', 'spotlight-card-link');
  [...row.children].forEach((cell) => {
    [...cell.childNodes].forEach((node) => {
      if (!node.textContent.trim()) return;
      if (isLinkOnly(node) && !linkWrap.childNodes.length) linkWrap.append(node);
      else text.append(node);
    });
  });
  const link = linkWrap.querySelector('a[href]');
  if (link) {
    const label = link.textContent.trim();
    link.removeAttribute('title');
    link.setAttribute('aria-label', label);
    card.setAttribute('aria-label', label);
    card.append(linkWrap);
  }
  const arrow = el('span', 'spotlight-card-arrow');
  body.append(text, arrow);
  card.append(body, media);
  return card;
}

export default function decorate(block) {
  if (block.querySelector(':scope > .spotlight-cards-list')) return;
  const title = el('div', 'spotlight-cards-title scrolling');
  const section = block.closest('.section');
  const head = section && section.querySelector('.default-content-wrapper');
  if (head) title.append(...head.childNodes);

  const list = el('div', 'spotlight-cards-list scrolling');
  [...block.children]
    .filter((row) => row.textContent.trim() || row.querySelector('picture, img'))
    .forEach((row, i) => list.append(buildCard(row, i)));

  block.replaceChildren(...(title.childNodes.length ? [title] : []), list);
  revealOnEntry([...block.querySelectorAll('.scrolling')]);
}
