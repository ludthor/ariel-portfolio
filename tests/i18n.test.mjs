import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const testDirectory = dirname(fileURLToPath(import.meta.url));
const sourceDirectory = join(testDirectory, '..');
const lasiPublication = {
  title: 'Lightweight Institutional Analytics: A Construct-Oriented Workflow for Course-Level LMS Indicators',
  venue: 'LASI Spain 2026 · CEUR Workshop Proceedings',
  authors: 'Ortiz-Beltrán, A. &amp; Hernández-Leo, D.',
  paperUrl: 'https://ceur-ws.org/Vol-4235/paper7.pdf',
  venueUrl: 'https://lasi26.snola.es/',
};

const expectations = {
  en: {
    file: 'index.html',
    route: '/',
    ogLocale: 'en_US',
    headline: 'Senior AI Developer',
    nav: ['Work', 'Experience', 'Research', 'About', 'Teaching', 'Contact'],
  },
  es: {
    file: 'es/index.html',
    route: '/es/',
    ogLocale: 'es_ES',
    headline: 'Desarrollador sénior de IA generativa',
    alifeLabel: 'data-running="ejecutando:" data-boids="simulación de boids" data-reaction-diffusion="reacción–difusión" data-game-of-life="juego de la vida"',
    nav: ['Proyectos', 'Experiencia', 'Investigación', 'Sobre mí', 'Docencia', 'Contacto'],
  },
  ca: {
    file: 'ca/index.html',
    route: '/ca/',
    ogLocale: 'ca_ES',
    headline: 'Desenvolupador sènior d’IA generativa',
    alifeLabel: 'data-running="en execució:" data-boids="estol de boids" data-reaction-diffusion="reacció–difusió" data-game-of-life="joc de la vida"',
    nav: ['Projectes', 'Experiència', 'Recerca', 'Sobre mi', 'Docència', 'Contacte'],
  },
};

const pages = Object.fromEntries(
  await Promise.all(
    Object.entries(expectations).map(async ([locale, expectation]) => [
      locale,
      await readFile(join(sourceDirectory, expectation.file), 'utf8'),
    ]),
  ),
);

function matches(source, pattern) {
  return [...source.matchAll(pattern)];
}

function publicationTitles(source) {
  return matches(source, /<span class="pub-title"(?: lang="(?:en|es)")?>(.*?)<\/span>/g).map((match) => match[1]);
}

function publicationControls(source) {
  return matches(source, /aria-controls="(pub-\d+-details)"/g).map((match) => match[1]);
}

function publicationDetails(source) {
  return matches(source, /<div id="(pub-\d+-details)" class="pub-details" hidden>/g).map((match) => match[1]);
}

function publicationIndexes(source) {
  return matches(source, /<span class="pub-index">(\d{2})<\/span>/g).map((match) => match[1]);
}

function ids(source) {
  return matches(source, /\bid="([^"]+)"/g).map((match) => match[1]).sort();
}

test('each locale has matching language, canonical, metadata, navigation, and headline', () => {
  for (const [locale, expectation] of Object.entries(expectations)) {
    const page = pages[locale];
    const absoluteUrl = `https://portfolio.ludthor.es${expectation.route}`;

    assert.match(page, new RegExp(`<html lang="${locale}">`));
    assert.ok(page.includes(`<link rel="canonical" href="${absoluteUrl}">`));
    assert.ok(page.includes(`<meta property="og:url" content="${absoluteUrl}">`));
    assert.ok(page.includes(`<meta property="og:locale" content="${expectation.ogLocale}">`));
    assert.ok(page.includes(`<p class="hero-statement">${expectation.headline}</p>`));
    assert.ok(page.includes(`<title>Ariel Ortiz Beltrán — ${expectation.headline}`));
    assert.ok(page.includes(`<meta property="og:title" content="Ariel Ortiz Beltrán — ${expectation.headline}`));
    if (expectation.alifeLabel) assert.ok(page.includes(expectation.alifeLabel));

    for (const label of expectation.nav) {
      assert.ok(page.includes(`>${label}</a>`), `${locale} is missing navigation label: ${label}`);
    }
  }
});

test('every page exposes the same three alternates and one current language', () => {
  for (const [locale, page] of Object.entries(pages)) {
    assert.ok(page.includes('<link rel="alternate" hreflang="en" href="https://portfolio.ludthor.es/">'));
    assert.ok(page.includes('<link rel="alternate" hreflang="es" href="https://portfolio.ludthor.es/es/">'));
    assert.ok(page.includes('<link rel="alternate" hreflang="ca" href="https://portfolio.ludthor.es/ca/">'));
    assert.ok(page.includes('<link rel="alternate" hreflang="x-default" href="https://portfolio.ludthor.es/">'));
    assert.equal(matches(page, /aria-current="page"/g).length, 1, `${locale} should have one current language`);
    assert.match(page, new RegExp(`hreflang="${locale}" lang="${locale}"[^>]+aria-current="page"`));
  }
});

test('localized pages preserve document structure and publication records', () => {
  const englishIds = ids(pages.en);
  const englishTitles = publicationTitles(pages.en);
  const expectedDetailIds = Array.from({ length: 11 }, (_, index) => `pub-${index + 1}-details`);
  expectedDetailIds.unshift('pub-12-details');
  const expectedIndexes = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0'));

  assert.equal(englishTitles.length, 12);
  assert.equal(englishTitles[1], lasiPublication.title);

  for (const locale of ['en', 'es', 'ca']) {
    assert.deepEqual(publicationControls(pages[locale]), expectedDetailIds, `${locale} changed disclosure controls`);
    assert.deepEqual(publicationDetails(pages[locale]), expectedDetailIds, `${locale} changed disclosure details`);
    assert.deepEqual(publicationIndexes(pages[locale]), expectedIndexes, `${locale} changed publication numbering`);
  }

  for (const locale of ['es', 'ca']) {
    assert.deepEqual(ids(pages[locale]), englishIds, `${locale} changed document IDs`);
    assert.deepEqual(publicationTitles(pages[locale]), englishTitles, `${locale} changed publication titles`);
    assert.equal(matches(pages[locale], /class="pub-title" lang="en"/g).length, 9);
    assert.equal(matches(pages[locale], /class="pub-title" lang="es"/g).length, 3);
  }
});

test('the LASI publication has verified 2026 metadata and links in every locale', () => {
  for (const [locale, page] of Object.entries(pages)) {
    assert.ok(page.includes('<li class="pub" data-year="2026">'), `${locale} is missing the 2026 publication`);
    assert.ok(page.includes(lasiPublication.title), `${locale} is missing the new publication title`);
    assert.ok(page.includes(lasiPublication.venue), `${locale} is missing the new publication venue`);
    assert.ok(page.includes(lasiPublication.authors), `${locale} is missing the new publication authors`);
    assert.ok(page.includes(`href="${lasiPublication.paperUrl}"`), `${locale} is missing the paper link`);
    assert.ok(page.includes(`href="${lasiPublication.venueUrl}"`), `${locale} is missing the venue link`);
    assert.ok(page.includes('aria-controls="pub-1-details"'), `${locale} is missing the disclosure control`);
    assert.ok(page.includes('<div id="pub-1-details" class="pub-details" hidden>'), `${locale} is missing the disclosure content`);
  }
});

test('the retired hero statement is absent from deployable pages', () => {
  for (const [locale, page] of Object.entries(pages)) {
    assert.ok(!page.includes('Leer los datos'), `${locale} still contains the retired statement`);
  }
});

test('localized pages use shared root assets', () => {
  for (const locale of ['es', 'ca']) {
    assert.ok(pages[locale].includes('href="/css/style.css?v=20261213-7"'));
    assert.ok(pages[locale].includes('src="/js/alife/loader.js?v=20261213-7"'));
    assert.ok(pages[locale].includes('src="/js/main.js?v=20261213-6"'));
  }
});

test('House Edge dates use localized months in each experience section', () => {
  for (const [locale, range] of Object.entries({
    en: 'Nov 2025 – Feb 2026',
    es: 'nov. 2025 – feb. 2026',
    ca: 'nov. 2025 – febr. 2026',
  })) {
    assert.ok(pages[locale].includes(`class="experience-date">${range}</span>`), locale);
  }
});

test('each locale opens with a simulation, connects the puzzle with teaching and keeps the archives and CV', async () => {
  for (const [locale, page] of Object.entries(pages)) {
    assert.match(page, /class="featured-case featured-case--primary" id="agenticrag"/);
    assert.equal(matches(page, /class="case-study"/g).length, 5);
    assert.equal(matches(page, /<details class="archive">/g).length, 2);
    assert.doesNotMatch(page, /name="workspace"|class="retrieval"/);
    const hero = page.match(/<section id="hero"[^]*?<\/section>/)[0];
    assert.match(hero, /class="hero-intro">[^<]*13[^<]*AutoML/);
    assert.match(hero, /class="cv-intro">[^<]*13[^<]*LangGraph/);
    assert.doesNotMatch(hero, /WhatsApp/);
    assert.match(hero, /href="#work"[^]*download[^]*href="mailto:/);
    assert.doesNotMatch(hero, /#play|board game|juego de mesa|joc de taula/);
    const order = matches(page, /<section [^>]*?id="([^"]+)"/g).map(match => match[1]);
    assert.deepEqual(order, ['hero', 'work', 'experience', 'research', 'about', 'teaching', 'play', 'contact']);
    const nav = matches(page, /href="#([^"]+)" class="nav-link/g).map(match => match[1]);
    assert.deepEqual(nav, order.filter(id => id !== 'hero' && id !== 'play'));
    assert.match(page, /id="house-edge"[^]*id="switch-ai"[^]*id="agenticrag"/);
    assert.match(page, /href="#factria"[^]*id="factria"/);
    assert.ok(page.includes('https://doi.org/10.1145/3335595.3335627'));
    assert.match(page, /id="hero"[^]*id="alife-bg"[^]*id="work"/);
    assert.match(page, /href="#play"[^]*id="play"[^]*class="board"/);
    assert.match(page, /href="Ariel-Ortiz-Beltran.pdf"[^>]*download/);
    const cv = await readFile(join(sourceDirectory, dirname(expectations[locale].file), 'Ariel-Ortiz-Beltran.pdf'));
    assert.equal(cv.toString('ascii', 0, 5), '%PDF-');
    const pdf = cv.toString('latin1');
    assert.ok(pdf.includes(`/Lang (${locale})`), `Wrong CV language for ${locale}`);
    assert.ok(pdf.includes(`/URI (https://portfolio.ludthor.es${expectations[locale].route})`),
      `Missing localized portfolio link in the ${locale} CV`);
  }
});
