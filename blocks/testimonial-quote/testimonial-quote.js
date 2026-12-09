import decorate from '../quote/quote.js';

export default function decorateAlias(block) {
  block.classList.add('quote');
  decorate(block);
}
