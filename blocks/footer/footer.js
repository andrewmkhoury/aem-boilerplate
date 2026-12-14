/**
 * Footer: brand column (logo + tagline) and a meta column (links + legal line).
 * Content comes from the footer fragment (footer.plain.html):
 *   section 1: brand (image paragraph, then text)
 *   section 2: meta (links and copyright)
 */

/**
 * Fetches the footer fragment: /content first (local preview), then the site root (DA/EDS).
 * @returns {Promise<{html: string, base: string}|null>}
 */
async function fetchFooter() {
  let resp = await fetch('/content/footer.plain.html');
  if (!resp.ok) resp = await fetch('/footer.plain.html');
  if (!resp.ok) return null;
  return { html: await resp.text(), base: resp.url };
}

/** Smooth-scrolls in-page links (e.g. "Back to top") instead of jumping. */
function handleAnchorClick(e) {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  const id = link.getAttribute('href').slice(1);
  const target = id ? document.getElementById(id) : null;
  if (id && !target) return;
  e.preventDefault();
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const top = target ? target.getBoundingClientRect().top + window.scrollY : 0;
  window.scrollTo({ top: Math.max(top, 0), behavior: smooth ? 'smooth' : 'auto' });
  window.history.replaceState(null, '', `#${id}`);
}

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  const fragment = await fetchFooter();
  block.textContent = '';
  if (!fragment) return;

  const source = document.createElement('div');
  source.innerHTML = fragment.html;
  // Resolve relative image paths against the fragment's own URL
  source.querySelectorAll('img[src]').forEach((img) => {
    img.src = new URL(img.getAttribute('src'), fragment.base).href;
    img.loading = 'lazy';
  });

  source.querySelectorAll('a').forEach((link) => {
    const label = link.textContent.trim();
    if (label && !link.getAttribute('aria-label')) link.setAttribute('aria-label', label);
  });

  const inner = document.createElement('div');
  inner.className = 'footer-inner';

  const [brandSection, metaSection] = source.querySelectorAll(':scope > div');

  if (brandSection) {
    const brand = document.createElement('div');
    brand.className = 'footer-brand';
    [...brandSection.children].forEach((p) => {
      p.classList.add(p.querySelector('img') ? 'footer-brand-logo' : 'footer-brand-text');
      brand.append(p);
    });
    inner.append(brand);
  }

  if (metaSection) {
    const meta = document.createElement('div');
    meta.className = 'footer-meta';
    [...metaSection.children].forEach((p) => {
      p.classList.add(p.querySelector('a') ? 'footer-meta-links' : 'footer-meta-legal');
      meta.append(p);
    });
    inner.append(meta);
  }

  const SOCIAL_SVGS = {
    facebook: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.8v3h2.4V21h3.3z"/></svg>',
    instagram: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    x: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M18.2 3H21l-6.1 7 7.2 11h-5.6l-4.4-6.7L6.2 21H3.4l6.5-7.5L3 3h5.7l4 6.1L18.2 3zm-1 16.2h1.5L7.9 4.7H6.3l10.9 14.5z"/></svg>',
    linkedin: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 8.5A1.7 1.7 0 1 1 6.5 5a1.7 1.7 0 0 1 0 3.5zM5 10h3v9.5H5V10zm5 0h2.9v1.3h.1c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.7 2 3.7 4.7v5.1h-3v-4.5c0-1.1 0-2.5-1.5-2.5s-1.8 1.2-1.8 2.4v4.6H10V10z"/></svg>',
    youtube: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4a2.5 2.5 0 0 0-1.8 1.8A26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8c1.6.4 7.8.4 7.8.4s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3L10 15z"/></svg>',
  };

  inner.querySelectorAll('a').forEach((link) => {
    const icon = link.querySelector('[class*="icon-"]');
    const platform = [...(icon?.classList || [])].find((name) => name.startsWith('icon-'))?.slice(5);
    if (icon && platform && !icon.children.length && SOCIAL_SVGS[platform]) {
      icon.innerHTML = SOCIAL_SVGS[platform];
    }
    if (link.getAttribute('aria-label') || link.textContent.trim()) return;
    const label = platform || new URL(link.href).hostname.replace(/^www\./, '').split('.')[0];
    link.setAttribute('aria-label', label.charAt(0).toUpperCase() + label.slice(1));
  });

  inner.addEventListener('click', handleAnchorClick);
  block.append(inner);
}
