// Every folder in scripts/themes/ must work as a drop-in theme: switching
// "theme" in profile.config.json to it has to build without any other change.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { availableThemes, loadTheme } from './themes/index.mjs';

const build = fileURLToPath(new URL('./build.mjs', import.meta.url));
const MAX_BYTES = 100_000; // GitHub's image proxy gets slow on big SVGs

const themes = await availableThemes();

test('there is more than one theme to switch between', () => {
  assert.ok(themes.length > 1, `found only: ${themes.join(', ')}`);
});

for (const name of themes) {
  test(`theme "${name}" builds every image and its README from sample data`, async () => {
    const theme = await loadTheme(name);
    const out = mkdtempSync(join(tmpdir(), `theme-${name}-`));
    const readme = join(out, 'README.md');
    const run = spawnSync(process.execPath, [build, '--sample', '--theme', name, '--out', out, '--readme', readme], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);

    const md = readFileSync(readme, 'utf8');
    assert.doesNotMatch(md, /\{\{/, 'a README token was left unfilled');
    assert.match(md, /projects:start/);

    // image URLs name the theme, so a browser can't keep showing the last theme's cached images
    const urls = [...md.matchAll(/(?:src|srcset)="([^"]*\/blob\/(?:output|query)\/[^"]*)"/g)].map((m) => m[1]);
    assert.ok(urls.length > 0);
    for (const u of urls) assert.ok(u.endsWith(`?raw=true&amp;theme=${name}`), `${u} does not name the theme`);

    // every image the template shows was built, in both modes
    const template = readFileSync(new URL(`./themes/${name}/README.template.md`, import.meta.url), 'utf8');
    const files = new Set(readdirSync(out));
    for (const [, img] of template.matchAll(/\{\{img (\S+)/g)) {
      for (const mode of ['dark', 'light']) assert.ok(files.has(`${img}-${mode}.svg`), `template shows ${img}, but ${img}-${mode}.svg was not built`);
    }

    for (const f of files) {
      if (!f.endsWith('.svg')) continue;
      const svg = readFileSync(join(out, f), 'utf8');
      assert.ok(statSync(join(out, f)).size < MAX_BYTES, `${f} is over ${MAX_BYTES / 1000} kB`);
      assert.match(svg, /^<svg[\s>]/, `${f} does not start with <svg`);
      // GitHub's image proxy blocks external requests, so nothing may be fetched
      assert.doesNotMatch(svg, /(?:href|src)=["']https?:|url\(\s*["']?https?:/, `${f} loads something from the network`);
    }

    assert.ok([true, false, undefined].includes(theme.USES_SNAKE), 'USES_SNAKE must be true, false or left out');
    assert.equal(template.includes('github-contribution-grid-snake'), theme.USES_SNAKE === true,
      'the template shows the snake exactly when the theme sets USES_SNAKE = true');
  });
}
