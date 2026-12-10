import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const script = await readFile(new URL('../js/main.js', import.meta.url), 'utf8');

test('mobile menu isolates the page, wraps focus both ways and restores focus on Escape', () => {
  const handlers = {};
  const main = {};
  const toggle = {
    addEventListener: (_, fn) => { handlers.open = fn; },
    setAttribute: (_, value) => { toggle.expanded = value; },
    getAttribute: () => toggle.expanded,
    focus: () => { document.activeElement = toggle; },
  };
  const last = {
    dataset: {}, addEventListener() {},
    focus: () => { document.activeElement = last; },
  };
  const classes = { toggle() {} };
  const document = {
    body: { classList: classes },
    querySelector: key => ({ '.nav-toggle': toggle, '.nav': { classList: classes }, main })[key],
    querySelectorAll: key => key === '[data-language-link]' ? [last] : [],
    getElementById: () => null,
    addEventListener: (key, fn) => { handlers[key] = fn; },
  };
  const window = { location: { hash: '' }, matchMedia: () => ({}), clearTimeout() {}, addEventListener() {} };
  vm.runInNewContext(script, { document, window });
  handlers.open();
  assert.equal(main.inert, true);
  last.focus();
  function tab(shiftKey) {
    let prevented = false;
    handlers.keydown({ key: 'Tab', shiftKey, preventDefault() { prevented = true; } });
    assert.ok(prevented);
  }
  tab(false);
  assert.equal(document.activeElement, toggle);
  tab(true);
  assert.equal(document.activeElement, last);
  handlers.keydown({ key: 'Escape' });
  assert.equal(main.inert, false);
  assert.equal(toggle.expanded, 'false');
  assert.equal(document.activeElement, toggle);
});

test('each locale starts without a visible hint and supplies both interaction modes', async () => {
  for (const [file, hint] of [
    ['index.html', 'Press and drag to add cells.'],
    ['es/index.html', 'Pulsa y arrastra para añadir células.'],
    ['ca/index.html', 'Prem i arrossega per afegir cèl·lules.'],
  ]) {
    const html = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    assert.match(html, /class="hero-art-note" data-move="[^"]+"/);
    assert.ok(html.includes('data-draw="' + hint + '"></span>'));
  }
});
