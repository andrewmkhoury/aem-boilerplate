/*
 * Michener home hero — template-slotted port of the gated prototype section
 * (stardust/prototypes/index-proposed.html section.hero; schema stardust/eds-schema/index.json).
 * Authored rows (any order, classified by content): heading + lede, picture, CTA paragraphs.
 * Authored nodes are MOVED into the slots; the CTA arrow is an empty aria-hidden span + CSS.
 * @ew-exempt the CTA aria-labels ("go to the … link", as on live) are UI strings.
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

export default function decorate(block) {
  if (block.querySelector(':scope > .hero-content')) return;
  const content = div('hero-content');
  const media = div('hero-media');
  const actions = div('hero-actions');

  [...block.children].forEach((row) => {
    [...row.children].forEach((cell) => {
      [...cell.childNodes].forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) {
          if (node.textContent.trim()) content.append(node);
          return;
        }
        const pic = node.matches('picture, img') ? node : node.querySelector('picture, img');
        if (pic) {
          media.append(pic);
          return;
        }
        const link = node.matches('a[href]') ? node : node.querySelector('a[href]');
        if (link && node.textContent.trim() === link.textContent.trim()) {
          const cta = div(`hero-cta hero-cta-${actions.children.length + 1}`);
          labelLink(link);
          appendIcon(link, 'hero-cta-icon');
          cta.append(node);
          actions.append(cta);
          return;
        }
        content.append(node);
      });
    });
  });

  block.replaceChildren(content, media, actions);
}
