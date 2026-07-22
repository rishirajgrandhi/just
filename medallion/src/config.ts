/**
 * Source + pipeline configuration.
 *
 * The endpoints below mirror the FC Cincinnati "API CRM Export Data Integration"
 * spec (vault: SP/D/0181). Each endpoint is paged and filtered by a
 * FromDateTime/ToDateTime window — exactly the incremental-pull shape the spec
 * describes — which is what makes it a natural fit for a bronze landing zone.
 */

export type LayerName = "bronze" | "silver" | "gold";

export interface SourceEndpoint {
  /** Logical table name used across all three layers. */
  table: string;
  /** Action name from the CRM spec (documentation cross-reference). */
  action: string;
  /** Natural key columns used for de-duplication in the silver layer. */
  naturalKey: string[];
}

export interface SourceConfig {
  /** Short source system identifier, stamped onto every bronze record. */
  system: string;
  /** Base URL from the spec's sample calls. */
  baseUrl: string;
  /** Auth/agency header block sent with every request (see spec §3–§14). */
  header: {
    Client_AppID: string;
    Client_APIKey: string;
    Client_AgencyCode: string;
  };
  endpoints: SourceEndpoint[];
}

/**
 * FC Cincinnati stadium access-control / CRM source.
 * Credentials come from the environment so no secrets live in the repo; when
 * they are absent the ingest client falls back to bundled sample payloads so
 * the whole pipeline still runs end-to-end offline.
 */
export const fcCincinnati: SourceConfig = {
  system: "fc_cincinnati_crm",
  baseUrl:
    process.env.FCC_BASE_URL ??
    "http://10.114.132.12/FGB_WebApplication/CRM/Production/API/CRM",
  header: {
    Client_AppID: process.env.FCC_APP_ID ?? "1001051148",
    Client_APIKey: process.env.FCC_API_KEY ?? "<set FCC_API_KEY to pull live data>",
    Client_AgencyCode: process.env.FCC_AGENCY_CODE ?? "FCC",
  },
  endpoints: [
    { table: "events", action: "EventInformation_PagingStatistics", naturalKey: ["EventID"] },
    { table: "members", action: "MemberInformation_PagingStatistics", naturalKey: ["FBMemberID"] },
    { table: "tickets", action: "TicketInformation_PagingStatistics", naturalKey: ["FBTicketNumber", "EventID"] },
    { table: "attendance", action: "TimeAttendanceInformation_Paging", naturalKey: ["FBAttendanceID"] },
    { table: "turnstiles", action: "TurnstileInformation_PagingStatistics", naturalKey: ["Code"] },
  ],
};

/** Root of the local "lakehouse". Each layer is a sub-directory of JSONL tables. */
export const LAKE_ROOT = process.env.LAKE_ROOT ?? "data";

/** Default incremental window. The spec caps most calls at 30 days per pull. */
export const DEFAULT_WINDOW = {
  fromDateTime: process.env.FROM_DATETIME ?? "2022-01-01T00:00:00",
  toDateTime: process.env.TO_DATETIME ?? "2022-01-31T23:59:59",
  pageSize: Number(process.env.PAGE_SIZE ?? 1000),
};
