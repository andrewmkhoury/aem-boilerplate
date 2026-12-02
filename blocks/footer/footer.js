import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';

/*
 * Michener footer — template-slotted port of the gated prototype chrome
 * (stardust/prototypes/index-proposed.html .site-footer).
 * Authored /footer: section 1 = portal links list, section 2 = social title + icon links list,
 * section 3 = logo picture + home link, footer links list, Ontario picture + its link,
 * section 4 = copyright line.
 * @ew-exempt the back-to-top control and the link aria-labels are UI strings.
 */

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  });
  node.append(...children);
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

/** Pairs each picture with the link paragraph that follows it: the picture moves into the link. */
function linkPictures(section) {
  const out = [];
  [...section.querySelectorAll('img')].forEach((img) => {
    const picture = img.closest('picture') || img;
    const p = picture.closest('p');
    const next = p?.nextElementSibling;
    const link = next?.tagName === 'P' ? next.querySelector('a[href]') : null;
    if (!link) {
      out.push(picture);
      return;
    }
    const text = el('span', { class: 'visually-hidden' });
    text.append(...link.childNodes);
    link.append(picture, text);
    out.push(link);
  });
  return out;
}

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  const footerMeta = getMetadata('footer');
  const footerPath = footerMeta ? new URL(footerMeta, window.location).pathname : '/footer';
  const fragment = await loadFragment(footerPath);
  if (!fragment) return;
  const [portalSection, socialSection, centerSection, bottomSection] = [
    ...fragment.querySelectorAll(':scope > .section'),
  ];

  const topBtn = el(
    'button',
    {
      class: 'site-footer-top-btn scrolling no-delay',
      type: 'button',
      'aria-label': 'go back to the top of the page',
    },
  );
  topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  const portals = el('div', { class: 'site-footer-portals' });
  const portalList = portalSection?.querySelector('ul');
  if (portalList) {
    portalList.querySelectorAll('a[href]').forEach((a) => {
      a.classList.add('pill-link');
      a.setAttribute('aria-label', `go to the ${a.textContent.trim()} external link`);
    });
    portals.append(portalList);
  }

  const social = el('div', { class: 'site-footer-social' });
  if (socialSection) {
    const title = socialSection.querySelector('p');
    if (title) social.append(title);
    const list = socialSection.querySelector('ul');
    if (list) {
      list.querySelectorAll('a[href]').forEach((a) => {
        const icon = a.querySelector('.icon');
        const name = [...(icon?.classList || [])].find((c) => c.startsWith('icon-'));
        if (name) {
          a.setAttribute(
            'aria-label',
            `visit the external link to the michener ${name.slice(5)} account`,
          );
        }
      });
      social.append(list);
    }
  }
  const top = el('div', { class: 'site-footer-top scrolling no-delay' }, portals, social);

  const center = el('div', { class: 'site-footer-center scrolling no-delay' });
  if (centerSection) {
    const [logo, ontario] = linkPictures(centerSection);
    if (logo) {
      logo.classList.add('site-footer-logo');
      logo.setAttribute(
        'aria-label',
        'return back to the homepage, michener institute of education logo',
      );
      center.append(logo);
    }
    const list = centerSection.querySelector('ul');
    if (list) {
      center.append(el('nav', { class: 'footer-nav', 'aria-label': 'footer menu container' }, list));
    }
    if (ontario) {
      ontario.classList.add('site-footer-ontario');
      ontario.setAttribute(
        'aria-label',
        'go to the government of ontario website, external link, ontario logo',
      );
      center.append(ontario);
    }
  }

  const bottom = el('div', { class: 'site-footer-bottom scrolling no-delay' });
  if (bottomSection) {
    bottom.append(...bottomSection.querySelectorAll('.default-content-wrapper > *'));
  }

  const footer = el('div', { class: 'site-footer' }, topBtn, top, center, bottom);
  block.textContent = '';
  block.append(footer);
  revealOnEntry([topBtn, top, center, bottom]);
}
