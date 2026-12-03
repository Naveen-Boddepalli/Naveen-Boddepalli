// Helpers every theme's renderer shares.

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

export function ago(iso, now = new Date()) {
  const d = Math.floor((now - new Date(iso)) / 86400000);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d}d ago`;
  if (d < 365) return `${Math.floor(d / 30)}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
}

// ── for README tables ────────────────────────────────────────────────────────

export const pct = (w) => `${Math.round(w * 100)}%`;

/**
 * Score range of band i in a best-first list of bands that each have a `min`,
 * clamped to [ratingMin, ratingMax], as "lo–hi" (or "lo" when they are equal).
 */
export function bandRange(bands, i, ratingMin, ratingMax) {
  const lo = Math.max(bands[i].min, ratingMin);
  const hi = i === 0 ? ratingMax : bands[i - 1].min - 1;
  return lo === hi ? `${lo}` : `${lo}–${hi}`;
}
