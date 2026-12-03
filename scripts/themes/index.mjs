// Picks the renderer set named by `theme` in profile.config.json.
// To switch themes, change that one value (or run `node scripts/theme.mjs <name>`).
// To add one, drop a folder in here; see README.md in this folder.
//
// A theme lives in scripts/themes/<name>/ with a README.template.md and an svg.mjs that exports:
//   THEMES          { dark, light } colour tokens, passed back to every renderer
//   hero, resultHeader, resultRow, resultFooter, stats, upstreamLog,
//   linkButton, queryButton, queryResult, footer
// and optionally
//   extras(d, cfg, now) -> { imageName: (t) => svgString }  for theme-only images
//   prepare(d, cfg, now) -> { dark, light }  tokens adjusted to the data (used instead of THEMES)
//   readmeTokens     { name: (args, d, cfg) => string }  theme-only {{tokens}} for the template
//   USES_SNAKE       true if the template shows the contribution snake, so CI generates it

import { access, readdir } from 'node:fs/promises';

export const DEFAULT_THEME = 'psql';

export const REQUIRED = [
  'THEMES', 'hero', 'resultHeader', 'resultRow', 'resultFooter', 'stats',
  'upstreamLog', 'linkButton', 'queryButton', 'queryResult', 'footer',
];

const exists = (url) => access(url).then(() => true, () => false);

/** Every folder in here that has an svg.mjs, sorted. */
export async function availableThemes() {
  const entries = await readdir(new URL('./', import.meta.url), { withFileTypes: true });
  const dirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);
  const ok = await Promise.all(dirs.map((n) => exists(new URL(`./${n}/svg.mjs`, import.meta.url))));
  return dirs.filter((_, i) => ok[i]).sort();
}

export async function loadTheme(name = DEFAULT_THEME) {
  const known = await availableThemes();
  if (!known.includes(name)) {
    throw new Error(`Unknown theme "${name}" in profile.config.json. Available: ${known.join(', ')}`);
  }
  const mod = await import(new URL(`./${name}/svg.mjs`, import.meta.url));
  const missing = REQUIRED.filter((k) => !(k in mod));
  if (missing.length) throw new Error(`Theme "${name}" is missing exports: ${missing.join(', ')}`);
  if (!mod.THEMES.dark || !mod.THEMES.light) throw new Error(`Theme "${name}" must define THEMES.dark and THEMES.light`);
  if (!(await exists(new URL(`./${name}/README.template.md`, import.meta.url)))) {
    throw new Error(`Theme "${name}" has no README.template.md`);
  }
  return mod;
}
