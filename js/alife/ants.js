import { dot, experiment } from './lab.js';

const cols = 45, rows = 25;
const nest = 12 * cols + 4;
const source = 8 * cols + 39;
const count = cols * rows;
const col = i => i % cols;
const row = i => Math.floor(i / cols);
const distance = (a, b) => Math.hypot(col(a) - col(b), row(a) - row(b));
const neighbors = Array.from({ length: count }, (_, i) =>
  [-cols - 1, -cols, -cols + 1, -1, 1, cols - 1, cols, cols + 1]
    .map(d => i + d).filter(j => j >= 0 && j < count && distance(i, j) < 2));

// An ant samples nearby edges. Only completed trips reinforce a trail, and
// shorter trips leave more pheromone. Returning ants retrace their own route.
export function colony(random = Math.random) {
  const trails = new Float32Array(count);
  const walls = new Set();
  const barriers = [];
  let best = null;
  const ants = Array.from({ length: 170 }, () => ({
    path: [nest], from: nest, to: nest, progress: random(), speed: 6 + random() * 6,
    offset: random() - .5, carrying: false,
  }));
  let food = source, halfLife = 4;
  const scent = new Float32Array(count);
  function restart(ant) {
    ant.path = [nest];
    ant.from = ant.to = nest;
    ant.carrying = false;
  }
  function moveFood(cell) {
    if (cell < 0 || cell >= count || walls.has(cell) || distance(nest, cell) < 3) return;
    if (food !== cell) best = null;
    food = cell;
    for (let i = 0; i < count; i++) scent[i] = distance(i, food);
  }
  function passable(path) {
    return path.every((cell, i) => !i || canWalk(path[i - 1], cell));
  }
  // Each drag is one removable barrier, including when two strokes overlap.
  function block(cell, stroke) {
    if (cell < 0 || cell >= count || distance(cell, nest) < 2 || distance(cell, food) < 2) return;
    if (!stroke.size) barriers.push(stroke);
    stroke.add(cell);
    walls.add(cell);
    if (best && !passable(best.path)) best = null;
    trails[cell] = 0;
  }
  function remove(stroke = barriers.at(-1)) {
    if (!stroke) return;
    barriers.splice(barriers.indexOf(stroke), 1);
    for (const cell of stroke) {
      if (!barriers.some(other => other.has(cell))) walls.delete(cell);
    }
  }
  function clear() {
    barriers.length = 0;
    best = null;
    walls.clear();
    trails.fill(0);
    for (const ant of ants) restart(ant);
  }
  function canWalk(a, b) {
    return !walls.has(b) && (col(a) === col(b) || row(a) === row(b) ||
      (!walls.has(row(a) * cols + col(b)) && !walls.has(row(b) * cols + col(a))));
  }
  function advance(ant) {
    const here = ant.to;
    ant.from = here;
    if (ant.carrying) {
      if (here === nest) ant.carrying = false;
      else {
        const previous = ant.path[ant.path.length - 2];
        if (!canWalk(here, previous)) return restart(ant);
        ant.path.pop();
        ant.to = previous;
        return;
      }
    }
    if (here === food) {
      // A wall might have appeared behind this scout during its trip.
      if (!passable(ant.path)) return restart(ant);
      ant.carrying = true;
      const length = ant.path.reduce((total, cell, i, path) =>
        i ? total + distance(path[i - 1], cell) : 0, 0);
      if (!best || length < best.length - 1e-6) best = { length, path: ant.path.slice() };
      const amount = 6 / length;
      for (const cell of ant.path) {
        if (!walls.has(cell)) trails[cell] = Math.min(10, trails[cell] + amount);
      }
      ant.path.pop();
      ant.to = ant.path.at(-1);
      return;
    }
    if (ant.path.length > 150) return restart(ant);
    let sum = 0, next;
    // Weighted reservoir sampling avoids allocating a list on every step.
    for (const cell of neighbors[here]) {
      if (!canWalk(here, cell)) continue;
      const visited = ant.path.includes(cell);
      const bias = Math.exp((scent[here] - scent[cell]) * 1.25);
      const weight = bias * (1 + trails[cell] * 2.5) * (visited ? .025 : 1);
      sum += weight;
      if (random() * sum < weight) next = cell;
    }
    if (next === undefined) return restart(ant);
    const loop = ant.path.indexOf(next);
    if (loop < 0) ant.path.push(next);
    else ant.path.length = loop + 1;
    ant.to = next;
  }
  function step(dt) {
    const decay = 2 ** (-dt / halfLife);
    for (let i = 0; i < count; i++) trails[i] *= decay;
    for (const ant of ants) {
      if (!canWalk(ant.from, ant.to) || walls.has(ant.from)) restart(ant);
      ant.progress += dt * ant.speed;
      while (ant.progress >= 1) {
        ant.progress--;
        advance(ant);
      }
    }
  }
  moveFood(source);
  return { ants, walls, barriers, trails, clear, step, block, remove, moveFood,
    get food() { return food; }, get best() { return best; },
    set halfLife(seconds) { halfLife = seconds; } };
}

function create({ canvas, controls, listen, paint }) {
  const world = colony();
  const memory = controls.querySelector('input');
  const duration = controls.querySelector('output');
  function setMemory() {
    world.halfLife = Number(memory.value);
    duration.value = memory.value + ' s';
  }
  setMemory();
  listen(memory, 'input', setMemory);
  const add = controls.querySelector('.barrier');
  const undo = controls.querySelector('.undo');
  const legend = controls.querySelector('.trail-key');
  const locations = [22, 14, 30];
  function availableColumn() {
    return locations.find(x => !world.barriers.some(b => b.column === x));
  }
  listen(undo, 'click', () => { world.remove(); paint(); });
  listen(add, 'click', () => {
    const stroke = new Set();
    stroke.column = availableColumn();
    for (let y = 6; y <= 17; y++) world.block(y * cols + stroke.column, stroke);
    paint();
  });
  listen(controls.querySelector('.reset'), 'click', () => {
    world.clear();
    world.moveFood(source);
    memory.value = memory.defaultValue;
    setMemory();
    paint();
  });
  // Start with scouts already in the field.
  for (let i = 0; i < 36; i++) world.step(.08);
  const position = e => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / rect.width * cols);
    const y = Math.floor((e.clientY - rect.top) / rect.height * rows);
    return x < 0 || x >= cols || y < 0 || y >= rows ? null : y * cols + x;
  };
  let start, last, stroke;
  listen(canvas, 'pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    start = last = position(e);
    stroke = new Set();
  });
  listen(canvas, 'pointermove', e => {
    if (start == null || !e.isPrimary) return;
    const end = position(e);
    if (end == null || end === last) return;
    const n = Math.ceil(distance(last, end));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(col(last) + (col(end) - col(last)) * i / n);
      const y = Math.round(row(last) + (row(end) - row(last)) * i / n);
      world.block(y * cols + x, stroke);
    }
    last = end;
  });
  listen(canvas, 'pointerup', e => {
    if (!e.isPrimary) return;
    if (start != null && !stroke.size) {
      const wall = world.barriers.findLast(b => b.has(start));
      if (wall) world.remove(wall);
      else world.moveFood(start);
    }
    start = null;
  });
  listen(canvas, 'lostpointercapture', () => { start = null; });
  listen(controls.querySelector('.food'), 'click', () => {
    const sites = [source, 20 * cols + 31, 3 * cols + 21, 17 * cols + 40];
    const site = (sites.indexOf(world.food) + 1) % sites.length;
    const next = sites.slice(site).concat(sites.slice(0, site)).find(cell => !world.walls.has(cell));
    if (next != null) world.moveFood(next);
    paint();
  });

  // Give each trail a soft edge without per-frame canvas shadow filters.
  const ink = document.createElement('canvas');
  ink.width = ink.height = 64;
  const brush = ink.getContext('2d');
  const glow = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#4dfac2a0');
  glow.addColorStop(1, '#4dfac200');
  dot(brush, 32, 32, 32, glow);
  function draw(ctx, w, h) {
    const dx = w / cols, dy = h / rows, size = Math.min(dx, dy);
    const message = world.best ? legend.dataset.found : legend.dataset.searching;
    if (legend.textContent !== message) {
      legend.textContent = message;
      legend.classList.toggle('found', !!world.best);
    }
    const full = availableColumn() == null;
    if (add.disabled !== full) add.disabled = full;
    if (undo.disabled !== !world.barriers.length) undo.disabled = !world.barriers.length;
    const x = i => (col(i) + .5) * dx;
    const y = i => (row(i) + .5) * dy;
    for (let i = 0; i < count; i++) {
      if (world.trails[i] < .05) continue;
      ctx.globalAlpha = .5 * (world.trails[i] / 10) ** .85;
      ctx.drawImage(ink, x(i) - dx * 1.6, y(i) - dy * 1.6, dx * 3.2, dy * 3.2);
    }
    ctx.globalAlpha = 1;
    for (const i of world.walls) {
      ctx.fillStyle = '#73958a';
      ctx.fillRect(x(i) - dx / 2, y(i) - dy / 2, dx + .5, dy + .5);
      dot(ctx, x(i), y(i), size * .14, '#254940');
    }
    if (world.best) {
      ctx.save();
      ctx.beginPath();
      for (const cell of world.best.path) ctx.lineTo(x(cell), y(cell));
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(3, size * .29);
      ctx.strokeStyle = '#14372998';
      ctx.stroke();
      ctx.lineWidth = Math.max(1.6, size * .11);
      ctx.strokeStyle = '#ffdb91';
      ctx.stroke();
      ctx.restore();
    }
    for (const ant of world.ants) {
      const {from, to, progress: t, offset} = ant;
      const vx = x(to) - x(from), vy = y(to) - y(from);
      const px = x(from) + vx * t - offset * dx * .7;
      const py = y(from) + vy * t + offset * dy * .7;
      const angle = Math.atan2(vy, vx);
      const r = Math.max(1.3, size * .145);
      const color = ant.carrying ? '#ffd086' : '#9df8e3';
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.lineWidth = r * .27;
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (const side of [-1, 1]) {
        for (const leg of [-1, 0, 1]) {
          ctx.moveTo(leg * r * .6, 0);
          ctx.lineTo(leg * r * 1.55, side * r * 1.48);
        }
      }
      ctx.stroke();
      dot(ctx, -r, 0, r * .95, color);
      dot(ctx, .25 * r, 0, r * .56, color);
      dot(ctx, 1.25 * r, 0, r * .7, color);
      if (ant.carrying) dot(ctx, 2.45 * r, 0, r * .65, '#fff0c4');
      ctx.restore();
    }
    for (const [site, color] of [[nest, '#99f9db'], [world.food, '#ffc486']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = size * .08;
      ctx.beginPath();
      ctx.arc(x(site), y(site), size * 1.35, 0, 2 * Math.PI);
      ctx.stroke();
      dot(ctx, x(site), y(site), size, '#092f29');
      if (site === nest) {
        for (const r of [.32, .64, .93]) {
          ctx.beginPath();
          ctx.arc(x(site), y(site), size * r, 0, 2 * Math.PI);
          ctx.stroke();
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          dot(ctx, x(site) + Math.cos(a) * size * .62, y(site) + Math.sin(a) * size * .62, size * .27, color);
        }
        dot(ctx, x(site), y(site), size * .32, color);
      }
    }
  }
  return { step: world.step, draw };
}

export const { init, pause, resume, destroy } = experiment(create);
