const simulations = {
  ants: () => import('./ants.js?v=20261213a'),
  reinforcement: () => import('./reinforcement.js?v=20261213b'),
  boids: () => import('./boids.js?v=20261213c'),
  reactionDiffusion: () => import('./reaction-diffusion.js?v=20261213c'),
  gameOfLife: () => import('./cellular-automata.js?v=20261213c'),
};

const hero = document.getElementById('hero');
const labs = ['ants', 'reinforcement'].map(key => document.getElementById(key + '-tools')).filter(Boolean);
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.getElementById('alife-bg');
const label = document.getElementById('alife-label');
const note = document.querySelector('.hero-art-note');
const rule = document.querySelector('.simulation-rule');
const select = document.getElementById('alife-select');
const toggle = document.getElementById('alife-toggle');
select.selectedIndex = 0;
let active = null;
let playing = !motion.matches;
let revision = 0;
let visible = true;

// Keep the user's Play/Pause choice when the opening scrolls out of view.
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (visible === entry.isIntersecting) return;
    visible = entry.isIntersecting;
    if (!active || !playing) return;
    if (visible) active.resume();
    else active.pause();
  });
  observer.observe(canvas);
}

async function update() {
  const request = ++revision;
  const key = select.value;
  const controls = document.getElementById(key + '-tools');
  hero?.classList.toggle('has-lab', !!controls);
  for (const lab of labs) {
    lab.hidden = lab !== controls;
    lab.disabled = lab.hidden || !playing || !active;
  }
  if (rule) rule.textContent = rule.dataset[key];
  toggle.textContent = playing ? toggle.dataset.pause : toggle.dataset.play;
  if (!playing) {
    active?.pause();
    label.textContent = active ? label.dataset.paused : '';
    if (!active) note.textContent = note.dataset.ready;
    return;
  }

  if (active) {
    if (visible) active.resume();
  } else {
    note.textContent = '';
    label.textContent = label.dataset.loading;
    try {
      const module = await simulations[key]();
      if (request !== revision) return;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas unavailable');
      active = module;
      active.init(canvas, context, controls);
      if (!visible) active.pause();
      if (controls) controls.disabled = false;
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
  label.textContent = label.dataset.running + ' ' + (label.dataset[key] || select.selectedOptions?.[0]?.textContent);
  const instructions = { boids: note.dataset.move, reactionDiffusion: note.dataset.pattern, gameOfLife: note.dataset.draw };
  note.textContent = instructions[key] || note.dataset[key];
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

// Let visitors play across the whole viewport without obscuring page controls.
const stage = document.querySelector('.stage-toggle');
if (stage) {
  const openLabel = stage.textContent;
  const about = document.querySelector('.about-explore');
  let previousScroll = 0;
  let opener = stage;
  function expand(open, trigger = stage) {
    if (open) {
      previousScroll = window.scrollY;
      opener = trigger;
    }
    hero.classList.toggle('playing', open);
    document.querySelector('.skip-link').inert = open;
    document.querySelectorAll('.site-header, main > :not(#hero)').forEach(el => { el.inert = open; });
    stage.setAttribute('aria-expanded', String(open));
    about?.setAttribute('aria-expanded', String(open));
    stage.textContent = open ? stage.dataset.close : openLabel;
    // Enlarging the view must respect an explicit pause and reduced motion.
    window.dispatchEvent(new Event('resize'));
    (open ? stage : opener).focus({ preventScroll: true });
    if (!open) window.scrollTo({ top: previousScroll, behavior: 'instant' });
  }
  about?.addEventListener('click', () => expand(true, about));
  stage.addEventListener('click', () => expand(!hero.classList.contains('playing')));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && hero.classList.contains('playing')) expand(false);
  });
}
