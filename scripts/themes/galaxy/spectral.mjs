// Galaxy theme: the six ratings from ratings.mjs as planets b–g of a star
// system, and the overall rating as the star's spectral class. Pure functions,
// no I/O. ratings.mjs itself is unchanged, so the other themes keep their numbers.
//
// Classes follow the real O-B-A-F-G-K-M sequence (hottest first). A higher
// overall rating makes a hotter star, and the class sets the accent colour on
// every Galaxy image, so the profile shifts from red towards blue as it grows.

import { ratings } from '../../ratings.mjs';

// Keyed by the ATTRIBUTES keys in ratings.mjs, in card order.
export const PLANETS = {
  PAC: 'Orbital velocity',
  FIN: 'Payload delivered',
  VIS: 'Range',
  TEA: 'Docking',
  STA: 'Endurance',
  COM: 'Stable orbit',
};

// Exoplanet convention: the star is "a", its planets are b, c, d, ...
export const DESIGNATIONS = ['b', 'c', 'd', 'e', 'f', 'g'];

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

/** The spectral class for an overall rating, with the next hotter class (or null for O). */
export function classify(ovr) {
  const i = CLASSES.findIndex((c) => ovr >= c.min);
  const cls = CLASSES[i];
  const next = i > 0 ? CLASSES[i - 1] : null;
  const reason = next
    ? `${cls.letter}-class: luminosity ${ovr}, ${next.letter}-class at ${next.min}`
    : `${cls.letter}-class: luminosity ${ovr}, the hottest class`;
  return { ...cls, next, reason };
}

/** { overall, cls, planets: [{ key, planet, designation, label, means, how, weight, value }] } */
export function chart(d, now) {
  const r = ratings(d, now);
  return {
    overall: r.overall,
    cls: classify(r.overall),
    planets: r.attrs.map((a, i) => ({ ...a, planet: PLANETS[a.key] ?? a.label, designation: DESIGNATIONS[i] })),
  };
}
