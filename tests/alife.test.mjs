import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout } from 'node:timers/promises';

test('reduced motion waits for Play, switching keeps one animation loop, and Pause preserves the frame', async (t) => {
  const motion = Object.assign(new EventTarget(), { matches: true });
  const toggle = Object.assign(new EventTarget(), { dataset: { play: 'Play', pause: 'Pause' } });
  const select = Object.assign(new EventTarget(), { options: Array(3), value: 'boids' });
  const note = { dataset: { ready: 'Ready', move: 'Move', pattern: 'Seed', draw: 'Draw' } };
  const label = { dataset: { running: 'Running', paused: 'Paused' } };
  let paints = 0;
  const context = {
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() { paints++; },
    clearRect() { paints++; },
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {},
  };
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 240, clientHeight: 180, style: {}, getContext: () => context,
  });
  const ants = {};
  const elements = { 'alife-bg': canvas, 'alife-toggle': toggle, 'alife-select': select, 'alife-label': label, 'ants-tools': ants };
  const frames = new Map();
  let id = 0;
  let intersection;
  class IntersectionObserver {
    constructor(callback) { intersection = callback; }
    observe(target) { assert.equal(target, canvas); }
  }
  const inView = isIntersecting => intersection([{ isIntersecting }]);
  const globals = {
    IntersectionObserver,
    document: { getElementById: key => elements[key], querySelector: key => key === '.hero-art-note' ? note : null },
    window: Object.assign(new EventTarget(), { matchMedia: () => motion, IntersectionObserver }),
    requestAnimationFrame(fn) { frames.set(++id, fn); return id; },
    cancelAnimationFrame(key) { frames.delete(key); },
  };
  Object.assign(globalThis, globals);
  t.after(() => { for (const key of Object.keys(globals)) delete globalThis[key]; });
  await import('../js/alife/loader.js');
  assert.equal(note.textContent, 'Ready');
  assert.equal(frames.size, 0);
  const click = () => toggle.dispatchEvent(new Event('click'));
  click();
  for (const key of ['boids', 'reactionDiffusion', 'gameOfLife']) {
    select.value = key;
    select.dispatchEvent(new Event('change'));
    for (let i = 0; i < 200 && !frames.size; i++) await setTimeout(5);
    assert.equal(frames.size, 1, key);
    assert.equal(note.textContent, { boids: 'Move', reactionDiffusion: 'Seed', gameOfLife: 'Draw' }[key]);
    inView(false);
    assert.equal(frames.size, 0);
    inView(true);
    assert.equal(frames.size, 1);
    const before = paints;
    const [[handle, draw]] = frames;
    frames.delete(handle);
    draw(1000);
    assert.ok(paints > before);
    click();
    assert.equal(frames.size, 0);
    assert.equal(label.textContent, 'Paused');
    inView(false);
    inView(true);
    assert.equal(frames.size, 0, 'returning to the hero respects manual pause');
    click();
    assert.equal(frames.size, 1);
  }
  select.value = 'ants';
  select.dispatchEvent(new Event('change'));
  const disabledWhileLoading = ants.disabled;
  // Pausing before the import resolves must also cancel initialization.
  motion.dispatchEvent(new Event('change'));
  assert.equal(ants.hidden, false);
  assert.equal(disabledWhileLoading, true, 'the first click must wait for the experiment to load');
  assert.equal(ants.disabled, true);
  assert.equal(frames.size, 0);
});
