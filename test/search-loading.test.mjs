import test from 'node:test';
import assert from 'node:assert/strict';
import { renderLoading } from '../blocks/faceted-listings/ui.js';

function createFakeContainer() {
  return {
    dataset: {},
    innerHTML: '',
  };
}

test('renderLoading renders card skeleton placeholders by default', () => {
  const container = createFakeContainer();
  renderLoading(container, { view: 'card', count: 6 });
  assert.equal(container.dataset.view, 'card');
  const matches = container.innerHTML.match(/faceted-listings-card faceted-listings-skeleton/g) || [];
  assert.equal(matches.length, 6);
  assert.match(container.innerHTML, /aria-hidden="true"/);
});

test('renderLoading renders list skeleton placeholders when view is list', () => {
  const container = createFakeContainer();
  renderLoading(container, { view: 'list', count: 4 });
  assert.equal(container.dataset.view, 'list');
  const matches = container.innerHTML.match(/faceted-listings-item faceted-listings-skeleton/g) || [];
  assert.equal(matches.length, 4);
});
