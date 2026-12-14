import { decorate as decorateSiteSearch } from '../site-search/site-search.js';

export async function decorate(block, hooks = {}) {
  block.classList.add('site-search');
  return decorateSiteSearch(block, hooks);
}

export default decorate;
