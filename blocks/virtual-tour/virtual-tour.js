/*
 * Michener virtual-tour banner — port of the gated prototype section.virtual-tour
 * (stardust/prototypes/index-proposed.html). The live home page carries this module in its DOM
 * but does not display it (display:none); the block mirrors that.
 * Authored rows: heading (linked) | text. The heading link is read for its href and unwrapped;
 * the whole banner becomes the link, the arrow icon is a presentational span.
 * @ew-exempt the banner link aria-label ("<text>, go to the <heading> external link", as on
 * live) is a UI string.
 */

export default function decorate(block) {
  if (block.querySelector(':scope > .virtual-tour-link')) return;
  const link = document.createElement('a');
  link.className = 'virtual-tour-link';
  const icon = document.createElement('span');
  icon.className = 'virtual-tour-icon';
  icon.setAttribute('aria-hidden', 'true');
  link.append(icon);

  [...block.children].forEach((row) => {
    [...row.children].forEach((cell) => link.append(...cell.childNodes));
  });
  const inner = [...link.querySelectorAll('a[href]')];
  if (inner.length) link.href = inner[0].href;
  inner.forEach((a) => a.replaceWith(...a.childNodes));
  link.target = '_blank';
  const heading = link.querySelector('h1, h2, h3, h4, h5, h6');
  const text = [...link.querySelectorAll('p')].find((p) => p.textContent.trim());
  if (heading) {
    const lead = text ? `${text.textContent.trim()}, ` : '';
    link.setAttribute('aria-label', `${lead}go to the ${heading.textContent.trim()} external link`);
  }
  block.replaceChildren(link);
}
