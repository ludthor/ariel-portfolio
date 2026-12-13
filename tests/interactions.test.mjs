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

test('each locale supplies localized simulation controls and both interaction modes', async () => {
  for (const [file, hint] of [
    ['index.html', 'Press and drag to add cells.'],
    ['es/index.html', 'Pulsa y arrastra para añadir células.'],
    ['ca/index.html', 'Prem i arrossega per afegir cèl·lules.'],
  ]) {
    const html = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    assert.match(html, /id="alife-toggle"[^>]+data-pause="[^"]+" data-play="([^"]+)"[^>]*>\1<\/button>/);
    assert.match(html, /class="hero-art-note" data-move="[^"]+"/);
    assert.ok(html.includes('data-draw="' + hint + '" data-ready="'));
  }
});

test('returning home keeps language links on the hero while scrolling past Work', () => {
  const sections = { '#hero': { id: 'hero' }, '#work': { id: 'work' } };
  const makeLink = href => ({
    getAttribute: () => href,
    addEventListener(event, handler) { this[event] = handler; },
    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { delete this[name]; },
  });
  const home = makeLink('#hero');
  const work = makeLink('#work');
  const language = makeLink('/ca/');
  language.dataset = { basePath: '/ca/' };
  const document = {
    querySelector: key => sections[key],
    querySelectorAll: key => key === '[data-language-link]' ? [language]
      : [key.includes('.wordmark') && home, key.includes('.nav-link') && work].filter(Boolean),
    getElementById: () => null,
    addEventListener() {},
  };
  let intersect;
  const observed = [];
  class IntersectionObserver {
    constructor(callback) { intersect = callback; }
    observe(section) { observed.push(section); }
  }
  const window = {
    location: { hash: '' }, IntersectionObserver, matchMedia: () => ({}),
    addEventListener() {}, clearTimeout() {}, setTimeout() {},
  };
  vm.runInNewContext(script, { document, window, IntersectionObserver });
  const show = hash => intersect([{ target: sections[hash], isIntersecting: true }]);
  assert.ok(observed.includes(sections['#hero']));
  home.click();
  show('#work');
  assert.equal(language.href, '/ca/#hero');
  show('#hero');
  assert.equal(work['aria-current'], undefined);
  assert.equal(language.href, '/ca/#hero');
});

test('the hero Work link participates in language destination tracking', () => {
  const handlers = {};
  const work = {
    getAttribute: () => '#work',
    addEventListener(event, handler) { handlers[event] = handler; },
  };
  const language = {
    dataset: { basePath: '/es/' },
    setAttribute(name, value) { this[name] = value; },
    addEventListener() {},
  };
  const document = {
    querySelector: () => null,
    querySelectorAll: selector => selector === '[data-language-link]' ? [language]
      : selector.includes('.hero-actions') ? [work] : [],
    addEventListener() {}, getElementById() {},
  };
  const window = { location: { hash: '' }, matchMedia: () => ({}), clearTimeout() {}, setTimeout() {}, addEventListener() {} };
  vm.runInNewContext(script, { document, window });
  handlers.click();
  assert.equal(language.href, '/es/#work');
});
