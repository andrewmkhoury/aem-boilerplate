// Michener home prototype — minimal behaviour layer (only what fired on the live page).
(() => {
  // Scroll-entrance: the live page adds `animate__animated animate__fadeIn` once an element enters the viewport.
  const targets = document.querySelectorAll('[data-reveal]');
  const reveal = (el) => { el.classList.remove('scrolling'); el.classList.add('animate__animated', 'animate__fadeIn'); };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { reveal(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0 });
    targets.forEach((el) => io.observe(el));
  } else {
    targets.forEach(reveal);
  }

  // Text size: the A buttons set html[data-size] and a persistent fontSize cookie, restored on load (as live).
  const sizeBtns = [...document.querySelectorAll('.text-size__btn')];
  const html = document.documentElement;
  const applySize = (size) => {
    html.setAttribute('data-size', size);
    sizeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.size === size));
  };
  sizeBtns.forEach((b) => b.addEventListener('click', () => {
    applySize(b.dataset.size);
    document.cookie = `fontSize=${b.dataset.size}; expires=Fri, 31 Dec 9999 23:59:59 GMT; path=/`;
  }));
  const saved = document.cookie.split(';').map((c) => c.split('=')).find(([k]) => k.trim() === 'fontSize');
  if (saved && saved[1]) applySize(saved[1]);

  // Mobile drawer: the burger toggles the menu (live: `active` on the button and the menu container).
  const burger = document.querySelector('.site-header__burger');
  const menus = document.querySelector('.site-header__menus');
  if (burger && menus) {
    burger.addEventListener('click', () => {
      burger.classList.toggle('is-active');
      menus.classList.toggle('is-active');
    });
  }

  // Desktop search: the trigger opens the form and hides the utility links; the close button, the
  // trigger again or a click outside closes it (Escape does not, as on live).
  const search = document.querySelector('.site-search');
  const links = document.querySelector('.utility-bar__links');
  const open = document.querySelector('.site-search__open');
  const close = document.querySelector('.site-search__close');
  const setSearch = (on) => {
    search.classList.toggle('is-active', on);
    if (links) links.classList.toggle('is-hidden', on);
  };
  if (search && open) {
    open.addEventListener('click', (e) => { e.stopPropagation(); setSearch(!search.classList.contains('is-active')); });
    if (close) close.addEventListener('click', (e) => { e.preventDefault(); setSearch(false); });
    document.addEventListener('click', (e) => {
      if (search.classList.contains('is-active') && !search.contains(e.target)) setSearch(false);
    });
  }

  const top = document.querySelector('.site-footer__top-btn');
  if (top) top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
})();
