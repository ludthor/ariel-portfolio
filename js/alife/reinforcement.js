import { dot, experiment } from './lab.js';

const starReward = 20;
function trail(steps, diamonds) {
  const path = Array(steps + 1).fill('step');
  path[0] = 'start';
  path[steps] = 'star';
  for (const i of diamonds) path[i] = 'diamond';
  return path;
}

// One-way trails share a start and a terminal star. The only choice is at
// the fork. Shorter trails come first so equal returns favor fewer steps.
const paths = [trail(8, []), trail(10, [5]), trail(14, [5, 9])];
const rounds = Math.max(...paths.map(p => p.length - 1));

// Each segment is one unit long. The upper trail climbs at 60 degrees
// and the lower one drops straight down before turning toward the star.
const tracks = paths.map((path, index) => path.map((_, i) => {
  const end = path.length - 1;
  const side = Math.min(i, end - i);
  const sign = i < end / 2 ? -1 : 1;
  if (index === 1) return [sign * (4 - side + Math.min(side, 2) / 2), -Math.min(side, 2) * Math.sqrt(3) / 2];
  if (index === 2) return [sign * Math.min(4, 7 - side), Math.min(side, 3)];
  return [i - 4, 0];
}));

export function learner() {
  const values = paths.map(path => new Float64Array(path.length));
  let bonus = 0;
  const reward = cell => (cell === 'star' ? starReward : cell === 'diamond' ? bonus : 0) - 1;

  // Tabular Q-learning with deterministic rewards, learning rate 1 and
  // no discount. Each forward trial carries the star's value one step back.
  function train(path) {
    const q = values[paths.indexOf(path)];
    for (let i = 0; i < path.length - 1; i++) q[i] = reward(path[i + 1]) + q[i + 1];
  }
  function route() {
    let best = 0;
    for (let i = 1; i < paths.length; i++) if (values[i][0] > values[best][0]) best = i;
    return paths[best];
  }
  return {
    train, route, paths,
    score(path) { return path.slice(1).reduce((sum, cell) => sum + reward(cell), 0); },
    tied() {
      const best = values[paths.indexOf(route())][0];
      return values.filter(q => q[0] === best).length > 1;
    },
    reset(reward) {
      bonus = reward;
      for (const q of values) q.fill(0);
    },
  };
}

function create({ controls, listen, paint }) {
  const agent = learner();
  const slider = controls.querySelector('input');
  const output = controls.querySelector('output');
  const result = controls.querySelector('[role="status"]');
  const copy = result.dataset;
  let path, progress, trial, labels;
  function choose() {
    // Replay the trials until the star's reward reaches the fork.
    for (let i = 1; i < rounds; i++) paths.forEach(agent.train);
    path = agent.route();
    const state = agent.tied() ? 'tie' : ['direct', 'one', 'two'][paths.indexOf(path)];
    result.textContent = copy[state];
  }
  function reset(intro) {
    agent.reset(Number(slider.value));
    output.value = '+' + slider.value;
    labels = paths.map(p => copy.score.replace('{steps}', p.length - 1).replace('{points}', agent.score(p)));
    path = paths[0];
    trial = progress = 0;
    if (intro) {
      result.textContent = copy.learning;
    } else {
      // While dragging, update the choice immediately without flashing
      // through all three animations for every tick of the slider.
      paths.forEach(agent.train);
      trial = paths.length;
      choose();
    }
  }
  reset(true);
  listen(slider, 'input', () => { reset(false); paint(); });
  listen(controls.querySelector('.reset'), 'click', () => {
    slider.value = slider.defaultValue;
    reset(true);
    paint();
  });
  function step(dt) {
    if (trial < paths.length) {
      progress += dt / .95;
      if (progress < 1) return;
      agent.train(path);
      progress = 0;
      trial++;
      if (trial < paths.length) {
        path = paths[trial];
        return;
      }
      choose();
    }
    progress += dt * 4.5 / (path.length - 1);
    if (progress >= 1.18) progress = 0;
  }
  function draw(ctx, width, height) {
    const unit = Math.min(width / 10, height / 6.4);
    const mid = width / 2, center = height / 2 - unit * .25;
    const span = unit * 4;
    const mint = '#7ce9cd', gold = '#ffcc89';
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.textAlign = 'center';
    const scale = Math.min(2, window.devicePixelRatio || 1);
    ctx.font = '600 ' + Math.max(11 * scale, Math.min(20 * scale, unit * .34)) + 'px system-ui';

    let position;
    paths.forEach((p, index) => {
      const active = path === p;
      const end = p.length - 1;
      const points = tracks[index].map(([x, y]) => [mid + x * unit, center + y * unit]);
      ctx.beginPath();
      for (const point of points) ctx.lineTo(...point);
      ctx.strokeStyle = active ? mint : '#609e90';
      ctx.lineWidth = unit * (active ? .075 : .032);
      ctx.stroke();
      for (let i = 1; i < end; i++) {
        const [x, y] = points[i];
        if (p[i] === 'diamond') {
          ctx.fillStyle = mint;
          ctx.beginPath();
          const r = unit * .26;
          ctx.moveTo(x, y - r);
          ctx.lineTo(x + r, y);
          ctx.lineTo(x, y + r);
          ctx.lineTo(x - r, y);
          ctx.closePath();
          ctx.fill();
        } else dot(ctx, x, y, unit * .084, active ? '#baffec' : '#81bbab');
      }
      ctx.fillStyle = active ? '#fff9df' : '#b6d2c7';
      ctx.fillText(labels[index], mid, points[end / 2][1] - unit * .47);
      if (active) {
        const t = Math.min(1, progress) * end;
        const a = points[Math.floor(t)], b = points[Math.ceil(t)];
        position = a.map((v, i) => v + (b[i] - v) * (t % 1));
      }
    });
    dot(ctx, mid - span, center, unit * .19, mint);
    ctx.fillStyle = gold;
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const angle = j * Math.PI / 5 - Math.PI / 2;
      const r = unit * (j % 2 ? .22 : .46);
      ctx.lineTo(mid + span + Math.cos(angle) * r, center + Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillText('+' + starReward, mid + span + unit * .32, center - unit * .65);
    dot(ctx, ...position, unit * .39, '#fff3c42b');
    dot(ctx, ...position, unit * .24, '#fff9df');
    dot(ctx, ...position, unit * .15, '#e57343');
    ctx.restore();
  }
  return { step, draw };
}

export const { init, pause, resume, destroy } = experiment(create);
