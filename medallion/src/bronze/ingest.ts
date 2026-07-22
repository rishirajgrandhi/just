/**
 * BRONZE — raw landing zone.
 *
 * Responsibility: pull each source endpoint and persist every row exactly as
 * received, wrapped in provenance metadata (_source, _batchId, _ingestedAt,
 * _page). Nothing is parsed, renamed, filtered, or de-duplicated here. Bronze
 * is append-only and immutable so we can always replay downstream layers.
 */
import { fcCincinnati } from "../config.js";
import { pullEndpoint } from "../ingest/fcCincinnatiClient.js";
import { append } from "../lib/lake.js";
import { log } from "../lib/logger.js";
import type { BronzeRecord } from "../types.js";

export async function runBronze(): Promise<void> {
  const batchId = `${fcCincinnati.system}:${new Date().toISOString()}`;
  const ingestedAt = new Date().toISOString();
  log("bronze", "starting ingest", { batchId });

  for (const endpoint of fcCincinnati.endpoints) {
    const { rows, pageOf } = await pullEndpoint(endpoint);
    const records: BronzeRecord[] = rows.map((payload, i) => ({
      _source: fcCincinnati.system,
      _table: endpoint.table,
      _action: endpoint.action,
      _batchId: batchId,
      _ingestedAt: ingestedAt,
      _page: pageOf[i] ?? 1,
      payload,
    }));
    append("bronze", endpoint.table, records);
    log("bronze", `landed ${endpoint.table}`, { records: records.length });
  }

  log("bronze", "ingest complete");
}
