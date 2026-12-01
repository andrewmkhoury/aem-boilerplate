/*
 * Michener announcements & news cards — port of the gated prototype section.news
 * (stardust/prototypes/index-proposed.html; schema stardust/eds-schema/index.json).
 * Section head: the default-content heading before the block is reabsorbed (moved) as the title.
 * Authored rows: one per card = picture | date paragraph, heading (linked), summary paragraph;
 * a trailing link paragraph is MOVED into the card overlay (whole card = link, label visually
 * hidden as on live); a row holding only a link becomes the "read all" arrow link.
 * "Posted:" is CSS.
 * Motion: title and card list fade in once on viewport entry (live animate.css fadeIn).
 * @ew-exempt the card/link aria-labels ("go to the … link", as on live) are UI strings.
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

function isBlank(node) {
  return !node.textContent.trim()
    && !(node.nodeType === Node.ELEMENT_NODE && node.querySelector('picture, img'));
}

function isLinkOnly(node) {
  if (node.nodeType !== Node.ELEMENT_NODE || /^H[1-6]$/.test(node.tagName)) return false;
  const link = node.matches('a[href]') ? node : node.querySelector('a[href]');
  return !!link && node.textContent.trim() === link.textContent.trim();
}

function buildCard(row, index) {
  const card = el('article', `news-card news-card-${index + 1}`);
  const media = el('div', 'news-card-media');
  const body = el('div', 'news-card-body');
  const date = el('div', 'news-card-date');
  const text = el('div', 'news-card-text');
  const pic = row.querySelector('picture, img');
  if (pic) media.append(pic);

  let heading = null;
  const linkWrap = el('div', 'news-card-link');
  [...row.children].forEach((cell) => {
    [...cell.childNodes].forEach((node) => {
      if (isBlank(node)) return;
      if (heading && isLinkOnly(node) && !linkWrap.childNodes.length) {
        linkWrap.append(node);
      } else if (node.nodeType === Node.ELEMENT_NODE && /^H[1-6]$/.test(node.tagName) && !heading) {
        heading = node;
        body.append(node);
      } else if (heading) {
        text.append(node);
      } else {
        date.append(node);
      }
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
  if (date.childNodes.length) body.prepend(date);
  if (text.childNodes.length) body.append(text);
  card.append(media, body);
  return card;
}

export default function decorate(block) {
  if (block.querySelector(':scope > .news-cards-list')) return;
  const title = el('div', 'news-cards-title scrolling');
  const section = block.closest('.section');
  const head = section && section.querySelector('.default-content-wrapper');
  if (head) title.append(...head.childNodes);

  const list = el('div', 'news-cards-list scrolling');
  const more = el('div', 'news-cards-more');
  let count = 0;
  [...block.children].forEach((row) => {
    if (isBlank(row)) return;
    if (!row.querySelector('picture, img') && !row.querySelector('h1, h2, h3, h4, h5, h6')) {
      [...row.children].forEach((cell) => more.append(...cell.childNodes));
      return;
    }
    list.append(buildCard(row, count));
    count += 1;
  });
  more.querySelectorAll('a[href]').forEach((a) => {
    labelLink(a);
    appendIcon(a, 'news-cards-more-icon');
  });
  if (more.childNodes.length) list.append(more);

  block.replaceChildren(...(title.childNodes.length ? [title] : []), list);
  revealOnEntry([...block.querySelectorAll('.scrolling')]);
}
