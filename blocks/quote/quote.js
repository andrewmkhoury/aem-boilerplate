export default function decorate(block) {
  const [quoteRow, attrRow] = [...block.children];
  const bq = document.createElement('blockquote');
  if (quoteRow) bq.append(...quoteRow.children);
  const attr = document.createElement('div');
  attr.className = 'quote-attribution';
  if (attrRow) attr.append(...attrRow.children);
  block.replaceChildren(bq, attr);
}
