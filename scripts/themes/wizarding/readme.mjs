// Wizarding's own README tokens (see scripts/readme.mjs):
//   {{owls}}      how each subject is graded, and the grade bands
//   {{sorting}}   which subjects each house is sorted on

import { ATTRIBUTES, RATING_MIN, RATING_MAX } from '../../ratings.mjs';
import { pct, bandRange } from '../common.mjs';
import { GRADES, SUBJECTS } from './owls.mjs';
import { HOUSES } from './sorting.mjs';

export function owlsTable() {
  return [
    '| Subject | What it measures | Calculated from | Weight in overall |',
    '| :--- | :--- | :--- | ---: |',
    ...ATTRIBUTES.map((a) => `| **${SUBJECTS[a.key]}** | ${a.means} | ${a.how} | ${pct(a.weight)} |`),
    '',
    '| Grade | Score |',
    '| :--- | :--- |',
    ...GRADES.map((g, i) => `| **${g.letter}** · ${g.name} | ${bandRange(GRADES, i, RATING_MIN, RATING_MAX)} |`),
  ].join('\n');
}

export function sortingTable() {
  const means = Object.fromEntries(ATTRIBUTES.map((a) => [a.key, a.means]));
  return [
    '| House | Sorted for | Score is the mean of |',
    '| :--- | :--- | :--- |',
    ...HOUSES.map((h) => `| **${h.name}** | ${h.trait} | ${h.from.map((k) => `${SUBJECTS[k]} (${means[k]})`).join(' and ')} |`),
  ].join('\n');
}

export const readmeTokens = { owls: owlsTable, sorting: sortingTable };
