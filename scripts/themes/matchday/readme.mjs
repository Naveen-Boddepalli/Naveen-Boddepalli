// Matchday's own README tokens (see scripts/readme.mjs):
//   {{ratings}}   how each rating is calculated, as a table

import { ATTRIBUTES } from '../../ratings.mjs';
import { pct } from '../common.mjs';

export function ratingsTable() {
  return [
    '| Rating | What it means | Calculated from | Weight in overall |',
    '| :--- | :--- | :--- | ---: |',
    ...ATTRIBUTES.map((a) => `| **${a.label}** (${a.key}) | ${a.means} | ${a.how} | ${pct(a.weight)} |`),
  ].join('\n');
}

export const readmeTokens = { ratings: ratingsTable };
