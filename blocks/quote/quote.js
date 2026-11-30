export default function decorate(block) {
  const [quoteRow, attributionRow] = [...block.children];
  const blockquote = document.createElement('blockquote');
  if (quoteRow) blockquote.append(...quoteRow.childNodes);
  block.replaceChildren(blockquote);

  if (attributionRow) {
    const attr = document.createElement('p');
    attr.className = 'quote-attribution';
    attr.append(...attributionRow.childNodes);
    block.append(attr);
  }
}
