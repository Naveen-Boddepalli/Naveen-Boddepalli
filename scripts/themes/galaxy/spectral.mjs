// Galaxy theme: names for the six scores from ratings.mjs, and the band the
// overall score falls in. Pure functions, no I/O. ratings.mjs itself is
// unchanged, so the other themes keep their numbers.
//
// The bands follow the O-B-A-F-G-K-M star colour sequence. The band sets the
// accent colour on every Galaxy image, so the profile shifts from red towards
// blue as the overall score grows. The letters stay in the code; the images and
// the README only show scores and colours.

import { ratings } from '../../ratings.mjs';

// Keyed by the ATTRIBUTES keys in ratings.mjs, in card order.
// Initials are unique: they tie each body in the hero chart to its row.
export const METRICS = {
  PAC: { metric: 'Recency', means: 'days since the last push' },
  FIN: { metric: 'Deployment', means: 'live demos and stars' },
  VIS: { metric: 'Languages', means: 'breadth of the codebase' },
  TEA: { metric: 'Upstream', means: 'PRs merged elsewhere' },
  STA: { metric: 'Volume', means: 'contributions this year' },
  COM: { metric: 'Streak', means: 'longest daily run' },
};

// Hottest first. Scores run 40–99 (see ratings.mjs). Accents are roughly the
// black-body colour of each class; light-mode accents are darkened to read on
// the cream star-atlas paper (checked for 4.5:1 contrast in galaxy.test.mjs).
export const CLASSES = [
  { letter: 'O', colour: 'blue', min: 92, dark: '#9bb0ff', light: '#2f4fd8' },
  { letter: 'B', colour: 'blue-white', min: 86, dark: '#aabfff', light: '#3556b8' },
  { letter: 'A', colour: 'white', min: 80, dark: '#e4e8ff', light: '#4b5a8a' },
  { letter: 'F', colour: 'yellow-white', min: 74, dark: '#fff1d6', light: '#7a5f22' },
  { letter: 'G', colour: 'yellow', min: 68, dark: '#ffe08a', light: '#8a6410' },
  { letter: 'K', colour: 'orange', min: 58, dark: '#ffb56b', light: '#a14d12' },
  { letter: 'M', colour: 'red', min: -Infinity, dark: '#ff8a65', light: '#ad3424' },
];

/** The band for an overall score, with the next band up (or null at the top). */
export function classify(ovr) {
  const i = CLASSES.findIndex((c) => ovr >= c.min);
  const cls = CLASSES[i];
  const next = i > 0 ? CLASSES[i - 1] : null;
  const reason = next
    ? `overall ${ovr}: ${cls.colour} accent, ${next.colour} from ${next.min}`
    : `overall ${ovr}: ${cls.colour} accent, the top band`;
  return { ...cls, next, reason };
}

/** { overall, cls, metrics: [{ key, metric, id, label, means, how, weight, value }] } */
export function chart(d, now) {
  const r = ratings(d, now);
  return {
    overall: r.overall,
    cls: classify(r.overall),
    metrics: r.attrs.map((a) => {
      const m = { metric: a.label, ...METRICS[a.key] };
      return { ...a, ...m, id: m.metric[0] };
    }),
  };
}
