// node --test "scripts/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, chart, CLASSES, METRICS } from './themes/galaxy/spectral.mjs';
import {
  THEMES, prepare, hero, magnitude, resultHeader, resultRow, resultFooter, stats, upstreamLog,
  orbits, galaxy, rings, linkButton, footer, queryButton, queryResult, measure,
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

test('every rating has a metric name with a unique initial', () => {
  for (const a of ATTRIBUTES) assert.ok(METRICS[a.key]?.metric && METRICS[a.key].means, a.key);
  assert.equal(new Set(ATTRIBUTES.map((a) => METRICS[a.key].metric[0])).size, ATTRIBUTES.length);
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

test('reason names the next band, or says it is the top one', () => {
  assert.equal(classify(71).reason, 'overall 71: yellow accent, yellow-white from 74');
  assert.equal(classify(95).next, null);
  assert.match(classify(95).reason, /top band/);
});

test('accents keep 4.5:1 contrast on both backgrounds', () => {
  for (const c of CLASSES) {
    assert.ok(contrast(c.dark, THEMES.dark.bg) >= 4.5, `${c.letter} dark ${contrast(c.dark, THEMES.dark.bg).toFixed(2)}`);
    assert.ok(contrast(c.light, THEMES.light.bg) >= 4.5, `${c.letter} light ${contrast(c.light, THEMES.light.bg).toFixed(2)}`);
    assert.ok(contrast(c.light, THEMES.light.panel) >= 4.5, `${c.letter} light panel ${contrast(c.light, THEMES.light.panel).toFixed(2)}`);
  }
});

test('chart labels every metric and bands the overall', () => {
  const c = chart(sample, now);
  assert.equal(c.metrics.length, ATTRIBUTES.length);
  assert.deepEqual(c.metrics.map((m) => m.id), ['R', 'D', 'L', 'U', 'V', 'S']);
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

test('SQL console renders a result, an error and an empty result', () => {
  for (const mode of ['dark', 'light']) {
    const t = THEMES[mode];
    const ok = queryResult(okQuery, t);
    assert.match(ok, /QUERY OK/);
    assert.match(ok, /11 ROWS, 3 MORE NOT SHOWN/);
    assert.match(ok, /submitted by @octocat/);
    const bad = queryResult({ ...okQuery, rows: [], columns: [], error: { message: 'no such table: pets', hint: 'Try projects.' } }, t);
    assert.match(bad, /QUERY FAILED/);
    assert.match(bad, /Hint: Try projects\./);
    const none = queryResult({ ...okQuery, author: null, rows: [], columns: [] }, t);
    assert.match(none, /No rows matched/);
    assert.match(none, /submitted by the owner/);
    for (const s of [ok, bad, none]) {
      assert.doesNotMatch(s, /NaN|undefined/);
      assert.ok(Buffer.byteLength(s) < 100_000);
    }
  }
});

test('SQL console escapes and wraps long SQL', () => {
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

test('merged PR log copes with no merged PRs', () => {
  const none = { ...sample, upstream: { prs: 0, repos: 0, list: [] } };
  assert.match(upstreamLog(none, THEMES.dark), /No merged pull requests yet/);
});

test('README template renders, and every image it shows is one the theme builds', async () => {
  const { renderReadme } = await import('./readme.mjs');
  const { scoringTable } = await import('./themes/galaxy/readme.mjs');
  const theme = await import('./themes/galaxy/svg.mjs');
  const { extras } = theme;
  const template = readFileSync(new URL('./themes/galaxy/README.template.md', import.meta.url), 'utf8');
  const md = renderReadme(template, sample, realCfg, theme);
  assert.doesNotMatch(md, /\{\{/, 'a token was left unfilled');
  const built = new Set(['hero', 'stats', 'upstream', 'footer', ...Object.keys(extras(sample, realCfg))]);
  for (const [, name] of template.matchAll(/\{\{img (\S+)/g)) assert.ok(built.has(name), `template shows ${name}, which is never built`);
  assert.match(md, /projects:start/);
  assert.match(md, /query:start/);
  const table = scoringTable();
  for (const a of ATTRIBUTES) assert.ok(table.includes(`| **${METRICS[a.key].metric}** |`), a.key);
  assert.match(table, /\| 92–99 \| blue \|/);
  assert.match(table, /\| 40–57 \| red \|/);
});

test('contributions table links every repository and PR, newest first', async () => {
  const { contributionsTable } = await import('./themes/galaxy/readme.mjs');
  const pr = (repo, number, title, merged) => ({ repo, number, title, merged, url: `https://github.com/${repo}/pull/${number}` });
  const d = { login: 'me', upstream: { list: [
    pr('a/new', 3, 'fix <f:select> | @someone [x]', '2026-12-03'), pr('b/known', 2, 'two', '2026-12-02'),
    pr('b/known', 1, 'one', '2026-12-01'), pr('c/hidden', 9, 'typo', '2026-11-01'),
  ] } };
  const rows = contributionsTable(d, { upstream: { 'b/known': { work: 'Did [this](https://x.test)', stack: ['Go'] }, 'c/hidden': null } }).split('\n').slice(2);
  assert.equal(rows.length, 2);
  assert.match(rows[0], /a\/new.*\/a\/new\/pull\/3\).*\[1 merged\]/);
  assert.match(rows[0], /&lt;f:select&gt; \\\| @<!-- -->someone \\\[x\\\]/);
  assert.match(rows[1], /Did \[this\].*`Go`.*\[2 merged\]\(https:\/\/github\.com\/b\/known\/pulls\?q=is%3Apr%20is%3Amerged%20author%3Ame\)/);
  assert.equal(contributionsTable({ login: 'me', upstream: { list: [] } }), '');
});

test('demo links cover exactly the pinned repos that have one', async () => {
  const { demoLinks } = await import('./themes/galaxy/readme.mjs');
  const line = demoLinks(sample);
  for (const r of sample.pinned) assert.equal(line.includes(`](${r.demo})`), Boolean(r.demo), r.name);
  assert.equal(demoLinks({ pinned: [] }), '');
});

test('no themed jargon is left in the images or the README', async () => {
  const { renderReadme } = await import('./readme.mjs');
  const theme = await import('./themes/galaxy/svg.mjs');
  const t = THEMES.dark;
  const template = readFileSync(new URL('./themes/galaxy/README.template.md', import.meta.url), 'utf8');
  const text = [
    hero(sample, t, realCfg), resultHeader(sample, t), resultRow(sample.pinned[0], 0, t, now), resultFooter(sample, t),
    stats(sample, t), upstreamLog(sample, t), orbits(sample, t, realCfg), galaxy(sample, t), footer(sample, t, 1, 1),
    queryButton('x', t), queryResult(okQuery, t),
  ].map((svg) => svg.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<(?!title)[^>]*>/g, ' ')).join(' ')
    + renderReadme(template, sample, realCfg, theme).replace(/https?:[^\s)"]*/g, '');
  assert.doesNotMatch(text, /\b(mission|docking|dockings|planets?|luminosity|telemetry|uplink|downlink|transmission|catalogued?|comms|orbital|spectral class)\b/i);
});

test('project descriptions in the config fit their row without being cut', () => {
  for (const [name, about] of Object.entries(realCfg.about)) assert.ok(measure(about, 13.5, 400) <= 412, `${name}: ${about}`);
});
