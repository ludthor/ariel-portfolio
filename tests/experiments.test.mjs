import assert from 'node:assert/strict';
import test from 'node:test';
import { colony } from '../js/alife/ants.js';
import { learner } from '../js/alife/reinforcement.js';

function randomFrom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

test('changing the reward teaches three different routes that all finish at the star', () => {
  const agent = learner();
  for (const [bonus, steps, points] of [
    [0, 8, 12], [1, 8, 12], [2, 8, 12], [3, 10, 13],
    [4, 10, 14], [5, 14, 16], [6, 14, 18], [3, 10, 13], [0, 8, 12],
  ]) {
    agent.reset(bonus);
    for (let i = 0; i < 14; i++) agent.paths.forEach(agent.train);
    assert.equal(agent.tied(), bonus === 2 || bonus === 4);
    const path = agent.route();
    assert.equal(path.length, steps + 1, 'steps at +' + bonus);
    assert.equal(path.at(-1), 'star');
    assert.equal(path.filter(cell => cell === 'diamond').length, (steps === 8 ? 0 : steps === 10 ? 1 : 2));
    assert.equal(agent.score(path), points);
  }
});

test('best trail is discovered, improves, and never goes through a barrier or to stale food', () => {
  const c = colony(randomFrom(1));
  assert.equal(c.best, null);
  const run = n => { for (let i = 0; i < n; i++) c.step(.06); };
  run(120);
  const original = c.best;
  assert.equal(original.path.at(-1), c.food);
  run(60);
  assert.ok(c.best.length <= original.length);
  const wall = new Set();
  for (let y = 6; y <= 17; y++) c.block(y * 45 + 22, wall);
  assert.equal(c.best, null);
  run(250);
  assert.ok(c.best.path.every(cell => !wall.has(cell)));
  c.remove(wall);
  assert.equal(c.walls.size, 0);
  c.moveFood(20 * 45 + 31);
  assert.equal(c.best, null);
  run(200);
  assert.equal(c.best.path.at(-1), c.food);
  c.clear();
  assert.equal(c.best, null);
  assert.ok(c.trails.every(level => level === 0));
});

test('overlapping strokes can be removed separately or undone in reverse order', () => {
  const c = colony(randomFrom(1));
  const first = new Set(), second = new Set();
  c.block(10, first);
  c.block(11, first);
  c.block(11, second);
  c.block(12, second);
  c.remove(first);
  assert.deepEqual([...c.walls], [11, 12]);
  c.remove();
  assert.equal(c.walls.size, 0);
});
