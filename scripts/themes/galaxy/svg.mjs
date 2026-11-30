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

// ── placeholders until the later phases land ────────────────────────────────
// Each keeps the required export so loadTheme() accepts the theme.
function placeholder(t, title, h = 120, seed = 1) {
  const body = `${label(W / 2, h / 2 - 4, 'GALAXY THEME · IN PROGRESS', 'middle', 'acc', 11)}
<text x="${W / 2}" y="${h / 2 + 18}" text-anchor="middle" class="dim" style="font-size:13px">${esc(title)}</text>`;
  return frame({ h, t, title: `${title} (Galaxy theme, in progress)`, body, seed });
}

export const linkButton = (name, t) => placeholder(t, `Comms channel: ${name}`, 48);
export const queryButton = (name, t) => placeholder(t, `Ask mission control: ${name}`, 48);
export const queryResult = (q, t) => placeholder(t, 'Telemetry received', 200);
export const footer = (d, t) => placeholder(t, 'Last transmission', 48);
