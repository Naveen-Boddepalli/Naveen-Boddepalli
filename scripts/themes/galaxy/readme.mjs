// Galaxy's own README tokens (see scripts/readme.mjs):
//   {{spectral}}  how each planet is rated, and the spectral class bands

import { ATTRIBUTES, RATING_MIN, RATING_MAX } from '../../ratings.mjs';
import { pct, bandRange } from '../common.mjs';
import { CLASSES, PLANETS, DESIGNATIONS } from './spectral.mjs';

export function spectralTable() {
  return [
    '| Planet | What it measures | Calculated from | Weight in luminosity |',
    '| :--- | :--- | :--- | ---: |',
    ...ATTRIBUTES.map((a, i) => `| *${DESIGNATIONS[i]}* · **${PLANETS[a.key]}** | ${a.means} | ${a.how} | ${pct(a.weight)} |`),
    '',
    '| Spectral class | Star colour | Luminosity |',
    '| :--- | :--- | :--- |',
    ...CLASSES.map((c, i) => `| **${c.letter}** | ${c.colour} | ${bandRange(CLASSES, i, RATING_MIN, RATING_MAX)} |`),
  ].join('\n');
}

export const readmeTokens = { spectral: spectralTable };
