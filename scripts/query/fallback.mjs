// Hydrates empty live tables from cached profile data (from the `output` branch)
// when a restricted token (like an `issues`-event GITHUB_TOKEN) omits cross-repo data.

import { SCHEMA } from './guard.mjs';

function fallbackRowsFor(name, fallback) {
  const rows = fallback?.tables?.[name];
  if (Array.isArray(rows) && rows.length) return rows;
  if (name === 'upstream_prs' && Array.isArray(fallback?.upstream?.list) && fallback.upstream.list.length) {
    return fallback.upstream.list.map((n) => ({ repo: n.repo, title: n.title, merged: n.merged }));
  }
  return null;
}

/**
 * Fills any empty queryable tables (and matching `upstream` summary metadata) from `fallback`
 * while keeping non-empty live values intact.
 */
export function applyFallback(data, fallback) {
  if (!fallback || typeof fallback !== 'object') return data;
  const tables = { ...data.tables };
  for (const name of Object.keys(SCHEMA)) {
    if ((tables[name]?.length ?? 0) > 0) continue;
    const rows = fallbackRowsFor(name, fallback);
    if (rows) tables[name] = rows;
  }
  const upstream = !(data.upstream?.list?.length) && fallback.upstream?.list?.length
    ? fallback.upstream
    : data.upstream;
  return { ...data, upstream, tables };
}
