/*
 * Michener testimonial — port of the gated prototype section.testimonial
 * (stardust/prototypes/index-proposed.html; schema stardust/eds-schema/index.json).
 * Authored rows: quote | attribution (first row = quote, last row = attribution).
 * Authored nodes are MOVED into figure > blockquote / figcaption; the "Testimonial" side label
 * and the opening-quote badge are CSS. Motion: the box fades in once on viewport entry.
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

export default function decorate(block) {
  if (block.querySelector(':scope > .testimonial-quote-box')) return;
  const box = el('figure', 'testimonial-quote-box scrolling');
  const quote = el('blockquote', 'testimonial-quote-blockquote');
  const text = el('div', 'testimonial-quote-text');
  const caption = el('figcaption', 'testimonial-quote-caption');
  const author = el('div', 'testimonial-quote-author');

  const rows = [...block.children].filter((row) => row.textContent.trim());
  rows.forEach((row, i) => {
    const target = (rows.length > 1 && i === rows.length - 1) ? author : text;
    [...row.children].forEach((cell) => target.append(...cell.childNodes));
  });

  quote.append(text);
  box.append(quote);
  if (author.childNodes.length) {
    caption.append(author);
    box.append(caption);
  }
  block.replaceChildren(box);
  revealOnEntry([box]);
}
