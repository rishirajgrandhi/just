/**
 * FC Cincinnati CRM API client.
 *
 * Implements the paged pull described in the spec (§3–§14): POST a Header +
 * date window + page number, read the returned page of rows, repeat until the
 * pages are exhausted. When no API key is configured it transparently serves
 * the bundled sample payloads so the pipeline is runnable offline.
 */
import { fcCincinnati, DEFAULT_WINDOW, type SourceEndpoint } from "../config.js";
import { SAMPLE_ROWS } from "./sampleData.js";
import { log } from "../lib/logger.js";

export interface PullWindow {
  fromDateTime: string;
  toDateTime: string;
  pageSize: number;
}

function isLive(): boolean {
  return !fcCincinnati.header.Client_APIKey.startsWith("<");
}

/** Fetch every page for one endpoint and return the raw rows in order. */
export async function pullEndpoint(
  endpoint: SourceEndpoint,
  window: PullWindow = DEFAULT_WINDOW,
): Promise<{ rows: Record<string, unknown>[]; pageOf: number[] }> {
  if (!isLive()) {
    const rows = SAMPLE_ROWS[endpoint.table] ?? [];
    log("ingest", `sample pull ${endpoint.table}`, { rows: rows.length });
    // All sample rows are treated as a single page (page 1).
    return { rows, pageOf: rows.map(() => 1) };
  }

  const url = `${fcCincinnati.baseUrl}/${endpoint.action}`;
  const rows: Record<string, unknown>[] = [];
  const pageOf: number[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const body = {
      Header: { ...fcCincinnati.header, UniqID: page },
      FromDateTime: window.fromDateTime,
      ToDateTime: window.toDateTime,
      PageSize: window.pageSize,
      PageNumber: page,
    };
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${endpoint.action} page ${page} -> HTTP ${res.status}`);

    const json = (await res.json()) as { Statistics?: { NumberOfPages?: number }; Data?: Record<string, unknown>[] };
    const data = json.Data ?? [];
    for (const row of data) {
      rows.push(row);
      pageOf.push(page);
    }
    totalPages = Number(json.Statistics?.NumberOfPages ?? 1);
    log("ingest", `live pull ${endpoint.table}`, { page, totalPages, rows: data.length });
    page += 1;
  } while (page <= totalPages);

  return { rows, pageOf };
}
