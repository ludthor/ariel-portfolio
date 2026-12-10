/**
 * ALIFE Background Loader
 * Randomly selects one of three simulations on each page load.
 * Respects prefers-reduced-motion.
 */

const sims = [
  { load: () => import('./boids.js'), labelKey: 'boids', fallbackName: 'boids flocking' },
  { load: () => import('./reaction-diffusion.js'), labelKey: 'reactionDiffusion', fallbackName: 'reaction–diffusion' },
  { load: () => import('./cellular-automata.js'), labelKey: 'gameOfLife', fallbackName: 'game of life' },
];

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.getElementById('alife-bg');
const label = document.getElementById('alife-label');
const note = document.querySelector('.hero-art-note');
const sim = sims[Math.floor(Math.random() * sims.length)];
let activeSim = null;

async function syncMotion() {
  if (!canvas) return;
  if (motion.matches) {
    activeSim?.destroy();
    activeSim = null;
    label.textContent = '';
    note.textContent = '';
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const mod = await sim.load();
  if (motion.matches || activeSim) return;
  mod.init(canvas, ctx);
  activeSim = mod;
  label.textContent = `${label.dataset.running} ${label.dataset[sim.labelKey] || sim.fallbackName}`;
  note.textContent = sim.labelKey === 'gameOfLife' ? note.dataset.draw : note.dataset.move;
}

motion.addEventListener('change', syncMotion);
syncMotion();
