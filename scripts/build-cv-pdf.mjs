// Builds printable CV PDFs (EN + PL) from the same data the site renders:
// src/data/*.json and src/locales/*.json. Rendering uses headless Chrome,
// so the text in the PDF stays selectable and ATS-readable.
//
// Usage: npm run cv:pdf            -> cv/CV-<Name>-EN.pdf, cv/CV-<Name>-PL.pdf
//        CHROME_PATH=/path/to/chrome npm run cv:pdf
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT_DIR = path.join(ROOT, 'cv');
const LANGS = ['en', 'pl'];

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const readJson = async (relativePath) =>
  JSON.parse(await readFile(path.join(ROOT, relativePath), 'utf8'));

function findChrome() {
  const chrome = CHROME_CANDIDATES.find(
    (candidate) => candidate && existsSync(candidate),
  );
  if (!chrome) {
    throw new Error(
      'Chrome/Chromium not found. Set CHROME_PATH to its binary.',
    );
  }
  return chrome;
}

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ],
  );

// Mirrors i18next lookup closely enough for this site: nested path first,
// then a flat key (keys like "Framework PHP"), then the fallback language.
function createTranslator(dictionary, fallback) {
  const lookup = (dict, key) =>
    key.split('.').reduce((node, part) => node?.[part], dict) ?? dict[key];

  return (key, vars = {}) => {
    const value = lookup(dictionary, key) ?? lookup(fallback, key);
    if (typeof value !== 'string') {
      throw new Error(`Missing translation: ${key}`);
    }
    return value.replace(/\{\{(\w+)\}\}/g, (_, name) =>
      String(vars[name] ?? ''),
    );
  };
}

// Numbered keys ("title1", "title2", ...) in locale order of their number.
function numberedKeys(section, prefix) {
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  return Object.keys(section)
    .map((key) => key.match(pattern))
    .filter(Boolean)
    .sort((a, b) => Number(a[1]) - Number(b[1]))
    .map((match) => match[1]);
}

// Locale descriptions are paragraphs; the PDF shows them as bullets.
const toSentences = (text) =>
  text.split(/(?<=[.!?])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ])/u).filter(Boolean);

function yearsOfExperience(profile, today = new Date()) {
  return today.getFullYear() - profile.careerStartYear;
}

function renderHtml({
  lang,
  t,
  locale,
  profile,
  experiences,
  skills,
  projects,
  languages,
}) {
  const section = (title, body) =>
    `<section><h2>${escapeHtml(title)}</h2>${body}</section>`;

  const contact = [
    [t('Phone'), profile.phone],
    ['E-mail', profile.email],
    [t('cv.location'), t('header.cityAndCountry')],
    ['Portfolio', profile.portfolioUrl],
    ['GitHub', profile.githubUrl.replace(/^https:\/\//, '')],
    ['LinkedIn', profile.linkedinUrl.replace(/^https:\/\/(www\.)?/, '')],
  ]
    .map(
      ([label, value]) =>
        `<li><b>${escapeHtml(label)}:</b> ${escapeHtml(value)}</li>`,
    )
    .join('');

  const experienceHtml = experiences
    .map(
      (item) => `
      <article>
        <div class="row"><strong>${escapeHtml(item.company)}</strong><span>${escapeHtml(t(item.periodKey))}</span></div>
        <div class="role">${escapeHtml(item.title)}</div>
        <ul>${toSentences(t(item.descriptionKey))
          .map((sentence) => `<li>${escapeHtml(sentence)}</li>`)
          .join('')}</ul>
        <div class="tech">${escapeHtml(t('cv.tech'))}: ${escapeHtml(item.tags.join(', '))}</div>
      </article>`,
    )
    .join('');

  const projectsHtml = projects
    .filter((project) => project.showInPdf)
    .map(
      (project) => `
      <article>
        <div class="row"><strong>${escapeHtml(project.title)}</strong><span>${escapeHtml(
          t(`portfolio.status.${project.status}`),
        )}</span></div>
        <p>${escapeHtml(t(project.descriptionKey))}</p>
        <div class="tech">${escapeHtml(project.tags.join(', '))}${
          project.projectUrl ? ` · ${escapeHtml(project.projectUrl)}` : ''
        }</div>
      </article>`,
    )
    .join('');

  // Degree, school and dates only: with 18 years of work history the
  // course descriptions add length without adding signal.
  const educationHtml = numberedKeys(locale.edu, 'title')
    .map(
      (n) => `
      <article>
        <div class="row"><strong>${escapeHtml(t(`edu.institution${n}`))}</strong><span>${escapeHtml(
          t(`edu.period${n}`),
        )}</span></div>
        <div class="role">${escapeHtml(t(`edu.title${n}`))}</div>
      </article>`,
    )
    .join('');

  const skillsHtml = `<table>${skills
    .map(
      (category) =>
        `<tr><th>${escapeHtml(t(category.nameKey))}</th><td>${escapeHtml(
          category.skills.map((skill) => skill.name).join(', '),
        )}</td></tr>`,
    )
    .join('')}</table>`;

  const languagesHtml = `<p>${languages
    .map(
      (language) =>
        `${escapeHtml(t(language.nameKey))}: ${escapeHtml(
          language.level === 'Native' ? t('Native') : language.level,
        )}`,
    )
    .join(' · ')}</p>`;

  const certificationsHtml = `<ul>${numberedKeys(locale.certifications, 'title')
    .map(
      (n) =>
        // Titles already name the vendor, so the issuer is left out to save space.
        `<li>${escapeHtml(t(`certifications.title${n}`))}</li>`,
    )
    .join('')}</ul>`;

  const interestsHtml = `<ul>${numberedKeys(locale.interests, 'item')
    .map((n) => `<li>${escapeHtml(t(`interests.item${n}`))}</li>`)
    .join('')}</ul>`;

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>CV — ${escapeHtml(profile.name)}</title>
<style>
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; }
  /* Ligatures (fi, fl) split words when the PDF text is copied or parsed by an ATS. */
  body { font-variant-ligatures: none; font-feature-settings: "liga" 0, "clig" 0; }
  body { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 9.2pt; line-height: 1.36; color: #1f2937; margin: 0; }
  header { border-bottom: 2.5pt solid #1d6fd6; padding-bottom: 8pt; margin-bottom: 10pt; }
  h1 { font-size: 22pt; margin: 0; color: #111827; }
  .subtitle { font-size: 11pt; color: #4b5563; margin: 2pt 0 8pt; }
  .contact { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 1pt 18pt; }
  h2 { font-size: 11.5pt; text-transform: uppercase; letter-spacing: .04em; color: #111827;
       border-bottom: 1.2pt solid #1d6fd6; padding-bottom: 2pt; margin: 10pt 0 5pt; }
  h2 { break-after: avoid; }
  article { margin-bottom: 6pt; break-inside: avoid; }
  .row { display: flex; justify-content: space-between; gap: 12pt; }
  .row span { color: #4b5563; white-space: nowrap; }
  .role { font-style: italic; color: #4b5563; }
  ul { margin: 3pt 0; padding-left: 13pt; }
  .split { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18pt; break-inside: avoid; }
  li { margin: 1pt 0; }
  p { margin: 2pt 0; }
  .tech { font-size: 8.4pt; color: #6b7280; font-style: italic; }
  table { border-collapse: collapse; width: 100%; }
  th { text-align: left; vertical-align: top; width: 25%; padding: 1.5pt 8pt 1.5pt 0; font-weight: 600; }
  td { padding: 1.5pt 0; }
  .consent { break-inside: avoid; margin-top: 10pt; font-size: 7.4pt; color: #6b7280; font-style: italic; }
</style>
</head>
<body>
  <header>
    <h1>${escapeHtml(profile.name)}</h1>
    <div class="subtitle">${escapeHtml(t('header.subtitle'))}</div>
    <ul class="contact">${contact}</ul>
  </header>
  ${section(t('cv.profile'), `<p>${escapeHtml(t('about.bio', { yearsExp: yearsOfExperience(profile) }))}</p>`)}
  ${section(t('nav.experience'), experienceHtml)}
  ${section(t('cv.projects'), projectsHtml)}
  ${section(t('nav.skills'), skillsHtml)}
  ${section(t('nav.education'), educationHtml)}
  <div class="split">
    <div>
      ${section(t('nav.languages'), languagesHtml)}
      ${section(`${t('nav.certifications')} (${t('cv.planned')})`, certificationsHtml)}
    </div>
    <div>${section(t('nav.interests'), interestsHtml)}</div>
  </div>
  <p class="consent">${escapeHtml(t('cv.consent'))}</p>
</body>
</html>`;
}

async function assertPdf(pdfPath, chromeResult) {
  const header = existsSync(pdfPath)
    ? (await readFile(pdfPath)).subarray(0, 5).toString('latin1')
    : '';
  if (header !== '%PDF-') {
    const details = chromeResult.error?.message ?? chromeResult.stderr ?? '';
    throw new Error(
      `Chrome did not produce ${pdfPath} (exit ${chromeResult.status}).\n${details}`,
    );
  }
}

// Chrome on macOS can exit non-zero during teardown ("Teardown watchdog
// expired") after the PDF is already written, so the output file — not the
// exit code — decides success. Headless Chrome is also occasionally flaky on
// a cold start, hence one retry before giving up.
async function printPdf(chrome, htmlPath, pdfPath, userDataDir, attempts = 2) {
  for (let attempt = 1; ; attempt++) {
    await rm(pdfPath, { force: true });
    const result = spawnSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-first-run',
        `--user-data-dir=${userDataDir}`,
        '--no-pdf-header-footer',
        `--print-to-pdf=${pdfPath}`,
        pathToFileURL(htmlPath).href,
      ],
      { encoding: 'utf8', timeout: 60_000 },
    );
    try {
      await assertPdf(pdfPath, result);
      return;
    } catch (error) {
      if (attempt >= attempts) throw error;
      console.warn(`Chrome failed on ${path.basename(pdfPath)}, retrying…`);
    }
  }
}

async function main() {
  const [profile, experiences, skills, projects, languages, en, pl] =
    await Promise.all([
      readJson('src/data/profile.json'),
      readJson('src/data/experience.json'),
      readJson('src/data/skills.json'),
      readJson('src/data/portfolio.json'),
      readJson('src/data/languages.json'),
      readJson('src/locales/en.json'),
      readJson('src/locales/pl.json'),
    ]);
  const locales = { en, pl };
  const chrome = findChrome();
  const workDir = await mkdtemp(path.join(tmpdir(), 'cv-pdf-'));
  const baseName = `CV-${profile.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-')}`;

  await mkdir(OUT_DIR, { recursive: true });

  try {
    for (const lang of LANGS) {
      const t = createTranslator(locales[lang], en);
      const html = renderHtml({
        lang,
        t,
        locale: locales[lang],
        profile,
        experiences,
        skills,
        projects,
        languages,
      });
      const htmlPath = path.join(workDir, `cv-${lang}.html`);
      const pdfPath = path.join(
        OUT_DIR,
        `${baseName}-${lang.toUpperCase()}.pdf`,
      );
      await writeFile(htmlPath, html, 'utf8');
      await printPdf(chrome, htmlPath, pdfPath, path.join(workDir, 'profile'));
      console.log(`✓ ${path.relative(ROOT, pdfPath)}`);
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

await main();
