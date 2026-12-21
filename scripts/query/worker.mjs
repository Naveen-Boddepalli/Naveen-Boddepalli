// Runs one query on the QueryLens engine in a worker thread, so the caller can
// stop it if it runs too long.
import { parentPort, workerData } from 'node:worker_threads';
import { runQuery } from '../vendor/querylens-engine/index.js';
import { parseStatement, selectItemKey } from '../vendor/querylens-engine/parser/index.js';
import { SCHEMA } from './guard.mjs';

/** Resolves output column headers from result rows or from the parsed SELECT list when 0 rows match. */
export function columnsFor(sql, rows, db) {
  if (rows.length) return Object.keys(rows[0]);
  const parsed = parseStatement(sql);
  if (!parsed.ok || parsed.ast.kind !== 'select') return [];
  const ast = parsed.ast;
  if (ast.select.kind === 'columns') return ast.select.items.map(selectItemKey);
  if (!ast.joins?.length) return db.tables[ast.from.name]?.columns ?? [];
  const tables = [ast.from.name, ...ast.joins.map((j) => j.table.name)];
  return tables.flatMap((name) => (db.tables[name]?.columns ?? []).map((col) => `${name}.${col}`));
}

/** Runs one read-only query against `tables` and returns rows, column names, stages and timing. */
export function executeQuery(sql, tables) {
  const db = { tables: {} };
  for (const [name, columns] of Object.entries(SCHEMA)) {
    db.tables[name] = { name, columns, rows: tables[name] ?? [], indexedColumns: columns.slice(0, 1) };
  }

  const started = performance.now();
  const r = runQuery(sql, db);
  const ms = performance.now() - started;
  const stages = [...new Set(r.events.map((e) => e.stage))];
  const wrote = Boolean(r.write);
  const error = r.error ? { message: r.error.message, hint: r.error.hint ?? null } : null;
  const columns = !error && !wrote ? columnsFor(sql, r.rows, db) : [];

  return { rows: r.rows, columns, error, wrote, stages, ms };
}

if (parentPort) {
  const { sql, tables } = workerData;
  parentPort.postMessage(executeQuery(sql, tables));
}
