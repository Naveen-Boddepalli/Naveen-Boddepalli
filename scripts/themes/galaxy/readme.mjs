// Galaxy's own README tokens (see scripts/readme.mjs):
//   {{scoring}}        how each score is calculated, and the accent colour bands
//   {{demos}}          a text link to every pinned project's live demo
//   {{contributions}}  one row per upstream repository, every entry linked. The
//                      write-ups come from `upstream` in profile.config.json
//
// {{demos}} and {{contributions}} follow the data, but only change when a pin, a
// demo URL or a merged PR does, so they don't cause a README commit every 6 hours.

import { ATTRIBUTES, RATING_MIN, RATING_MAX } from '../../ratings.mjs';
import { pct, bandRange } from '../common.mjs';
import { CLASSES, METRICS } from './spectral.mjs';

export function scoringTable() {
  return [
    '| Metric | Calculated from | Weight |',
    '| :--- | :--- | ---: |',
    ...ATTRIBUTES.map((a) => `| **${METRICS[a.key].metric}** | ${a.how} | ${pct(a.weight)} |`),
    '',
    '| Overall score | Accent colour |',
    '| :--- | :--- |',
    ...CLASSES.map((c, i) => `| ${bandRange(CLASSES, i, RATING_MIN, RATING_MAX)} | ${c.colour} |`),
  ].join('\n');
}

/** Plain text made safe inside a Markdown table cell or link. */
export const mdText = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/[\\`*_[\]|~]/g, '\\$&')
  .replace(/@/g, '@<!-- -->') // no accidental mentions
  .replace(/\s+/g, ' ');

export function demoLinks(d) {
  const links = d.pinned.filter((r) => r.demo).map((r) => `[${mdText(r.name)}](${encodeURI(r.demo)})`);
  return links.length ? `**Live demos:** ${links.join(' · ')}` : '';
}

const mergedIn = (repo, login) =>
  `https://github.com/${repo}/pulls?q=${encodeURIComponent(`is:pr is:merged author:${login}`)}`;

/**
 * Upstream repositories, most recently merged first. `cfg.upstream[repo]` is
 * { work, stack }, or null to leave the repository out. A repository without an
 * entry still shows up, described by its latest PR titles.
 */
export function contributionsTable(d, cfg = {}) {
  const notes = cfg.upstream ?? {};
  const repos = new Map();
  for (const p of d.upstream.list) {
    if (notes[p.repo] === null) continue;
    repos.set(p.repo, [...(repos.get(p.repo) ?? []), p]);
  }
  if (!repos.size) return '';
  const rows = [...repos].map(([repo, prs]) => {
    const note = notes[repo];
    const work = note?.work
      ?? prs.slice(0, 3).map((p) => `[${mdText(p.title)}](${p.url})`).join('; ');
    const stack = note?.stack?.length ? `<br/>${note.stack.map((s) => `\`${s}\``).join(' ')}` : '';
    return `| **[${mdText(repo)}](https://github.com/${repo})** | ${work}${stack} | [${prs.length} merged](${mergedIn(repo, d.login)}) |`;
  });
  return ['| Repository | What I changed | Pull requests |', '| :--- | :--- | :--- |', ...rows].join('\n');
}

export const readmeTokens = {
  scoring: scoringTable,
  demos: (args, d) => demoLinks(d),
  contributions: (args, d, cfg) => contributionsTable(d, cfg),
};
