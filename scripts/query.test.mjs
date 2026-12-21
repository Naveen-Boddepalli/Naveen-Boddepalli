// node --test "scripts/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchProfile, normalize } from './data.mjs';
import { applyFallback } from './query/fallback.mjs';
import { executeQuery } from './query/worker.mjs';
import { sampleResponse } from './sample.mjs';
import { availableThemes, loadTheme } from './themes/index.mjs';

const queryCli = fileURLToPath(new URL('./query.mjs', import.meta.url));
const cfg = JSON.parse(readFileSync(new URL('./profile.config.json', import.meta.url), 'utf8'));

test('fetchProfile falls back to REST search when GraphQL upstream nodes are unusable', async () => {
  const sample = sampleResponse(new Date('2026-12-21T06:49:00Z'));
  const calls = [];
  const mockFetch = async (url) => {
    calls.push(url);
    if (url.endsWith('/graphql')) {
      return new Response(JSON.stringify({
        data: {
          user: sample.data.user,
          upstream: { issueCount: 0, nodes: [{}] },
        },
      }), { status: 200 });
    }
    return new Response(JSON.stringify({
      total_count: 1,
      items: [{
        title: 'Back up and transfer daily streaks without accounts',
        number: 22,
        html_url: 'https://github.com/PatchArcade/patch-arcade/pull/22',
        repository_url: 'https://api.github.com/repos/PatchArcade/patch-arcade',
        pull_request: { merged_at: '2026-12-19T16:49:40Z' },
      }],
    }), { status: 200 });
  };

  const resp = await fetchProfile('Naveen-Boddepalli', 'tok', new Date('2026-12-21T06:49:00Z'), mockFetch);
  assert.equal(calls.length, 2);
  assert.match(calls[1], /^https:\/\/api\.github\.com\/search\/issues\?/);
  const data = normalize(resp, cfg, new Date('2026-12-21T06:49:00Z'));
  assert.equal(data.upstream.prs, 1);
  assert.deepEqual(data.tables.upstream_prs, [{
    repo: 'PatchArcade/patch-arcade',
    title: 'Back up and transfer daily streaks without accounts',
    merged: '2026-12-19',
  }]);
});

test('fetchProfile skips REST when GraphQL already returns PR nodes and survives REST failure', async () => {
  const sample = sampleResponse(new Date('2026-12-21T06:49:00Z'));
  let calls = 0;
  await fetchProfile('Naveen-Boddepalli', 'tok', new Date('2026-12-21T06:49:00Z'), async () => {
    calls += 1;
    return new Response(JSON.stringify(sample), { status: 200 });
  });
  assert.equal(calls, 1);

  const emptyResp = await fetchProfile('Naveen-Boddepalli', 'tok', new Date('2026-12-21T06:49:00Z'), async (url) => {
    if (url.endsWith('/graphql')) {
      return new Response(JSON.stringify({ data: { user: sample.data.user, upstream: { issueCount: 0, nodes: [] } } }), { status: 200 });
    }
    return new Response('rate limited', { status: 403 });
  });
  assert.deepEqual(emptyResp.data.upstream.nodes, []);
});

test('applyFallback hydrates empty tables from cached profile data without overwriting live rows', () => {
  const live = normalize(sampleResponse(new Date('2026-12-21T06:49:00Z')), cfg);
  const cached = structuredClone(live);
  cached.tables.upstream_prs = [{ repo: 'org/repo', title: 'Cached PR', merged: '2026-12-19' }];
  cached.upstream = { prs: 1, repos: 1, list: [{ ...cached.tables.upstream_prs[0], number: 1, url: 'https://github.com/org/repo/pull/1' }] };

  const emptied = { ...live, upstream: { prs: 0, repos: 0, list: [] }, tables: { ...live.tables, upstream_prs: [] } };
  const hydrated = applyFallback(emptied, cached);
  assert.deepEqual(hydrated.tables.upstream_prs, cached.tables.upstream_prs);
  assert.equal(hydrated.upstream.prs, 1);
  assert.equal(hydrated.tables.projects.length, live.tables.projects.length);

  const preserved = applyFallback(live, cached);
  assert.equal(preserved.tables.upstream_prs.length, live.tables.upstream_prs.length);
  assert.notEqual(preserved.tables.upstream_prs[0].repo, 'org/repo');
});

test('executeQuery preserves projected columns when zero rows match and drops them on errors', () => {
  const emptyTables = { projects: [], languages: [], upstream_prs: [] };
  const explicit = executeQuery('SELECT repo, title, merged FROM upstream_prs ORDER BY merged DESC', emptyTables);
  assert.equal(explicit.error, null);
  assert.deepEqual(explicit.rows, []);
  assert.deepEqual(explicit.columns, ['repo', 'title', 'merged']);

  const star = executeQuery('SELECT * FROM upstream_prs', emptyTables);
  assert.equal(star.error, null);
  assert.deepEqual(star.columns, ['repo', 'title', 'merged']);

  const bad = executeQuery('SELECT name FROM missing_table', emptyTables);
  assert.ok(bad.error);
  assert.deepEqual(bad.columns, []);
});

test('all themes render empty results with column headers cleanly', async () => {
  const sampleQuery = {
    sql: 'SELECT repo, title, merged FROM upstream_prs ORDER BY merged DESC',
    author: 'sc-tech-developer',
    at: '2026-12-21T06:49:43.285Z',
    rows: [],
    columns: ['repo', 'title', 'merged'],
    error: null,
    stages: ['parse', 'plan', 'optimize', 'lock', 'buffer', 'execute', 'result'],
    ms: 5.7,
  };
  for (const name of await availableThemes()) {
    const theme = await loadTheme(name);
    for (const mode of ['dark', 'light']) {
      const svg = theme.queryResult(sampleQuery, theme.THEMES[mode]);
      assert.match(svg, /^<svg[\s>]/, `${name} ${mode}`);
      assert.doesNotMatch(svg, /NaN|undefined/, `${name} ${mode}`);
      assert.match(svg, /repo|REPO/, `${name} ${mode} should include column header`);
    }
  }
});

test('query CLI runs upstream_prs query with sample data and preserves columns on 0-row matches', () => {
  const out = mkdtempSync(join(tmpdir(), 'query-cli-'));
  const run = spawnSync(
    process.execPath,
    [queryCli, '--dir', out, '--sample', '--sql', 'SELECT repo, title, merged FROM upstream_prs ORDER BY merged DESC', '--author', 'sc-tech-developer'],
    { encoding: 'utf8' },
  );
  assert.equal(run.status, 0, run.stderr);
  const last = JSON.parse(readFileSync(join(out, 'last-query.json'), 'utf8'));
  assert.equal(last.error, null);
  assert.equal(last.rows.length, 5);
  assert.deepEqual(last.columns, ['repo', 'title', 'merged']);

  const emptyOut = mkdtempSync(join(tmpdir(), 'query-cli-empty-'));
  const emptyRun = spawnSync(
    process.execPath,
    [queryCli, '--dir', emptyOut, '--sample', '--sql', 'SELECT name, lang FROM projects WHERE stars = 999999', '--author', 'sc-tech-developer'],
    { encoding: 'utf8' },
  );
  assert.equal(emptyRun.status, 0, emptyRun.stderr);
  const emptyLast = JSON.parse(readFileSync(join(emptyOut, 'last-query.json'), 'utf8'));
  assert.equal(emptyLast.error, null);
  assert.deepEqual(emptyLast.rows, []);
  assert.deepEqual(emptyLast.columns, ['name', 'lang']);
});
