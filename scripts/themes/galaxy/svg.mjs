// "galaxy" theme: the profile as a newly catalogued star system. Dark mode is
// deep space, light mode a printed star atlas. Plain SVG with CSS animation
// only, so it survives GitHub's image proxy. Text uses a subset of Space
// Grotesk (SIL OFL 1.1, see fonts/OFL.txt) embedded as base64.
//
// Original artwork built from real astronomy (spectral classes, exoplanet
// designations): no franchise names, ships or logos. The spectral class comes
// from the data (spectral.mjs), so the accent colour can change between builds.

import { readFileSync } from 'node:fs';
import { esc, clip, ago } from '../common.mjs';
import { chart, classify } from './spectral.mjs';
import { spiralPoints, project, levels } from './spiral.mjs';

const BASE = {
  dark: {
    galaxy: true, mode: 'dark', bg: '#05060f', panel: '#0d0f24', fg: '#e6e9ff', dim: '#8a90b8',
    line: '#e6e9ff', lineOp: 0.14, go: '#5ef2a2', red: '#ff7b72', onAccent: '#05060f',
    nebula: ['#4a2f8f', '#1f4a8f'], nebulaOp: 0.32, planetHi: '#f4f5ff', planetLo: '#5b6190',
  },
  light: {
    galaxy: true, mode: 'light', bg: '#f4efe3', panel: '#fbf8f0', fg: '#16213e', dim: '#5a6178',
    line: '#16213e', lineOp: 0.12, go: '#1a7f37', red: '#a3262a', onAccent: '#fbf8f0',
    nebula: ['#c9b8e8', '#b8cce8'], nebulaOp: 0.28, planetHi: '#6b7594', planetLo: '#16213e',
  },
};

const withClass = (t, cls) => ({ ...t, cls: cls.letter, accent: cls[t.mode] });

/** Base tokens with a mid-range class; build.mjs replaces them via prepare(). */
export const THEMES = { dark: withClass(BASE.dark, classify(70)), light: withClass(BASE.light, classify(70)) };

/** Classifies the star once per build so every image carries its accent. */
export function prepare(d, cfg, now) {
  const { cls } = chart(d, now);
  return { dark: withClass(BASE.dark, cls), light: withClass(BASE.light, cls) };
}

const W = 1000;
const SANS = `GalaxyDisplay, 'Space Grotesk', -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif`;
export const MONO = `ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace`;

// ── embedded font + its advance widths (em units) for layout ────────────────
const FONT_B64 = readFileSync(new URL('./fonts/spacegrotesk-subset.woff2', import.meta.url)).toString('base64');
const METRICS = JSON.parse(readFileSync(new URL('./fonts/spacegrotesk-metrics.json', import.meta.url), 'utf8'));

/** Width in px of `text` set in the display face, including letter-spacing. */
export function measure(text, size, weight = 700, spacing = 0) {
  const table = METRICS[String(weight)] ?? METRICS['700'];
  let em = 0, n = 0;
  for (const ch of String(text)) { em += table[ch] ?? 0.6; n++; }
  return em * size + spacing * n;
}

/** Largest font size <= `size` at which `text` fits in `maxW`. */
export const fit = (text, maxW, size, weight = 700, spacing = 0) =>
  Math.min(size, Math.floor((size * (maxW - spacing * [...String(text)].length)) / Math.max(1, measure(text, size, weight))));

/** `text` cut with an ellipsis so it fits in `maxW` at a fixed size. */
export function clipW(text, maxW, size, weight = 400) {
  let s = String(text);
  if (measure(s, size, weight) <= maxW) return s;
  while (s.length > 1 && measure(`${s}…`, size, weight) > maxW) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

// ── background: seeded star field, nebula (dark) or atlas grid (light) ──────
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);

/** Small LCG so the sky is the same on every build (no churn on the output branch). */
function rng(seed) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

function starField(w, h, t, seed) {
  const rnd = rng(seed);
  const n = Math.round((w * h) / (t.mode === 'dark' ? 2600 : 5200));
  return Array.from({ length: n }, (_, i) => {
    const x = (rnd() * w).toFixed(1), y = (rnd() * h).toFixed(1);
    const r = (t.mode === 'dark' ? 0.35 + rnd() ** 3 * 1.4 : 0.5 + rnd() ** 3 * 1.1).toFixed(2);
    const op = (t.mode === 'dark' ? 0.2 + rnd() * 0.6 : 0.25 + rnd() * 0.35).toFixed(2);
    const tw = t.mode === 'dark' && i % 6 === 0 ? ` class="twinkle" style="animation-delay:${(rnd() * 5).toFixed(2)}s"` : '';
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${t.fg}" opacity="${op}"${tw}/>`;
  }).join('');
}

function atlasGrid(w, h, t) {
  if (t.mode !== 'light') return '';
  const xs = [], ys = [];
  for (let x = 100; x < w; x += 100) xs.push(`<line x1="${x}" x2="${x}" y1="0" y2="${h}"/>`);
  for (let y = 100; y < h; y += 100) ys.push(`<line x1="0" x2="${w}" y1="${y}" y2="${y}"/>`);
  return `<g stroke="${t.fg}" stroke-opacity=".07" stroke-dasharray="1 5">${xs.join('')}${ys.join('')}</g>`;
}

function frame({ w = W, h, t, title, body, css = '', defs = '', seed = 1 }) {
  const rnd = rng(seed + 7);
  const blob = (i) => {
    const cx = (0.15 + rnd() * 0.7) * w, cy = (0.2 + rnd() * 0.6) * h, rx = (0.25 + rnd() * 0.2) * w, ry = (0.35 + rnd() * 0.3) * h;
    return `<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${rx.toFixed(0)}" ry="${ry.toFixed(0)}" fill="url(#neb${i})" opacity="${t.nebulaOp}"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
@font-face { font-family: GalaxyDisplay; font-weight: 400 700; src: url(data:font/woff2;base64,${FONT_B64}) format('woff2'); }
text { font-family: ${SANS}; font-size: 14px; fill: ${t.fg}; }
.m { font-family: ${MONO}; }
.dim { fill: ${t.dim}; } .acc { fill: ${t.accent}; } .go { fill: ${t.go}; }
@keyframes rise { from { opacity: 0; transform: translateY(10px); } }
@keyframes fade { from { opacity: 0; } }
@keyframes pulse { 50% { opacity: .3; } }
@keyframes twinkle { 50% { opacity: .08; } }
@keyframes spin { to { transform: rotate(360deg); } }
.pulse { animation: pulse 1.8s ease-in-out infinite; }
.twinkle { animation: twinkle 5s ease-in-out infinite; }
${css}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
<defs>
<clipPath id="edge"><rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="10"/></clipPath>
<radialGradient id="neb0"><stop offset="0" stop-color="${t.nebula[0]}"/><stop offset="1" stop-color="${t.nebula[0]}" stop-opacity="0"/></radialGradient>
<radialGradient id="neb1"><stop offset="0" stop-color="${t.nebula[1]}"/><stop offset="1" stop-color="${t.nebula[1]}" stop-opacity="0"/></radialGradient>
${defs}
</defs>
<g clip-path="url(#edge)">
<rect width="${w}" height="${h}" fill="${t.bg}"/>
${h >= 150 ? blob(0) + blob(1) : ''}
${atlasGrid(w, h, t)}
${starField(w, h, t, seed)}
</g>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="10" fill="none" stroke="${t.line}" stroke-opacity="${t.lineOp + 0.1}"/>
${body}
</svg>
`;
}

// ── shared bits ─────────────────────────────────────────────────────────────
const label = (x, y, text, anchor = 'start', cls = 'dim', size = 10.5) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}" style="font-size:${size}px;font-weight:700;letter-spacing:2px">${esc(text)}</text>`;

const initials = (name) => name.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

const DAY_FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// ── hero: the system card. The star is the overall rating, the six planets
// are the ratings. Orbits are circles squashed into tilted ellipses; each
// planet counter-rotates and un-squashes so it stays round and upright. ──────
const TILT = -14, SQ = 0.38;
const PHASES = [0.08, 0.58, 0.31, 0.84, 0.17, 0.66]; // starting angle per planet, as a fraction of a turn

export function hero(d, base, cfg = {}) {
  const now = new Date(d.generatedAt);
  const c = chart(d, now);
  const t = withClass(base, c.cls); // the hero always shows its own class
  const gx = cfg.galaxy ?? {};
  const deal = gx.deal ?? cfg.wizarding?.deal ?? cfg.matchday?.deal ?? 'internship';
  const available = /open|available|looking|seeking/i.test(d.status ?? '');
  const firstName = d.name.split(/\s+/)[0];
  const seed = hash(d.login);
  const h = 520;

  // left: the system
  const CX = 258, CY = 276, R0 = 118, DR = 24, STAR = 34;
  const orbits = c.planets.map((p, i) => {
    const R = R0 + i * DR;
    const period = (26 * (R / R0) ** 1.5).toFixed(1); // Kepler-ish: outer planets are slower
    const pr = (5 + ((p.value - 40) / 59) * 8).toFixed(1);
    const a = (PHASES[i] * 360).toFixed(1);
    const spin = `animation: spin ${period}s linear infinite`;
    return {
      ring: `<circle r="${R}" fill="none" stroke="${t.fg}" stroke-opacity="${t.mode === 'dark' ? 0.22 : 0.3}" stroke-dasharray="${i % 2 ? '2 5' : '1 0'}" vector-effect="non-scaling-stroke"/>`,
      planet: `<g transform="rotate(${a})"><g style="${spin}"><g transform="translate(${R} 0)"><g style="${spin}; animation-direction: reverse"><g transform="rotate(${-a}) scale(1 ${(1 / SQ).toFixed(4)}) rotate(${-TILT})">
<circle r="${pr}" fill="url(#planet)"/>
<circle r="${pr}" fill="none" stroke="${t.accent}" stroke-opacity=".55"/>
<text x="${(+pr + 6).toFixed(1)}" y="4.5" style="font-size:12.5px"><tspan class="dim" style="font-style:italic">${p.designation}</tspan> <tspan style="font-weight:700">${p.value}</tspan></text>
</g></g></g></g></g>`,
    };
  });
  const squash = `translate(${CX} ${CY}) rotate(${TILT}) scale(1 ${SQ})`;
  const calloutY = 128;
  const classText = `${c.cls.letter}-CLASS STAR · LUMINOSITY ${c.overall}`;
  const system = `<g style="animation: fade .8s ease-out backwards">
<text x="32" y="58" style="font-size:22px;font-weight:700;letter-spacing:1px">THE ${esc(firstName.toUpperCase())} SYSTEM</text>
<text x="32" y="80" class="dim" style="font-size:13px">six planets, each a rating from public GitHub data</text>
<line x1="${CX}" x2="${CX}" y1="${calloutY + 10}" y2="${CY - STAR - 8}" stroke="${t.accent}" stroke-opacity=".6" stroke-dasharray="2 3"/>
${label(CX, calloutY, classText, 'middle', 'acc', 11)}
<g transform="${squash}">${orbits.map((o) => o.ring).join('')}</g>
<circle cx="${CX}" cy="${CY}" r="${STAR * 2.8}" fill="url(#glow)" class="glow"/>
<circle cx="${CX}" cy="${CY}" r="${STAR}" fill="${t.accent}"/>
<circle cx="${CX}" cy="${CY}" r="${STAR}" fill="url(#core)"/>
<text x="${CX}" y="${CY + 9}" text-anchor="middle" style="font-size:26px;font-weight:700;fill:${t.onAccent}">${c.overall}</text>
<g transform="${squash}">${orbits.map((o) => o.planet).join('\n')}</g>
${label(CX, h - 50, 'RE-CHARTED FROM GITHUB EVERY 6 HOURS', 'middle')}
<text x="${CX}" y="${h - 30}" text-anchor="middle" class="dim" style="font-size:12.5px">${esc(DAY_FMT.format(now))}</text>
</g>`;

  // right: the catalogue entry
  const PL = 524, PT = 28, PW = W - PL - 28, PH = h - 56;
  const PX = PL + 26, PR = PL + PW - 26, CW = PR - PX;
  const statusText = available ? `ACCEPTING MISSIONS · ${deal.toUpperCase()}` : String(d.status ?? '').toUpperCase();
  const badgeW = Math.ceil(30 + measure(statusText, 11.5, 700, 1.5) + 12);
  const rowY = (i) => PT + 220 + i * 36;
  const BAR0 = PX + 214, BAR1 = PR - 40;
  const rows = c.planets.map((p, i) => {
    const y = rowY(i);
    const fill = ((BAR1 - BAR0) * (p.value - 40)) / 59;
    return `<g style="animation: fade .5s ease-out ${(0.5 + i * 0.1).toFixed(2)}s backwards">
<circle cx="${PX + 9}" cy="${y - 5}" r="9" fill="none" stroke="${t.accent}" stroke-width="1.3"/>
<text x="${PX + 9}" y="${y - 1}" text-anchor="middle" class="acc" style="font-size:12.5px;font-weight:700;font-style:italic">${p.designation}</text>
<text x="${PX + 28}" y="${y}" style="font-size:${fit(p.planet, BAR0 - PX - 40, 15)}px;font-weight:700">${esc(p.planet)}</text>
<text x="${PX + 28}" y="${y + 15}" class="dim" style="font-size:${fit(p.means, BAR0 - PX - 40, 12.5, 400)}px">${esc(p.means)}</text>
<rect x="${BAR0}" y="${y - 7}" width="${BAR1 - BAR0}" height="3" rx="1.5" fill="${t.fg}" fill-opacity=".12"/>
<rect x="${BAR0}" y="${y - 7}" width="${fill.toFixed(1)}" height="3" rx="1.5" fill="${t.accent}" class="bar" style="animation-delay:${(0.6 + i * 0.1).toFixed(2)}s"/>
<text x="${PR}" y="${y}" text-anchor="end" style="font-size:20px;font-weight:700">${p.value}</text>
</g>`;
  }).join('\n');
  const divY = rowY(5) + 30;
  const panel = `<g style="animation: rise .7s ease-out .1s backwards">
<rect x="${PL}" y="${PT}" width="${PW}" height="${PH}" rx="10" fill="${t.panel}" fill-opacity="${t.mode === 'dark' ? 0.82 : 0.88}"/>
<rect x="${PL + 0.5}" y="${PT + 0.5}" width="${PW - 1}" height="${PH - 1}" rx="10" fill="none" stroke="${t.line}" stroke-opacity="${t.lineOp + 0.08}"/>
<rect x="${PL}" y="${PT + 14}" width="3" height="22" fill="${t.accent}"/>
${label(PX, PT + 30, `CATALOGUE ENTRY · ${initials(d.name)} ${d.year}`, 'start', 'acc', 11)}
<text x="${PX}" y="${PT + 74}" style="font-size:${fit(d.name, CW, 34)}px;font-weight:700">${esc(d.name)}</text>
<text x="${PX}" y="${PT + 98}" class="dim" style="font-size:${fit(d.role ?? "", CW, 14, 400)}px">${esc(d.role ?? "")}</text>
<g transform="translate(${PX} ${PT + 114})">
  <rect x="0.5" y="0.5" width="${badgeW}" height="28" rx="14" fill="none" stroke="${available ? t.go : t.dim}" stroke-opacity=".9"/>
  <circle cx="16" cy="14.5" r="4.5" fill="${available ? t.go : t.dim}" class="${available ? 'pulse' : ''}"/>
  <text x="30" y="19" class="${available ? 'go' : 'dim'}" style="font-size:11.5px;font-weight:700;letter-spacing:1.5px">${esc(statusText)}</text>
</g>
${label(PX, PT + 184, 'PLANET')}${label(BAR0, PT + 184, 'MEASURES')}${label(PR, PT + 184, 'RATING', 'end')}
${rows}
<line x1="${PX}" x2="${PR}" y1="${divY}" y2="${divY}" stroke="${t.line}" stroke-opacity="${t.lineOp + 0.06}"/>
<circle cx="${PX + 6}" cy="${divY + 22}" r="6" fill="${t.accent}"/>
${label(PX + 20, divY + 26, `${c.cls.letter}-CLASS · ${c.cls.colour.toUpperCase()}`, 'start', 'acc', 12)}
<text x="${PR}" y="${divY + 26}" text-anchor="end" class="dim" style="font-size:12.5px">${esc(c.cls.next ? `${c.cls.next.letter}-class at luminosity ${c.cls.next.min}` : 'the hottest class')}</text>
</g>`;

  const defs = `<radialGradient id="glow"><stop offset=".3" stop-color="${t.accent}" stop-opacity="${t.mode === 'dark' ? 0.45 : 0.3}"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>
<radialGradient id="core" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity="${t.mode === 'dark' ? 0.55 : 0.25}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="planet" cx=".35" cy=".32" r=".75"><stop offset="0" stop-color="${t.planetHi}"/><stop offset="1" stop-color="${t.planetLo}"/></radialGradient>`;
  const css = `.glow { transform-box: fill-box; transform-origin: center; animation: breathe 7s ease-in-out infinite; }
@keyframes breathe { 50% { transform: scale(1.08); opacity: .8; } }
.bar { transform-box: fill-box; transform-origin: left center; animation: grow .9s cubic-bezier(.3,.6,.3,1) backwards; }
@keyframes grow { from { transform: scaleX(0); } }`;
  const alt = `Star system card for ${d.name}: a ${c.cls.letter}-class (${c.cls.colour}) star with luminosity ${c.overall}, the overall rating. `
    + `Planets: ${c.planets.map((p) => `${p.designation} ${p.planet} ${p.value} (${p.means})`).join(', ')}. `
    + `${available ? `Accepting missions: ${deal}.` : d.status ?? ''}`;
  return frame({ h, t, title: alt, body: system + panel, defs, css, seed });
}

// ── section bits ────────────────────────────────────────────────────────────
const DAY = 86400000;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fmt = (v) => (typeof v === 'number' ? v.toLocaleString('en-US') : String(v ?? '-'));

/** Section heading: bold title with a small dim kicker after it. */
function heading(t, x, y, title, kicker = '') {
  const tw = measure(title, 22, 700, 1);
  return `<text x="${x}" y="${y}" style="font-size:22px;font-weight:700;letter-spacing:1px">${esc(title)}</text>
${kicker ? `<text x="${Math.ceil(x + tw + 14)}" y="${y - 1}" class="dim" style="font-size:13px">${esc(kicker)}</text>` : ''}`;
}

/** A translucent console panel, so rows and tiles sit above the star field. */
const panel = (t, x, y, w, h, rx = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${t.panel}" fill-opacity="${t.mode === 'dark' ? 0.78 : 0.86}"/>
<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${rx}" fill="none" stroke="${t.line}" stroke-opacity="${t.lineOp + 0.04}"/>`;

// four-point star, drawn so it doesn't depend on a font
const sparkle = (x, y, r, color, extra = '') =>
  `<path d="M ${x} ${y - r} Q ${x} ${y} ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} Q ${x} ${y} ${x - r} ${y} Q ${x} ${y} ${x} ${y - r} Z" fill="${color}"${extra}/>`;

// small "go there" arrow
const arrow = (x, y, color) =>
  `<path d="M ${x} ${y + 7} L ${x + 7} ${y} M ${x + 2} ${y} H ${x + 7} V ${y + 5}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>`;

/** Apparent magnitude from GitHub stars: brighter (lower) with more stars, 6.0 for none. */
export const magnitude = (stars) => Math.max(-1.5, 6 - 2.5 * Math.log10(1 + Math.max(0, stars)));

// ── star catalogue: one clickable entry per pinned repo ─────────────────────
// Column x positions shared by the header and every row.
const COL = { num: 32, name: 124, lang: 560, signal: 716, key: 862 };

export function resultHeader(d, t) {
  const h = 66;
  const body = `${heading(t, COL.num, 34, 'STAR CATALOGUE', 'pinned repos · open an entry to read its source')}
${label(COL.num, 58, 'ENTRY')}${label(COL.name, 58, 'STAR')}${label(COL.lang, 58, 'SPECTRUM')}${label(COL.signal, 58, 'LAST SIGNAL')}${label(COL.key, 58, 'DOCKING PORT')}`;
  return frame({ h, t, title: 'Star catalogue: pinned projects', body, seed: hash(d.login) + 11 });
}

export function resultRow(r, i, t, now = new Date()) {
  const h = 70, delay = (0.1 + i * 0.1).toFixed(2);
  const days = Math.max(0, Math.floor((now - new Date(r.pushedAt)) / DAY));
  const fresh = days <= 14 ? t.go : days <= 60 ? t.accent : t.dim;
  const mag = magnitude(r.stars);
  const tint = r.lang?.color || t.accent;
  const glyphR = Math.round((5 + (6 - mag) * 1.1) * 10) / 10; // 5 for no stars, bigger as it brightens
  const name = clip(r.name, 34);
  const nameSize = Math.min(19, fit(name, 400, 19));
  const nameW = measure(name, nameSize);
  const starCount = r.stars > 0
    ? `${sparkle(COL.name + nameW + 16, 25, 6, t.accent)}<text x="${COL.name + nameW + 26}" y="30" class="acc" style="font-size:13px;font-weight:700">${r.stars}</text>`
    : '';
  const spectrum = r.lang
    ? `<circle cx="${COL.lang + 5}" cy="35" r="5" fill="${r.lang.color || t.dim}"/><text x="${COL.lang + 17}" y="40" style="font-size:14px">${esc(clip(r.lang.name, 16))}</text>`
    : `<text x="${COL.lang}" y="40" class="dim" style="font-size:14px">-</text>`;
  const live = Boolean(r.demo);
  const c = live ? t.accent : t.dim, pillText = live ? 'LIVE DEMO' : 'SOURCE';
  const pillW = 108, px = COL.key, textW = measure(pillText, 11, 700, 1.5);
  const pill = `<rect x="${px}" y="22" width="${pillW}" height="26" rx="13" fill="${c}" fill-opacity="${live ? 0.14 : 0}" stroke="${c}"/>
<text x="${(px + (pillW - textW - 12) / 2).toFixed(1)}" y="39.5" style="font-size:11px;font-weight:700;letter-spacing:1.5px;fill:${c}">${pillText}</text>
${arrow(px + (pillW + textW - 12) / 2 + 5, 28.5, c)}`;
  const body = `
<g style="animation: rise .45s ease-out ${delay}s backwards">
  ${panel(t, 14, 5, W - 28, h - 10)}
  <text x="${COL.num}" y="31" class="acc m" style="font-size:13px;font-weight:700">${esc(`#${String(i + 1).padStart(2, '0')}`)}</text>
  <text x="${COL.num}" y="52" class="dim m" style="font-size:11.5px">mag ${mag.toFixed(1)}</text>
  <circle cx="${COL.name - 26}" cy="35" r="${(glyphR * 2.2).toFixed(1)}" fill="url(#halo${i})"/>
  ${sparkle(COL.name - 26, 35, glyphR, tint, ' class="twinkle"')}
  <text x="${COL.name}" y="31" style="font-size:${nameSize}px;font-weight:700">${esc(name)}</text>
  ${starCount}
  <text x="${COL.name}" y="52" class="dim" style="font-size:13.5px">${esc(clipW(r.about, COL.lang - COL.name - 24, 13.5))}</text>
  ${spectrum}
  <circle cx="${COL.signal + 5}" cy="35" r="5" fill="${fresh}"${days <= 14 ? ' class="pulse"' : ''}/>
  <text x="${COL.signal + 17}" y="40" style="font-size:14px">${esc(ago(r.pushedAt, now))}</text>
  ${pill}
</g>`;
  const defs = `<radialGradient id="halo${i}"><stop offset="0" stop-color="${tint}" stop-opacity=".45"/><stop offset="1" stop-color="${tint}" stop-opacity="0"/></radialGradient>`;
  const alt = `Catalogue entry ${i + 1}: ${r.name}. ${r.about}.${r.lang ? ` ${r.lang.name}.` : ''} ${plural(r.stars, 'star')}. Last pushed ${ago(r.pushedAt, now)}.${live ? ' Has a live demo.' : ''}`;
  return frame({ h, t, title: alt, body, defs, seed: 101 + i });
}

export function resultFooter(d, t) {
  const n = d.pinned.length;
  const text = `${plural(n, 'star')} catalogued  ·  ${plural(d.ownRepos, 'public repo')}  ·  ${d.liveDemos} with live demos`.toUpperCase();
  const body = `${label(COL.num, 28, text, 'start', 'dim', 11.5)}
<circle cx="${COL.signal + 5}" cy="23.5" r="4" fill="${t.go}"/><text x="${COL.signal + 15}" y="28" class="dim" style="font-size:12px">≤ 14 d</text>
<circle cx="${COL.signal + 70}" cy="23.5" r="4" fill="${t.accent}"/><text x="${COL.signal + 80}" y="28" class="dim" style="font-size:12px">≤ 60 d</text>`;
  return frame({ h: 44, t, title: `${n} pinned projects`, body, seed: hash(d.login) + 12 });
}

// ── flight telemetry: stats as a console readout ────────────────────────────
const ORDINAL_DAY = (now) => Math.floor((now - Date.UTC(now.getUTCFullYear(), 0, 0)) / DAY);

/** Weekly contribution totals for the last `weeks` weeks, oldest first. */
function weekly(calendar = [], weeks = 12) {
  const days = calendar.slice(-weeks * 7);
  return Array.from({ length: weeks }, (_, i) => days.slice(i * 7, i * 7 + 7).reduce((s, x) => s + x.count, 0));
}

function sparkline(values, x, y, w, h, t) {
  if (values.length < 2) return '';
  const max = Math.max(1, ...values), step = w / (values.length - 1);
  const pts = values.map((v, i) => `${(x + i * step).toFixed(1)},${(y + h - (v / max) * h).toFixed(1)}`);
  return `<polyline points="${pts.join(' ')}" fill="none" stroke="${t.accent}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" class="trace"/>
<polygon points="${x},${y + h} ${pts.join(' ')} ${x + w},${y + h}" fill="${t.accent}" fill-opacity=".1"/>
<circle cx="${(x + w).toFixed(1)}" cy="${pts.at(-1).split(',')[1]}" r="3" fill="${t.accent}" class="pulse"/>`;
}

export function stats(d, t) {
  const X = 32, R = W - 32;
  const now = new Date(d.generatedAt);
  const tiles = [
    ['CONTRIBUTIONS', d.contributions, `in ${d.year} on GitHub`],
    ['COMMITS', d.commits, `commits in ${d.year}`],
    ['DOCKINGS', d.upstream.prs, 'PRs merged into other projects'],
    ['STATIONS VISITED', d.upstream.repos, 'other repos contributed to'],
    ['BURN STREAK', plural(d.streak.current, 'day'), `daily streak · best ${d.streak.best} days`],
    ['SIM RUNS', d.leetcodeSolved ?? '-', 'LeetCode problems solved'],
  ];
  const GAP = 16, TW = (R - X - GAP * 2) / 3, TH = 98, TOP = 70;
  const tileEls = tiles.map(([k, v, sub], i) => {
    const x = X + (i % 3) * (TW + GAP), y = TOP + Math.floor(i / 3) * (TH + GAP);
    const val = fmt(v);
    const spark = i === 0 ? sparkline(weekly(d.calendar), x + TW - 128, y + 30, 108, 40, t) : '';
    return `<g style="animation: rise .45s ease-out ${(0.15 + i * 0.07).toFixed(2)}s backwards">
${panel(t, x, y, TW, TH)}
<rect x="${x}" y="${y + 14}" width="3" height="16" fill="${t.accent}"/>
${label(x + 18, y + 27, k, 'start', 'acc')}
<text x="${x + 18}" y="${y + 66}" style="font-size:${fit(val, TW - (spark ? 170 : 40), 34)}px;font-weight:700">${esc(val)}</text>
<text x="${x + 18}" y="${y + 86}" class="dim" style="font-size:${fit(sub, TW - 36, 12.5, 400)}px">${esc(sub)}</text>
${spark}
</g>`;
  }).join('\n');

  // spectrum: the share of code by language as one segmented band
  const langs = d.languages.filter((l) => l.share >= 0.01);
  const rest = Math.max(0, 1 - langs.reduce((s, l) => s + l.share, 0));
  const bands = rest >= 0.005 ? [...langs, { name: 'Other', color: t.dim, share: rest }] : langs;
  const SY = TOP + TH * 2 + GAP + 54, BH = 20;
  let bx = X;
  const segs = bands.map((l, i) => {
    const w = (R - X) * l.share;
    const el = `<rect x="${bx.toFixed(1)}" y="${SY}" width="${Math.max(0, w - 2).toFixed(1)}" height="${BH}" fill="${l.color}" class="bar" style="animation-delay:${(0.6 + i * 0.08).toFixed(2)}s"/>`;
    bx += w;
    return el;
  }).join('');
  let lx = X;
  const legend = bands.map((l, i) => {
    const pct = `${Math.round(l.share * 100)}%`, nm = clip(l.name, 16);
    const el = `<g style="animation: fade .4s ease-out ${(0.8 + i * 0.06).toFixed(2)}s backwards">
<circle cx="${lx + 5}" cy="${SY + BH + 25}" r="5" fill="${l.color}"/>
<text x="${lx + 16}" y="${SY + BH + 30}" style="font-size:13.5px">${esc(nm)} <tspan style="font-weight:700">${pct}</tspan></text></g>`;
    lx += 16 + measure(`${nm} ${pct}`, 13.5, 400) + 26;
    return el;
  }).join('');
  const h = SY + BH + 58;
  const body = `${heading(t, X, 40, 'FLIGHT TELEMETRY', 'live readout from GitHub, refreshed every 6 hours')}
${label(R, 39, `MISSION DAY ${ORDINAL_DAY(now)} · ${DAY_FMT.format(now).toUpperCase()}`, 'end')}
${tileEls}
${label(X, SY - 14, 'SPECTRUM', 'start', 'acc')}
<text x="${X + measure('SPECTRUM', 10.5, 700, 2) + 12}" y="${SY - 14}" class="dim" style="font-size:12.5px">share of code by language</text>
<clipPath id="band"><rect x="${X}" y="${SY}" width="${R - X}" height="${BH}" rx="${BH / 2}"/></clipPath>
<g clip-path="url(#band)"><rect x="${X}" y="${SY}" width="${R - X}" height="${BH}" fill="${t.fg}" fill-opacity=".08"/>${segs}</g>
${legend}`;
  const css = `.bar { transform-box: fill-box; transform-origin: left center; animation: grow .7s cubic-bezier(.3,.6,.3,1) backwards; }
@keyframes grow { from { transform: scaleX(0); } }
.trace { stroke-dasharray: 400; animation: draw 1.6s ease-out .5s backwards; } @keyframes draw { from { stroke-dashoffset: 400; } }`;
  const alt = `Flight telemetry, ${DAY_FMT.format(now)}: `
    + tiles.map(([, v, sub]) => `${fmt(v)} ${sub}`).join(', ')
    + `. Code by language: ${bands.map((l) => `${l.name} ${Math.round(l.share * 100)}%`).join(', ')}.`;
  return frame({ h, t, title: alt, body, css, seed: hash(d.login) + 21 });
}

// ── docking log: merged PRs to other people's repos ─────────────────────────
const docked = (x, y, t) => `<circle cx="${x}" cy="${y}" r="10" fill="${t.go}" fill-opacity=".14" stroke="${t.go}" stroke-width="1.3"/>
<path d="M ${x - 4} ${y} L ${x - 1} ${y + 3.5} L ${x + 4.5} ${y - 3.5}" fill="none" stroke="${t.go}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;

export function upstreamLog(d, t, limit = 8) {
  const X = 32, R = W - 32, list = d.upstream.list.slice(0, limit), rowH = 36, top = 104;
  const C = { date: X, ok: X + 130, repo: X + 162, title: X + 462 };
  const rows = list.map((p, i) => {
    const y = top + i * rowH;
    const [yy, mm, dd] = p.merged.split('-');
    const date = `${dd} ${MONTHS[Number(mm) - 1]} ${yy}`;
    return `<g style="animation: rise .4s ease-out ${(0.1 + i * 0.07).toFixed(2)}s backwards">
  ${i % 2 ? '' : `<rect x="${X - 12}" y="${y - 23}" width="${R - X + 24}" height="${rowH}" rx="6" fill="${t.panel}" fill-opacity="${t.mode === 'dark' ? 0.75 : 0.8}"/>`}
  <text x="${C.date}" y="${y}" class="dim m" style="font-size:12.5px">${esc(date)}</text>
  ${docked(C.ok, y - 5, t)}
  <text x="${C.repo}" y="${y}" style="font-size:14.5px;font-weight:700">${esc(clipW(p.repo, C.title - C.repo - 20, 14.5, 700))}</text>
  <text x="${C.title}" y="${y}" style="font-size:14px">${esc(clipW(p.title, R - 60 - C.title, 14))}</text>
  <text x="${R}" y="${y}" text-anchor="end" class="dim m" style="font-size:12.5px">#${esc(p.number)}</text>
</g>`;
  }).join('\n');
  const empty = list.length ? '' : `<text x="${X}" y="${top}" class="dim">No dockings logged yet.</text>`;
  const footY = top + Math.max(1, list.length) * rowH;
  const more = d.upstream.prs > list.length ? `  ·  latest ${list.length} shown` : '';
  const body = `${heading(t, X, 40, 'DOCKING LOG', 'pull requests merged into other people\'s projects')}
${label(C.date, 70, 'DOCKED')}${label(C.ok, 70, 'OK', 'middle')}${label(C.repo, 70, 'STATION')}${label(C.title, 70, 'PAYLOAD')}${label(R, 70, 'PR', 'end')}
<line x1="${X}" x2="${R}" y1="78" y2="78" stroke="${t.line}" stroke-opacity="${t.lineOp + 0.06}"/>
${rows}${empty}
${label(X, footY + 4, `${plural(d.upstream.prs, 'docking')} at ${plural(d.upstream.repos, 'station')}${more}`.toUpperCase(), 'start', 'dim', 11.5)}`;
  const alt = `Docking log: ${d.upstream.prs} merged pull requests to ${d.upstream.repos} other projects. `
    + list.map((p) => `${p.repo}: ${p.title} (merged ${p.merged})`).join('; ');
  return frame({ h: footY + 26, t, title: alt, body, seed: hash(d.login) + 31 });
}

// ── orbital map: the stack as bodies on four rings ──────────────────────────
// Brand colours for the bodies. Unknown names get the class accent; config
// items can also be { name, color }.
const BRAND = {
  'Git': '#F05032', 'PostgreSQL': '#4169E1', 'MongoDB': '#47A248', 'GitHub Actions': '#2088FF',
  'Vercel': '#111111', 'React': '#61DAFB', 'Next.js': '#111111', 'FastAPI': '#009688',
  'Python': '#3776AB', 'TypeScript': '#3178C6', 'C++': '#00599C', 'JavaScript': '#F7DF1E',
  'Node.js': '#5FA04E', 'Express': '#111111', 'LangChain': '#1C3C3C', 'LangGraph': '#1C3C3C',
  'Groq': '#F55036', 'Hugging Face': '#FFD21E', 'FAISS': '#0467DF', 'Docker': '#2496ED', 'Rust': '#DEA584',
};

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].reduce((s, v, i) => {
    const c = v / 255, lin = c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    return s + lin * [0.2126, 0.7152, 0.0722][i];
  }, 0);
};

function bodyOf(entry, t) {
  const e = typeof entry === 'string' ? { name: entry } : entry;
  let color = e.color ?? BRAND[e.name] ?? t.accent;
  // near-black brands would vanish in deep space: give them a cool grey
  if (t.mode === 'dark' && luminance(color) < 0.06) color = '#9aa0c8';
  return { name: e.name, color };
}

/** cfg.galaxy.orbits, else the Wizarding cabinet or the Matchday stack regrouped. */
export function rings(cfg = {}) {
  if (cfg.galaxy?.orbits?.length) return cfg.galaxy.orbits;
  if (cfg.wizarding?.cabinet?.length) return cfg.wizarding.cabinet.map((s) => ({ ring: s.shelf, items: s.items }));
  const s = cfg.matchday?.stack ?? {};
  return [
    { ring: 'Languages', items: s.fwd ?? [] },
    { ring: 'Frameworks', items: s.mid ?? [] },
    { ring: 'Data, cloud & CI', items: [...(s.gk ?? []), ...(s.def ?? [])] },
    { ring: 'Outer belt', items: s.bench ?? [] },
  ].filter((x) => x.items.length);
}

/**
 * Start angle (degrees) for `n` evenly spaced bodies: clear of the ring's
 * bottom, where its name plate sits, and as close as possible to `pref`, so
 * neighbouring rings don't line their bodies up in one row.
 */
export function startAngle(n, pref = 0) {
  const span = 360 / n;
  const gapAt = (a) => Math.min(...Array.from({ length: n }, (_, j) => Math.abs((((a + span * j) % 360) + 360) % 360 - 90)));
  const angles = Array.from({ length: Math.ceil(span) }, (_, a) => a);
  const need = Math.min(28, Math.max(...angles.map(gapAt)));
  const circ = (a) => Math.min(Math.abs(a - pref), span - Math.abs(a - pref));
  return angles.filter((a) => gapAt(a) >= need).sort((a, b) => circ(a) - circ(b) || a - b)[0];
}

export function orbits(d, t, cfg = {}) {
  const rs = rings(cfg).slice(0, 4);
  const CX = W / 2, CY = 248, SQ = 0.42, RX0 = 110, DRX = 80;
  const ringEls = [], bodyEls = [], labelEls = [];
  rs.forEach((ring, ri) => {
    const rx = RX0 + ri * DRX, ry = rx * SQ;
    ringEls.push(`<ellipse cx="${CX}" cy="${CY}" rx="${rx}" ry="${ry.toFixed(1)}" fill="none" stroke="${t.fg}" stroke-opacity="${t.mode === 'dark' ? 0.24 : 0.32}" stroke-dasharray="3 6" class="flow" style="animation-duration:${(18 + ri * 6)}s"/>`);
    const plateText = ring.ring.toUpperCase(), plateW = Math.ceil(measure(plateText, 10, 700, 2) + 20);
    labelEls.push(`<rect x="${(CX - plateW / 2).toFixed(1)}" y="${(CY + ry - 9).toFixed(1)}" width="${plateW}" height="18" rx="9" fill="${t.panel}" stroke="${t.line}" stroke-opacity="${t.lineOp + 0.06}"/>
${label(CX, (CY + ry + 4).toFixed(1), plateText, 'middle', 'acc', 10)}`);
    const items = ring.items.map((e) => bodyOf(e, t)), n = items.length;
    const a0 = n ? startAngle(n, (ri * 23) % (360 / n)) : 0;
    items.forEach((p, j) => {
      const deg = a0 + (360 * j) / n, rad = (deg * Math.PI) / 180;
      const x = CX + rx * Math.cos(rad), y = CY + ry * Math.sin(rad);
      // label on the outer side, unless it would run off the image
      const lw = measure(p.name, 13);
      let right = Math.cos(rad) >= 0;
      if (right && x + 14 + lw > W - 16) right = false;
      else if (!right && x - 14 - lw < 16) right = true;
      bodyEls.push(`<g style="animation: fade .5s ease-out ${(0.3 + ri * 0.15 + j * 0.05).toFixed(2)}s backwards">
<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="${p.color}" opacity=".18"/>
<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" fill="${p.color}" stroke="${t.panel}" stroke-width="1.5"/>
<text x="${(x + (right ? 14 : -14)).toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="${right ? 'start' : 'end'}" style="font-size:13px;font-weight:700">${esc(p.name)}</text>
</g>`);
    });
  });
  const outer = RX0 + (rs.length - 1) * DRX;
  const h = Math.ceil(CY + outer * SQ + 40);
  const svgBody = `${heading(t, 32, 42, 'ORBITAL MAP', 'my stack, ringed by what it does')}
${ringEls.join('\n')}
<circle cx="${CX}" cy="${CY}" r="70" fill="url(#mapGlow)"/>
<circle cx="${CX}" cy="${CY}" r="22" fill="${t.accent}"/>
<circle cx="${CX}" cy="${CY}" r="22" fill="url(#mapCore)"/>
<text x="${CX}" y="${CY + 4}" text-anchor="middle" style="font-size:11px;font-weight:700;letter-spacing:1px;fill:${t.onAccent}">${esc(initials(d.name))}</text>
${labelEls.join('\n')}
${bodyEls.join('\n')}`;
  const defs = `<radialGradient id="mapGlow"><stop offset=".25" stop-color="${t.accent}" stop-opacity="${t.mode === 'dark' ? 0.4 : 0.25}"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>
<radialGradient id="mapCore" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity="${t.mode === 'dark' ? 0.55 : 0.25}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  const css = `.flow { animation: flow 20s linear infinite; } @keyframes flow { to { stroke-dashoffset: -90; } }`;
  const alt = `My tech stack as an orbital map: ${rs.map((r) => `${r.ring}: ${r.items.map((e) => e.name ?? e).join(', ')}`).join('; ')}.`;
  return frame({ h, t, title: alt, body: svgBody, defs, css, seed: hash(d.login) + 41 });
}

// ── the galaxy: last year's contributions on two spiral arms ────────────────
// Oldest day at the core, today at the rim. Empty days are faint dust; active
// days are stars in four sizes (quartiles of active days), the busiest twinkle.
const STAR_LV = [
  { r: 1.1, op: 0.22 }, { r: 1.7, op: 0.55 }, { r: 2.2, op: 0.75 }, { r: 2.8, op: 0.95 }, { r: 3.5, op: 1 },
];

function galaxyDefs(t) {
  return STAR_LV.map((s, lv) => {
    const fill = lv >= 3 ? t.accent : t.fg;
    const halo = lv === 4 ? `<circle r="${s.r * 2.6}" fill="${t.accent}" opacity=".22"/>` : '';
    return `<g id="s${lv}">${halo}<circle r="${s.r}" fill="${fill}" opacity="${s.op}"/></g>`;
  }).join('\n')
    + `\n<radialGradient id="bulge"><stop offset="0" stop-color="${t.accent}" stop-opacity="${t.mode === 'dark' ? 0.55 : 0.35}"/><stop offset=".45" stop-color="${t.accent}" stop-opacity="${t.mode === 'dark' ? 0.16 : 0.1}"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>`;
}

export function galaxy(d, t) {
  const days = d.calendar ?? [];
  const CX = W / 2, CY = 286, RX = 430, RY = 178, TILT = -10;
  const pts = project(spiralPoints(days.length), { cx: CX, cy: CY, rx: RX, ry: RY, tilt: TILT });
  const lv = levels(days.map((x) => x.count));

  // a soft glow along each arm, drawn under the stars
  const armPath = (arm) => {
    const p = pts.filter((q) => q.arm === arm);
    return p.length > 1 ? `<polyline points="${p.map((q) => `${q.sx.toFixed(1)},${q.sy.toFixed(1)}`).join(' ')}" fill="none" stroke="${t.accent}" stroke-opacity="${t.mode === 'dark' ? 0.07 : 0.08}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  };
  const stars = pts.map((p, i) => {
    const l = lv[i];
    const tw = l === 4 ? ` class="twinkle" style="animation-delay:${((i * 0.37) % 5).toFixed(2)}s"` : '';
    return `<use href="#s${l}" x="${p.sx.toFixed(1)}" y="${p.sy.toFixed(1)}"${tw}/>`;
  }).join('');

  // month labels at each month's first day, pushed outward from the core
  const months = days.map((day, i) => {
    if (i === 0 || day.date.slice(8, 10) !== '01') return '';
    const p = pts[i], dx = p.sx - CX, dy = p.sy - CY, len = Math.hypot(dx, dy) || 1, off = 16;
    const x = p.sx + (dx / len) * off, y = p.sy + (dy / len) * off;
    return `<line x1="${p.sx.toFixed(1)}" y1="${p.sy.toFixed(1)}" x2="${(p.sx + (dx / len) * (off - 6)).toFixed(1)}" y2="${(p.sy + (dy / len) * (off - 6)).toFixed(1)}" stroke="${t.dim}" stroke-opacity=".6"/>
<text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="${dx >= 0 ? 'start' : 'end'}" class="dim" style="font-size:9.5px;font-weight:700;letter-spacing:1.5px">${MONTHS[Number(day.date.slice(5, 7)) - 1]}</text>`;
  }).join('');
  const last = pts.at(-1);
  const today = last ? `<circle cx="${last.sx.toFixed(1)}" cy="${last.sy.toFixed(1)}" r="7" fill="none" stroke="${t.go}" stroke-width="1.5" class="pulse"/>
${label((last.sx + (last.sx >= CX ? 12 : -12)).toFixed(1), (last.sy - 10).toFixed(1), 'TODAY', last.sx >= CX ? 'start' : 'end', 'go', 10)}` : '';
  const coreLabel = pts.length ? label(CX, CY + 4, 'A YEAR AGO', 'middle', 'dim', 9) : '';

  const total = days.reduce((s, x) => s + x.count, 0);
  const active = days.filter((x) => x.count > 0).length;
  const LX = W - 32 - 196;
  const legend = `<text x="${LX}" y="46" class="dim" style="font-size:12.5px">dust</text>
${[0, 1, 2, 3, 4].map((l) => `<use href="#s${l}" x="${LX + 42 + l * 20}" y="42"/>`).join('')}
<text x="${LX + 42 + 5 * 20 - 6}" y="46" class="dim" style="font-size:12.5px">busiest</text>`;
  const h = CY + 214;
  const svgBody = `${heading(t, 32, 42, 'THE GALAXY', `${total.toLocaleString('en-US')} contributions on ${active} days in the last year`)}
${legend}
<ellipse cx="${CX}" cy="${CY}" rx="${RX * 0.34}" ry="${RY * 0.4}" fill="url(#bulge)" transform="rotate(${TILT} ${CX} ${CY})" class="core"/>
${armPath(0)}${armPath(1)}
${stars}
${months}
${coreLabel}
${today}`;
  const css = `.core { transform-box: fill-box; transform-origin: center; animation: breathe 8s ease-in-out infinite; }
@keyframes breathe { 50% { transform: scale(1.06); opacity: .8; } }`;
  const alt = `Contributions over the last year as a spiral galaxy: one point per day, from a year ago at the core to today at the rim. `
    + `${total} contributions on ${active} of ${days.length} days; busier days are bigger, brighter stars.`;
  return frame({ h, t, title: alt, body: svgBody, defs: galaxyDefs(t), css, seed: hash(d.login) + 51 });
}

export const extras = (d, cfg) => ({
  orbits: (t) => orbits(d, t, cfg),
  galaxy: (t) => galaxy(d, t),
});

// ── comms channels: links as signal beacons ─────────────────────────────────
/** Small transparent-canvas SVG with the display font, for buttons. */
function chip(w, h, title, svgBody, css = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>@font-face { font-family: GalaxyDisplay; font-weight: 400 700; src: url(data:font/woff2;base64,${FONT_B64}) format('woff2'); }
text { font-family: ${SANS}; }
${css}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }</style>
${svgBody}
</svg>
`;
}

export function linkButton(name, t) {
  const text = name.toUpperCase(), h = 40;
  const tw = measure(text, 13, 700, 2);
  const w = Math.ceil(44 + tw + 12 + 10 + 16);
  const cy = h / 2;
  const svgBody = `<rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="${h / 2}" fill="${t.panel}" stroke="${t.accent}" stroke-width="1.5"/>
<circle cx="22" cy="${cy}" r="3.5" fill="${t.accent}"/>
<path d="M 16 ${cy - 6} A 8.5 8.5 0 0 0 16 ${cy + 6} M 28 ${cy - 6} A 8.5 8.5 0 0 1 28 ${cy + 6}" fill="none" stroke="${t.accent}" stroke-width="1.6" stroke-linecap="round" class="wave"/>
<path d="M 12 ${cy - 10} A 14 14 0 0 0 12 ${cy + 10} M 32 ${cy - 10} A 14 14 0 0 1 32 ${cy + 10}" fill="none" stroke="${t.accent}" stroke-width="1.6" stroke-linecap="round" class="wave w2"/>
<text x="44" y="${cy + 4.5}" style="font-size:13px;font-weight:700;letter-spacing:2px;fill:${t.fg}">${esc(text)}</text>
${arrow(Math.ceil(44 + tw + 8), cy - 4, t.accent)}`;
  const css = `.wave { animation: wave 2.4s ease-in-out infinite; } .w2 { animation-delay: .4s; }
@keyframes wave { 0%, 100% { opacity: .25; } 40% { opacity: 1; } }`;
  return chip(w, h, name, svgBody, css);
}

// ── footer: last transmission ───────────────────────────────────────────────
/** Next 6-hourly rebuild (the profile.yml cron), as HH:MM UTC. */
function nextPass(now) {
  const next = new Date(now);
  next.setUTCMinutes(0, 0, 0);
  next.setUTCHours(Math.floor(now.getUTCHours() / 6) * 6 + 6);
  return next.toISOString().slice(11, 16);
}

export function footer(d, t, buildMs, files) {
  const now = new Date(d.generatedAt);
  const stamp = d.generatedAt.slice(0, 16).replace('T', ' ');
  const h = 96, dx = 54, dy = 48;
  const dish = `<g>
<circle cx="${dx}" cy="${dy}" r="26" fill="url(#ping)" class="ping"/>
<path d="M ${dx - 14} ${dy - 6} A 16 16 0 0 0 ${dx + 6} ${dy + 14} Z" fill="${t.panel}" stroke="${t.fg}" stroke-opacity=".8" stroke-width="1.4"/>
<line x1="${dx - 4}" y1="${dy + 4}" x2="${dx + 8}" y2="${dy - 8}" stroke="${t.fg}" stroke-opacity=".8" stroke-width="1.4"/>
<circle cx="${dx + 9}" cy="${dy - 9}" r="2.5" fill="${t.accent}"/>
<line x1="${dx - 2}" y1="${dy + 11}" x2="${dx - 6}" y2="${dy + 20}" stroke="${t.fg}" stroke-opacity=".8" stroke-width="1.4"/>
<line x1="${dx - 12}" y1="${dy + 20}" x2="${dx}" y2="${dy + 20}" stroke="${t.fg}" stroke-opacity=".8" stroke-width="1.4"/>
</g>`;
  const svgBody = `${dish}
<text x="96" y="42" style="font-size:16px;font-weight:700;letter-spacing:2px">LAST TRANSMISSION · THANKS FOR STOPPING BY</text>
<text x="96" y="66" class="dim" style="font-size:13.5px">Charted ${esc(stamp)} UTC · ${files} images in ${buildMs} ms · next pass ${nextPass(now)} UTC. Probably debugging a segfault somewhere in orbit.</text>`;
  const defs = `<radialGradient id="ping"><stop offset=".5" stop-color="${t.accent}" stop-opacity="0"/><stop offset=".8" stop-color="${t.accent}" stop-opacity=".45"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>`;
  const css = `.ping { transform-box: fill-box; transform-origin: center; animation: ping 2.6s ease-out infinite; }
@keyframes ping { from { transform: scale(.4); opacity: 1; } to { transform: scale(1.3); opacity: 0; } }`;
  return frame({ h, t, title: `Regenerated ${stamp} UTC`, body: svgBody, defs, css, seed: hash(d.login) + 61 });
}

// ── ask mission control: "query my profile" ─────────────────────────────────
const MCH = 0.6; // monospace advance per px of font-size
const SQL_KW = /(\b(?:EXPLAIN|ANALYZE|SELECT|FROM|WHERE|GROUP BY|ORDER BY|LIMIT|DESC|ASC|AND|OR|NOT|IS|NULL|AS|JOIN|ON|COUNT|SUM|AVG|MIN|MAX|DISTINCT|LIKE|IN)\b)/i;
const cell = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v));

// uplink antenna: a mast with a dish and two signal arcs, drawn at (cx, cy)
const antenna = (cx, cy, color) => `<path d="M ${cx - 5} ${cy + 8} L ${cx} ${cy - 2} L ${cx + 5} ${cy + 8} M ${cx - 3.5} ${cy + 4} H ${cx + 3.5}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="${cx}" cy="${cy - 3}" r="2" fill="${color}"/>
<path d="M ${cx - 5} ${cy - 8} A 7 7 0 0 1 ${cx + 5} ${cy - 8} M ${cx - 8.5} ${cy - 11} A 12 12 0 0 1 ${cx + 8.5} ${cy - 11}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>`;

export function queryButton(name, t) {
  const text = name.toUpperCase(), h = 36, tag = 38;
  const tw = measure(text, 12, 700, 1.2);
  const w = Math.ceil(tag + 14 + tw + 16);
  const svgBody = `<rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="8" fill="${t.panel}" stroke="${t.accent}" stroke-width="1.5"/>
<path d="M 8.75 0.75 H ${tag} V ${h - 0.75} H 8.75 A 8 8 0 0 1 0.75 ${h - 8.75} V 8.75 A 8 8 0 0 1 8.75 0.75 Z" fill="${t.accent}"/>
${antenna(tag / 2, h / 2 + 2, t.onAccent)}
<text x="${tag + 14}" y="22.5" style="font-size:12px;font-weight:700;letter-spacing:1.2px;fill:${t.fg}">${esc(text)}</text>`;
  return chip(w, h, `Ask mission control: ${name}`, svgBody);
}

/** A ground station sending a beam towards the console, centred on (cx, by). */
function station(cx, by, t) {
  const s = t.fg, so = 0.85;
  return `<g>
<path d="M ${cx - 34} ${by - 62} A 40 40 0 0 0 ${cx + 18} ${by - 10} Z" fill="${t.panel}" stroke="${s}" stroke-opacity="${so}" stroke-width="1.6"/>
<path d="M ${cx - 26} ${by - 55} A 30 30 0 0 0 ${cx + 11} ${by - 18}" fill="none" stroke="${s}" stroke-opacity=".3"/>
<line x1="${cx - 8}" y1="${by - 36}" x2="${cx + 14}" y2="${by - 58}" stroke="${s}" stroke-opacity="${so}" stroke-width="1.6"/>
<circle cx="${cx + 16}" cy="${by - 60}" r="4" fill="${t.accent}" class="pulse"/>
<path d="M ${cx - 6} ${by - 26} L ${cx - 16} ${by} M ${cx - 6} ${by - 26} L ${cx + 4} ${by}" stroke="${s}" stroke-opacity="${so}" stroke-width="1.6" fill="none"/>
<line x1="${cx - 30}" y1="${by}" x2="${cx + 18}" y2="${by}" stroke="${s}" stroke-opacity="${so}" stroke-width="1.6"/>
${[0, 1, 2].map((i) => `<path d="M ${cx + 26 + i * 12} ${by - 76 - i * 8} A ${18 + i * 12} ${18 + i * 12} 0 0 1 ${cx + 34 + i * 16} ${by - 52 + i * 2}" fill="none" stroke="${t.accent}" stroke-width="1.6" stroke-linecap="round" class="beam" style="animation-delay:${(i * 0.3).toFixed(1)}s"/>`).join('')}
</g>`;
}

/** The last visitor query, received on a console screen. `q` comes from scripts/query.mjs. */
export function queryResult(q, t) {
  const X = 32, R = W - 32, ok = !q.error;
  const SL = 236, SR = R, FS = 13.5, cw = FS * MCH, IX = SL + 26, IR = SR - 26;
  const sql = String(q.sql ?? '');

  // the uplink: the SQL, wrapped onto at most two lines
  const maxChars = Math.floor((IR - IX - 16) / cw);
  const lines = [''];
  for (const wd of sql.split(/\s+/)) {
    const cur = lines[lines.length - 1];
    if ((cur + ' ' + wd).trim().length > maxChars && cur) lines.push(wd);
    else lines[lines.length - 1] = (cur + ' ' + wd).trim();
  }
  if (lines.length > 2) { lines.length = 2; lines[1] = clip(lines[1] + ' …', maxChars); }
  const hl = (s) => s.split(SQL_KW).map((p, i) => (i % 2 ? `<tspan style="fill:${t.accent};font-weight:700">${esc(p)}</tspan>` : esc(p))).join('');

  const top = 72, barH = 30;
  let y = top + barH + 32;
  let content = label(IX, y, 'UPLINK', 'start', 'acc');
  y += 26;
  content += lines.map((l, i) => {
    const prompt = i === 0 ? `<tspan class="dim">&gt; </tspan>` : '<tspan>  </tspan>';
    const cursor = i === lines.length - 1 ? `<rect x="${(IX + (l.length + 2) * cw + 3).toFixed(1)}" y="${y - 12}" width="${(cw * 0.9).toFixed(1)}" height="15" fill="${t.accent}" class="blink"/>` : '';
    const el = `<text x="${IX}" y="${y}" class="m">${prompt}${hl(l)}</text>${cursor}`;
    y += 21;
    return el;
  }).join('');
  content += `<line x1="${IX}" x2="${IR}" y1="${y - 6}" y2="${y - 6}" stroke="${t.line}" stroke-opacity="${t.lineOp + 0.06}" stroke-dasharray="2 4"/>`;
  y += 22;

  content += label(IX, y, 'DOWNLINK', 'start', 'acc');
  if (!ok) {
    y += 34;
    content += `<text x="${IX}" y="${y}" style="font-size:24px;font-weight:700;letter-spacing:2px;fill:${t.red}">SIGNAL LOST</text>`;
    y += 28;
    content += `<text x="${IX}" y="${y}">${esc(clipW(q.error.message ?? 'Unknown error', IR - IX, 14))}</text>`;
    y += 22;
    if (q.error.hint) { content += `<text x="${IX}" y="${y}" class="dim">Hint: ${esc(clipW(q.error.hint, IR - IX - 40, 14))}</text>`; y += 22; }
  } else {
    y += 30;
    const cols = (q.columns ?? []).slice(0, 6);
    const shown = (q.rows ?? []).slice(0, 8);
    const avail = Math.floor((IR - IX) / cw);
    const cap = cols.length <= 2 ? Math.floor(avail / Math.max(1, cols.length)) - 3 : 40;
    const widths = cols.map((c) => Math.min(cap, Math.max(c.length, ...shown.map((r) => cell(r[c]).length))));
    const scale = Math.min(1, avail / Math.max(1, widths.reduce((s, w) => s + w + 3, 0)));
    const cws = widths.map((w) => Math.max(4, Math.floor(w * scale)));
    const xs = [];
    let x = IX;
    for (const w of cws) { xs.push(x); x += (w + 3) * cw; }
    const isNum = cols.map((c) => shown.length > 0 && shown.every((r) => typeof r[c] === 'number' || r[c] === null));
    const colX = (i) => (isNum[i] ? xs[i] + cws[i] * cw : xs[i]);
    const anchor = (i) => (isNum[i] ? ' text-anchor="end"' : '');
    content += cols.map((c, i) => `<text x="${colX(i)}" y="${y}"${anchor(i)} class="m" style="font-weight:700;fill:${t.accent}">${esc(clip(c, cws[i]))}</text>`).join('');
    y += 8;
    content += `<line x1="${IX}" x2="${IR}" y1="${y}" y2="${y}" stroke="${t.fg}" stroke-opacity=".3"/>`;
    y += 20;
    shown.forEach((r, ri) => {
      content += `<g style="animation: fade .3s ease-out ${(0.7 + ri * 0.08).toFixed(2)}s backwards">`
        + (ri % 2 ? '' : `<rect x="${IX - 8}" y="${y - 15}" width="${IR - IX + 16}" height="21" rx="3" fill="${t.accent}" fill-opacity=".08"/>`)
        + cols.map((c, i) => `<text x="${colX(i)}" y="${y}"${anchor(i)} class="m${r[c] === null ? ' dim' : ''}">${esc(clip(cell(r[c]), cws[i]))}</text>`).join('')
        + '</g>';
      y += 21;
    });
    if (!shown.length) { content += `<text x="${IX}" y="${y}" class="dim">No rows matched.</text>`; y += 21; }
    const total = q.rows?.length ?? 0;
    const more = total > shown.length ? `, ${total - shown.length} more not shown` : '';
    content += label(IX, y + 8, `${plural(total, 'row')}${more}`.toUpperCase(), 'start', 'dim', 11);
    y += 24;
  }
  const bottom = Math.max(y + 12, top + 230);

  // the console: a screen with a title bar and faint scanlines
  const screen = `<g class="power">
${panel(t, SL, top, SR - SL, bottom - top, 10)}
<rect x="${SL}" y="${top}" width="${SR - SL}" height="${bottom - top}" rx="10" fill="url(#scan)"/>
<rect x="${SL + 0.5}" y="${top + 0.5}" width="${SR - SL - 1}" height="${bottom - top - 1}" rx="10" fill="none" stroke="${t.accent}" stroke-opacity=".55"/>
<line x1="${SL}" x2="${SR}" y1="${top + barH}" y2="${top + barH}" stroke="${t.line}" stroke-opacity="${t.lineOp + 0.04}"/>
${[0, 1, 2].map((i) => `<circle cx="${SL + 18 + i * 14}" cy="${top + barH / 2}" r="4" fill="${[t.red, t.accent, t.go][i]}" opacity=".85"/>`).join('')}
${label(SR - 18, top + barH / 2 + 4, 'QUERYLENS · MISSION CONSOLE', 'end', 'dim', 10)}
${content}
</g>`;

  const status = ok ? 'TELEMETRY RECEIVED' : 'SIGNAL LOST';
  const sc = ok ? t.go : t.red;
  const sw = measure(status, 11.5, 700, 1.5) + 40;
  const stY = top + 170;
  const who = q.author ? `uplink from @${q.author}` : 'uplink from the owner';
  const stages = q.stages?.length ? `: ${q.stages.join(' → ')}` : '';
  const h = bottom + 48;
  const svgBody = `${heading(t, X, 40, 'ASK MISSION CONTROL', 'the last query a visitor beamed up to QueryLens')}
<g transform="translate(${(R - sw).toFixed(1)} 20)">
  <rect width="${sw.toFixed(1)}" height="28" rx="14" fill="${sc}" fill-opacity=".14" stroke="${sc}"/>
  <circle cx="16" cy="14" r="4.5" fill="${sc}" class="pulse"/>
  <text x="28" y="18.5" style="font-size:11.5px;font-weight:700;letter-spacing:1.5px;fill:${sc}">${status}</text>
</g>
${station(X + 92, stY, t)}
<text x="${X + 92}" y="${stY + 30}" text-anchor="middle" class="dim" style="font-size:13px">${esc(clipW(who, 190, 13))}</text>
${screen}
<text x="${X}" y="${h - 16}" class="dim" style="font-size:12.5px">${esc(clipW(`${who} · ${String(q.at ?? '').slice(0, 16).replace('T', ' ')} UTC · answered by QueryLens${stages} in ${(q.ms ?? 0).toFixed(1)} ms`, R - X, 12.5))}</text>`;
  const defs = `<pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="${t.fg}" opacity="${t.mode === 'dark' ? 0.035 : 0.04}"/></pattern>`;
  const css = `.m { font-family: ${MONO}; font-size: ${FS}px; fill: ${t.fg}; white-space: pre; }
.power { transform-box: fill-box; transform-origin: center; animation: power .6s cubic-bezier(.3,.6,.3,1) .15s backwards; }
@keyframes power { 0% { transform: scale(1, .01); opacity: 0; } 40% { transform: scale(1, .01); opacity: 1; } }
.blink { animation: blink 1.1s steps(1) infinite; } @keyframes blink { 50% { opacity: 0; } }
.beam { animation: beam 1.8s ease-in-out infinite; } @keyframes beam { 0%, 100% { opacity: .15; } 50% { opacity: 1; } }`;
  const alt = ok
    ? `Ask mission control: the last visitor query, ${sql}, returned ${plural(q.rows?.length ?? 0, 'row')}.`
    : `Ask mission control: the last visitor query, ${sql}, failed: ${q.error.message}`;
  return frame({ h, t, title: alt, body: svgBody, defs, css, seed: 71 });
}

// README tokens only this theme uses, see readme.mjs and scripts/readme.mjs
export { readmeTokens } from './readme.mjs';
