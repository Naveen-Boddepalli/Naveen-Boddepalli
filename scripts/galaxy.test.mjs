// node --test "scripts/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, chart, CLASSES, PLANETS, DESIGNATIONS } from './themes/galaxy/spectral.mjs';
import {
  THEMES, prepare, hero, magnitude, resultHeader, resultRow, resultFooter, stats, upstreamLog,
  orbits, galaxy, rings, linkButton, footer, queryButton, queryResult,
} from './themes/galaxy/svg.mjs';
import { spiralPoints, levels } from './themes/galaxy/spiral.mjs';
import { readFileSync } from 'node:fs';

const realCfg = JSON.parse(readFileSync(new URL('./profile.config.json', import.meta.url), 'utf8'));
import { ATTRIBUTES } from './ratings.mjs';
import { normalize } from './data.mjs';
import { sampleResponse } from './sample.mjs';

const now = new Date('2026-11-22T12:00:00Z');
const cfg = { login: 'Naveen-Boddepalli', name: 'N', excludeLanguages: ['Jupyter Notebook'] };
const sample = normalize(sampleResponse(now), cfg, now);

// WCAG relative luminance and contrast ratio
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('every rating has a planet and a designation', () => {
  assert.equal(DESIGNATIONS.length, ATTRIBUTES.length);
  for (const a of ATTRIBUTES) assert.ok(PLANETS[a.key], a.key);
});

test('class bands', () => {
  const cases = [[99, 'O'], [92, 'O'], [91, 'B'], [86, 'B'], [85, 'A'], [80, 'A'], [79, 'F'], [74, 'F'],
    [73, 'G'], [68, 'G'], [67, 'K'], [58, 'K'], [57, 'M'], [40, 'M']];
  for (const [v, letter] of cases) assert.equal(classify(v).letter, letter, `${v}`);
});

test('every class is reachable on the 40–99 scale', () => {
  const seen = new Set();
  for (let v = 40; v <= 99; v++) seen.add(classify(v).letter);
  assert.deepEqual([...seen].sort(), CLASSES.map((c) => c.letter).sort());
});

test('reason names the next hotter class, or says it is the hottest', () => {
  assert.equal(classify(71).reason, 'G-class: luminosity 71, F-class at 74');
  assert.equal(classify(95).next, null);
  assert.match(classify(95).reason, /hottest/);
});

test('accents keep 4.5:1 contrast on both backgrounds', () => {
  for (const c of CLASSES) {
    assert.ok(contrast(c.dark, THEMES.dark.bg) >= 4.5, `${c.letter} dark ${contrast(c.dark, THEMES.dark.bg).toFixed(2)}`);
    assert.ok(contrast(c.light, THEMES.light.bg) >= 4.5, `${c.letter} light ${contrast(c.light, THEMES.light.bg).toFixed(2)}`);
    assert.ok(contrast(c.light, THEMES.light.panel) >= 4.5, `${c.letter} light panel ${contrast(c.light, THEMES.light.panel).toFixed(2)}`);
  }
});

test('chart labels every planet and classes the overall', () => {
  const c = chart(sample, now);
  assert.equal(c.planets.length, ATTRIBUTES.length);
  assert.deepEqual(c.planets.map((p) => p.designation), DESIGNATIONS);
  assert.equal(c.cls.letter, classify(c.overall).letter);
});

test('prepare sets the class accent on both modes', () => {
  const t = prepare(sample, cfg, now);
  const cls = chart(sample, now).cls;
  assert.equal(t.dark.accent, cls.dark);
  assert.equal(t.light.accent, cls.light);
});

test('magnitude brightens with stars and stays in range', () => {
  assert.equal(magnitude(0), 6);
  assert.ok(magnitude(10) < magnitude(1));
  assert.ok(magnitude(1e9) >= -1.5);
});

test('every finished image is deterministic and self-contained', () => {
  const t = prepare(sample, cfg, now);
  const renders = {
    hero: (m) => hero(sample, m, cfg),
    header: (m) => resultHeader(sample, m),
    row: (m) => resultRow(sample.pinned[0], 0, m, now),
    footer: (m) => resultFooter(sample, m),
    stats: (m) => stats(sample, m),
    upstream: (m) => upstreamLog(sample, m),
    orbits: (m) => orbits(sample, m, realCfg),
    galaxy: (m) => galaxy(sample, m),
    link: (m) => linkButton('portfolio', m),
    footer: (m) => footer(sample, m, 412, 48),
  };
  for (const [name, render] of Object.entries(renders)) {
    for (const mode of ['dark', 'light']) {
      const a = render(t[mode]), b = render(t[mode]);
      assert.equal(a, b, `${name} ${mode} differs between renders`);
      assert.doesNotMatch(a, /(href|src)="https?:/, `${name} ${mode} makes an external request`);
      assert.doesNotMatch(a, /NaN|undefined/, `${name} ${mode} has a broken value`);
      assert.ok(Buffer.byteLength(a) < 100_000, `${name} ${mode} is ${Buffer.byteLength(a)} bytes`);
    }
  }
});

test('spiral: every day gets a point, oldest at the core, none overlapping', () => {
  for (const n of [365, 366]) {
    const p = spiralPoints(n);
    assert.equal(p.length, n);
    assert.ok(p[0].r < p.at(-1).r, 'starts at the core');
    assert.ok(Math.max(...p.map((q) => q.r)) <= 1 + 1e-9, 'stays inside the unit disc');
    let min = Infinity;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) min = Math.min(min, Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y));
    assert.ok(min >= 0.018, `${n} days: closest points ${min.toFixed(4)} apart`);
  }
  assert.deepEqual(spiralPoints(0), []);
});

test('activity levels: 0 for none, quartiles for the rest', () => {
  assert.deepEqual(levels([0, 1, 2, 3, 4, 5, 6, 7, 8]), [0, 1, 1, 1, 2, 2, 3, 3, 4]);
  assert.deepEqual(levels([0, 0]), [0, 0]);
  assert.ok(levels([5, 5, 5, 5]).every((l) => l >= 1));
});

test('orbit rings fall back to the Wizarding cabinet, then the Matchday stack', () => {
  assert.equal(rings({ galaxy: { orbits: [{ ring: 'A', items: ['x'] }] } })[0].ring, 'A');
  assert.equal(rings({ wizarding: { cabinet: [{ shelf: 'Shelf', items: ['x'] }] } })[0].ring, 'Shelf');
  assert.equal(rings({ matchday: { stack: { fwd: ['Python'] } } })[0].ring, 'Languages');
  assert.deepEqual(rings({}), []);
});

const okQuery = {
  sql: 'SELECT name, lang, stars FROM projects WHERE demo IS NOT NULL ORDER BY stars DESC',
  author: 'octocat', at: '2026-11-22T12:00:00.000Z', stages: ['parse', 'plan', 'scan'], ms: 1.234,
  columns: ['name', 'lang', 'stars'],
  rows: Array.from({ length: 11 }, (_, i) => ({ name: `repo-${i}`, lang: i % 3 ? 'Python' : null, stars: i * 3 })),
  error: null,
};

test('mission control renders a result, an error and an empty result', () => {
  for (const mode of ['dark', 'light']) {
    const t = THEMES[mode];
    const ok = queryResult(okQuery, t);
    assert.match(ok, /TELEMETRY RECEIVED/);
    assert.match(ok, /11 ROWS, 3 MORE NOT SHOWN/);
    assert.match(ok, /uplink from @octocat/);
    const bad = queryResult({ ...okQuery, rows: [], columns: [], error: { message: 'no such table: pets', hint: 'Try projects.' } }, t);
    assert.match(bad, /SIGNAL LOST/);
    assert.match(bad, /Hint: Try projects\./);
    const none = queryResult({ ...okQuery, author: null, rows: [], columns: [] }, t);
    assert.match(none, /No rows matched/);
    assert.match(none, /uplink from the owner/);
    for (const s of [ok, bad, none]) {
      assert.doesNotMatch(s, /NaN|undefined/);
      assert.ok(Buffer.byteLength(s) < 100_000);
    }
  }
});

test('mission control escapes and wraps long SQL', () => {
  const long = queryResult({ ...okQuery, sql: `SELECT name FROM projects WHERE name = '<b>' ${'AND stars > 1 '.repeat(20)}` }, THEMES.dark);
  assert.doesNotMatch(long, /<b>/);
  assert.match(long, /…/);
});

test('query buttons size to their label', () => {
  const short = queryButton('x', THEMES.dark), wide = queryButton('projects with a live demo', THEMES.dark);
  const width = (s) => Number(s.match(/width="(\d+)"/)[1]);
  assert.ok(width(wide) > width(short));
  assert.match(wide, /PROJECTS WITH A LIVE DEMO/);
});

test('docking log copes with no merged PRs', () => {
  const none = { ...sample, upstream: { prs: 0, repos: 0, list: [] } };
  assert.match(upstreamLog(none, THEMES.dark), /No dockings logged yet/);
});

test('README template renders, and every image it shows is one the theme builds', async () => {
  const { renderReadme } = await import('./readme.mjs');
  const { spectralTable } = await import('./themes/galaxy/readme.mjs');
  const theme = await import('./themes/galaxy/svg.mjs');
  const { extras } = theme;
  const template = readFileSync(new URL('./themes/galaxy/README.template.md', import.meta.url), 'utf8');
  const md = renderReadme(template, sample, realCfg, theme);
  assert.doesNotMatch(md, /\{\{/, 'a token was left unfilled');
  const built = new Set(['hero', 'stats', 'upstream', 'footer', ...Object.keys(extras(sample, realCfg))]);
  for (const [, name] of template.matchAll(/\{\{img (\S+)/g)) assert.ok(built.has(name), `template shows ${name}, which is never built`);
  assert.match(md, /projects:start/);
  assert.match(md, /query:start/);
  const table = spectralTable();
  for (const c of CLASSES) assert.match(table, new RegExp(`\\| \\*\\*${c.letter}\\*\\* \\|`));
  assert.match(table, /\| \*\*O\*\* \| blue \| 92–99 \|/);
  assert.match(table, /\| \*\*M\*\* \| red \| 40–57 \|/);
});
