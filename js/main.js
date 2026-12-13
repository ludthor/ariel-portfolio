// Mobile navigation
const navToggle = document.querySelector('.nav-toggle');
const nav = document.querySelector('.nav');
const navLinks = [...document.querySelectorAll('.wordmark, .nav-link')];
const languageLinks = [...document.querySelectorAll('[data-language-link]')];
let pendingSectionTarget = window.location.hash;
let pendingSectionTimer;
let activeSectionTarget = window.location.hash;
let sectionHistoryTimer;
const pendingSectionFallbackMs = 5000;

function setLanguageLinkTargets(sectionTarget = window.location.hash) {
  const hash = sectionTarget?.startsWith('#') ? sectionTarget : '';
  activeSectionTarget = hash;

  languageLinks.forEach((link) => {
    const basePath = link.dataset.basePath;
    if (basePath) link.setAttribute('href', `${basePath}${hash}`);
  });
}

function syncSectionHash(sectionTarget) {
  window.clearTimeout(sectionHistoryTimer);
  sectionHistoryTimer = window.setTimeout(() => {
    if (!pendingSectionTarget && !nav?.classList.contains('is-open') && window.location.hash !== sectionTarget) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${sectionTarget}`);
    }
  }, 250);
}

function setNav(open) {
  if (!navToggle || !nav) return;
  if (open) {
    window.clearTimeout(sectionHistoryTimer);
    setLanguageLinkTargets(window.location.hash || activeSectionTarget);
  }
  document.querySelector('main').inert = open;
  navToggle.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('is-open', open);
  document.body.classList.toggle('nav-open', open);
}

navToggle?.addEventListener('click', () => {
  setNav(navToggle.getAttribute('aria-expanded') !== 'true');
});

const sectionLinks = [...navLinks, ...document.querySelectorAll('.hero-actions a[href^="#"], .experience-company a, .story-link, .classroom a[href="#play"]')];
sectionLinks.forEach((link) => {
  link.addEventListener('click', () => {
    window.clearTimeout(sectionHistoryTimer);
    pendingSectionTarget = link.getAttribute('href') || '';
    setLanguageLinkTargets(pendingSectionTarget);
    markSection(pendingSectionTarget);
    window.clearTimeout(pendingSectionTimer);
    pendingSectionTimer = window.setTimeout(() => {
      pendingSectionTarget = '';
    }, pendingSectionFallbackMs);
    setNav(false);
  });
});

setLanguageLinkTargets();
if (pendingSectionTarget) {
  pendingSectionTimer = window.setTimeout(() => {
    pendingSectionTarget = '';
  }, pendingSectionFallbackMs);
}
window.addEventListener('hashchange', () => setLanguageLinkTargets());

languageLinks.forEach((link) => {
  link.addEventListener('click', () => {
    const basePath = link.dataset.basePath;
    const sectionTarget = window.location.hash || activeSectionTarget;
    if (basePath) link.setAttribute('href', `${basePath}${sectionTarget}`);
    setNav(false);
  });
});

document.addEventListener('keydown', (event) => {
  if (navToggle?.getAttribute('aria-expanded') !== 'true') return;
  const lastLink = languageLinks.at(-1);
  if (event.key === 'Tab' && !event.shiftKey && document.activeElement === lastLink) {
    event.preventDefault();
    navToggle.focus();
  } else if (event.key === 'Tab' && event.shiftKey && document.activeElement === navToggle) {
    event.preventDefault();
    lastLink.focus();
  } else if (event.key === 'Escape') {
    setNav(false);
    navToggle.focus();
  }
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 820) setNav(false);
});

// Publication disclosure rows
document.querySelectorAll('.pub-header').forEach((button) => {
  button.addEventListener('click', () => {
    const detailsId = button.getAttribute('aria-controls');
    const details = detailsId ? document.getElementById(detailsId) : null;
    if (!details) return;

    const expanded = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!expanded));
    details.hidden = expanded;
  });
});

function sectionFor(target) {
  if (target === '#factria') return '#research';
  return ['#agenticrag', '#house-edge', '#switch-ai'].includes(target) ? '#work' : target;
}

function markSection(target) {
  navLinks.forEach((link) => {
    if (link.getAttribute('href') === (target === '#play' ? '#teaching' : sectionFor(target))) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
}

// Keep the current section visible in navigation.
const trackedSections = navLinks
  .map((link) => document.querySelector(link.getAttribute('href')))
  .concat(document.getElementById('play')).filter(Boolean);

if ('IntersectionObserver' in window && trackedSections.length) {
  const sectionObserver = new IntersectionObserver((entries) => {
    if (nav?.classList.contains('is-open') || document.querySelector('.hero.playing')) return;

    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

    if (!visible) return;
    const visibleSectionTarget = `#${visible.target.id}`;
    // Keep an initial visit to the homepage free of a redundant fragment.
    const initialHero = visibleSectionTarget === '#hero' && !window.location.hash && !pendingSectionTarget;
    const destination = pendingSectionTarget || window.location.hash;
    const target = sectionFor(destination) === visibleSectionTarget ? destination : visibleSectionTarget;
    if (pendingSectionTarget === target) {
      window.clearTimeout(pendingSectionTimer);
      pendingSectionTarget = '';
    }
    setLanguageLinkTargets(initialHero ? '' : pendingSectionTarget || target);
    if (initialHero) window.clearTimeout(sectionHistoryTimer);
    else if (!pendingSectionTarget) syncSectionHash(target);
    markSection(pendingSectionTarget || target);
  }, {
    rootMargin: '-20% 0px -65% 0px',
    threshold: 0,
  });

  trackedSections.forEach((section) => sectionObserver.observe(section));
}
