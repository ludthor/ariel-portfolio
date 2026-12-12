const simulations = {
  boids: () => import('./boids.js?v=20261212'),
  reactionDiffusion: () => import('./reaction-diffusion.js?v=20261212'),
  gameOfLife: () => import('./cellular-automata.js?v=20261212'),
};

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.getElementById('alife-bg');
const label = document.getElementById('alife-label');
const note = document.querySelector('.hero-art-note');
const select = document.getElementById('alife-select');
const toggle = document.getElementById('alife-toggle');
select.selectedIndex = Math.floor(Math.random() * select.options.length);
let active = null;
let playing = !motion.matches;
let revision = 0;

async function update() {
  const request = ++revision;
  const key = select.value;
  toggle.textContent = playing ? toggle.dataset.pause : toggle.dataset.play;
  note.textContent = '';
  if (!playing) {
    active?.pause();
    label.textContent = active ? label.dataset.paused : '';
    note.textContent = active ? '' : note.dataset.ready;
    return;
  }

  if (active) {
    active.resume();
  } else {
    label.textContent = label.dataset.loading;
    try {
      const module = await simulations[key]();
      if (request !== revision) return;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas unavailable');
      active = module;
      active.init(canvas, context);
    } catch (error) {
      if (request !== revision) return;
      active?.destroy();
      active = null;
      playing = false;
      toggle.textContent = toggle.dataset.play;
      label.textContent = label.dataset.unavailable;
      console.error(error);
      return;
    }
  }
  label.textContent = label.dataset.running + ' ' + label.dataset[key];
  note.textContent = key === 'gameOfLife' ? note.dataset.draw : note.dataset.move;
}

toggle.addEventListener('click', () => {
  playing = !playing;
  update();
});
select.addEventListener('change', () => {
  active?.destroy();
  active = null;
  canvas.width = canvas.width;
  update();
});
motion.addEventListener('change', () => {
  if (motion.matches && playing) {
    playing = false;
    update();
  }
});
update();
