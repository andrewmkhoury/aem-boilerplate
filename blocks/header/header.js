import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';

/*
 * Michener header — template-slotted port of the gated prototype chrome
 * (stardust/prototypes/index-proposed.html .site-header).
 * Authored /nav: section 1 = logo picture + home link, section 2 = primary nav list
 * (nested lists = sub menus), section 3 = utility links list.
 * @ew-exempt the skip link, control labels and the search placeholder are UI strings,
 * not authored content.
 */

const SEARCH_PATH = '/search';
const SIZES = ['small', 'regular', 'large'];

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  });
  node.append(...children);
  return node;
}

function searchIcon() {
  const base = window.hlx?.codeBasePath || '';
  return el('img', {
    src: `${base}/icons/search.svg`, alt: '', width: 23, height: 23, loading: 'lazy',
  });
}

/** Moves a picture into the authored link (the link keeps its text, visually hidden). */
function buildLogoLink(section, cls, label) {
  if (!section) return null;
  const picture = section.querySelector('picture') || section.querySelector('img');
  const link = section.querySelector('a[href]');
  if (!link) return picture;
  const text = el('span', { class: 'visually-hidden' });
  text.append(...link.childNodes);
  link.className = cls;
  link.setAttribute('aria-label', label);
  if (picture) link.append(picture);
  link.append(text);
  const img = link.querySelector('img');
  if (img) {
    img.loading = 'eager';
    img.setAttribute('fetchpriority', 'high');
  }
  return link;
}

/** Normalises the delivered `<li><p><a>` shape back to `<li><a>`. */
function unwrapListParagraphs(list) {
  list.querySelectorAll('li > p').forEach((p) => {
    p.replaceWith(...p.childNodes);
  });
}

function buildPrimaryNav(section) {
  const nav = el('nav', { class: 'primary-nav', 'aria-label': 'header menu container' });
  const list = section?.querySelector('ul');
  if (!list) return nav;
  unwrapListParagraphs(list);
  list.classList.add('primary-nav-list');
  [...list.children].forEach((li) => {
    li.classList.add('primary-nav-item');
    const link = li.querySelector(':scope > a');
    if (link) link.dataset.text = link.textContent;
    const sub = li.querySelector(':scope > ul');
    if (sub) {
      li.classList.add('primary-nav-item-parent');
      sub.classList.add('primary-nav-sub');
    }
  });
  nav.append(list);
  return nav;
}

function readSizeCookie() {
  const hit = document.cookie.split(';').map((c) => c.split('=')).find(([k]) => k.trim() === 'fontSize');
  return hit && SIZES.includes(hit[1]) ? hit[1] : null;
}

function buildTextSize() {
  const wrap = el('div', { class: 'text-size' });
  const root = document.documentElement;
  const buttons = SIZES.map((size) => el('button', {
    class: `text-size-btn text-size-btn-${size}`,
    type: 'button',
    'data-size': size,
    'aria-label': `${size} text size toggle`,
  }, 'A'));
  const apply = (size) => {
    root.setAttribute('data-size', size);
    buttons.forEach((b) => {
      const on = b.dataset.size === size;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on);
    });
  };
  buttons.forEach((b) => b.addEventListener('click', () => {
    apply(b.dataset.size);
    document.cookie = `fontSize=${b.dataset.size}; expires=Fri, 31 Dec 9999 23:59:59 GMT; path=/`;
  }));
  wrap.append(...buttons);
  apply(readSizeCookie() || 'regular');
  return wrap;
}

function buildSearch(linksBar) {
  const search = el('div', { class: 'site-search' });
  const open = el(
    'button',
    {
      class: 'site-search-open', type: 'button', 'aria-label': 'open the site search', 'aria-expanded': 'false',
    },
    el('span', { class: 'site-search-corner', 'aria-hidden': 'true' }),
    searchIcon(),
  );
  const input = el('input', {
    class: 'site-search-input', type: 'text', id: 'search', name: 'q', placeholder: 'Search',
  });
  const label = el('label', { for: 'search', hidden: '' }, 'Search');
  const submit = el(
    'button',
    { class: 'site-search-submit', type: 'submit', 'aria-label': 'submit the keyword site search' },
    searchIcon(),
  );
  const close = el(
    'button',
    { class: 'site-search-close', type: 'button', 'aria-label': 'close the site search' },
  );
  const form = el('form', {
    class: 'site-search-form', action: SEARCH_PATH, method: 'get', role: 'search',
  }, label, input, submit, close);
  search.append(open, form);

  const setSearch = (on) => {
    search.classList.toggle('is-active', on);
    open.setAttribute('aria-expanded', on);
    linksBar.classList.toggle('is-hidden', on);
  };
  open.addEventListener('click', (e) => {
    e.stopPropagation();
    setSearch(!search.classList.contains('is-active'));
  });
  close.addEventListener('click', (e) => {
    e.preventDefault();
    setSearch(false);
  });
  document.addEventListener('click', (e) => {
    if (search.classList.contains('is-active') && !search.contains(e.target)) setSearch(false);
  });
  return search;
}

/**
 * loads and decorates the header
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : '/nav';
  const fragment = await loadFragment(navPath);
  if (!fragment) return;
  const sections = [...fragment.querySelectorAll(':scope > .section')];
  const [brandSection, navSection, utilitySection] = sections;

  const main = document.querySelector('main');
  if (main && !main.id) main.id = 'main';
  const skip = el('a', { class: 'skip-link', href: '#main' }, 'Skip to Main Content');

  const brand = el('div', { class: 'site-header-brand' });
  const logo = buildLogoLink(
    brandSection,
    'site-header-logo',
    'return back to the homepage, michener institute of education logo',
  );
  if (logo) brand.append(logo);

  const burger = el(
    'button',
    {
      class: 'site-header-burger',
      type: 'button',
      'aria-label': 'toggle the mobile menu open and close',
      'aria-expanded': 'false',
    },
    el('span'),
    el('span'),
    el('span'),
  );

  const utilityNav = el('nav', { class: 'utility-nav', 'aria-label': 'header menu container' });
  const utilityList = utilitySection?.querySelector('ul');
  if (utilityList) {
    unwrapListParagraphs(utilityList);
    utilityList.classList.add('utility-nav-list');
    utilityNav.append(utilityList);
  }
  const linksBar = el('div', { class: 'utility-bar-links' }, utilityNav, buildTextSize());
  const utilityBar = el('div', { class: 'utility-bar' }, linksBar, buildSearch(linksBar));

  const menus = el('div', { class: 'site-header-menus' }, buildPrimaryNav(navSection), utilityBar);
  burger.addEventListener('click', () => {
    const on = !burger.classList.contains('is-active');
    burger.classList.toggle('is-active', on);
    menus.classList.toggle('is-active', on);
    burger.setAttribute('aria-expanded', on);
  });

  const bar = el('div', { class: 'site-header-bar' }, burger, menus);
  const header = el(
    'div',
    { class: 'site-header' },
    el('span', { class: 'site-header-corner', 'aria-hidden': 'true' }),
    brand,
    bar,
  );

  block.textContent = '';
  block.append(skip, header);
}
