import decorate from '../cards/cards.js';

export default function decorateAlias(block) {
  block.classList.add('cards', 'news', 'spotlight');
  decorate(block);
}
