// Galaxy theme: lays out a year of days along the two arms of a spiral galaxy.
// Pure functions, no I/O.
//
// Each arm is a logarithmic spiral, r = rMin · e^(b·θ), like a real galaxy's.
// Days alternate between the arms, oldest at the core and the latest at the
// rim. Points are spaced by equal arc length along the arm (for a log spiral,
// arc length grows linearly with r), so the core doesn't bunch up.

/**
 * Unit-space positions (radius ≤ 1, centre at 0,0) for `n` days, oldest first.
 * Returns [{ x, y, r, theta, arm }], where (x, y) is in the galaxy's own plane.
 */
export function spiralPoints(n, { rMin = 0.14, rMax = 1, turns = 1.25 } = {}) {
  if (n <= 0) return [];
  const b = Math.log(rMax / rMin) / (turns * 2 * Math.PI);
  const perArm = Math.ceil(n / 2);
  return Array.from({ length: n }, (_, i) => {
    const arm = i % 2, k = Math.floor(i / 2);
    const u = perArm > 1 ? k / (perArm - 1) : 0;
    const r = rMin + (rMax - rMin) * u;
    const theta = Math.log(r / rMin) / b + arm * Math.PI;
    return { x: r * Math.cos(theta), y: r * Math.sin(theta), r, theta, arm };
  });
}

/**
 * Projects unit-space points onto the image: scaled to (rx, ry) around (cx, cy),
 * then tilted by `tilt` degrees, so the galaxy is seen at an angle.
 */
export function project(points, { cx, cy, rx, ry, tilt = 0 }) {
  const a = (tilt * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  return points.map((p) => {
    const x = p.x * rx, y = p.y * ry;
    return { ...p, sx: cx + x * cos - y * sin, sy: cy + x * sin + y * cos };
  });
}

/** Activity level 0–4 per count: 0 for none, then quartiles of the active days. */
export function levels(counts) {
  const active = counts.filter((c) => c > 0).sort((a, b) => a - b);
  const q = (f) => active[Math.min(active.length - 1, Math.floor(active.length * f))] ?? 1;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  return counts.map((c) => (c <= 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4));
}
