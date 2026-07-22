/**
 * Minimal file-based "lakehouse".
 *
 * Each layer is a directory (data/bronze, data/silver, data/gold) and each
 * table is a JSON Lines file inside it. JSONL keeps the store append-friendly
 * (bronze) and trivially inspectable with `cat`/`jq`, while standing in for the
 * Delta/Parquet tables a real medallion stack would use.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { LAKE_ROOT, type LayerName } from "../config.js";

function tablePath(layer: LayerName, table: string): string {
  return join(LAKE_ROOT, layer, `${table}.jsonl`);
}

function ensureDir(layer: LayerName): void {
  mkdirSync(join(LAKE_ROOT, layer), { recursive: true });
}

/** Append rows to a table without touching existing data (bronze = immutable). */
export function append<T>(layer: LayerName, table: string, rows: T[]): void {
  if (rows.length === 0) return;
  ensureDir(layer);
  const body = rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
  appendFileSync(tablePath(layer, table), body);
}

/** Overwrite a table (silver/gold rebuilds are idempotent). */
export function overwrite<T>(layer: LayerName, table: string, rows: T[]): void {
  ensureDir(layer);
  const body = rows.map((r) => JSON.stringify(r)).join("\n");
  writeFileSync(tablePath(layer, table), body.length ? body + "\n" : "");
}

/** Read every row from a table (empty array if it does not exist yet). */
export function readTable<T>(layer: LayerName, table: string): T[] {
  const path = tablePath(layer, table);
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T);
}

/** Wipe a whole layer — handy for a clean rebuild. */
export function dropLayer(layer: LayerName): void {
  rmSync(join(LAKE_ROOT, layer), { recursive: true, force: true });
}
