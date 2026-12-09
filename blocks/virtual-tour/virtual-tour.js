import { createOptimizedPicture } from '../../scripts/aem.js';

export default function decorate(block) {
  const rows = [...block.children];
  const media = rows[0]?.querySelector('picture');
  const link = rows[0]?.querySelector('a[href]') || block.querySelector('a[href]');
  const content = document.createElement('div');
  content.className = 'virtual-tour-content';
  rows.forEach((row) => {
    if (row === rows[0] && (media || link)) return;
    content.append(...row.children);
  });
  if (link && !content.contains(link)) content.append(link);
  const picture = media ? createOptimizedPicture(media.querySelector('img').src, media.querySelector('img').alt, false, [{ width: '1200' }]) : null;
  block.replaceChildren(...(picture ? [picture] : []), content);
}
