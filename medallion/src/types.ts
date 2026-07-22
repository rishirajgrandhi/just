/**
 * Record shapes for each medallion layer.
 *
 * - Bronze: raw API rows, untouched, wrapped in ingestion metadata.
 * - Silver: cleaned, typed, de-duplicated, snake_case, conformed entities.
 * - Gold: business-level aggregates (marts) derived from silver.
 */

/** A single raw API row plus the provenance metadata every bronze record carries. */
export interface BronzeRecord {
  _source: string;
  _table: string;
  _action: string;
  /** Identifies the pull that produced this record (source + window + timestamp). */
  _batchId: string;
  _ingestedAt: string;
  _page: number;
  /** The row exactly as the source API returned it. */
  payload: Record<string, unknown>;
}

/* ----------------------------- Silver entities ---------------------------- */

export interface SilverEvent {
  event_id: string;
  event_name: string;
  event_tipoff: string | null;
  fb_event_number: number | null;
  event_type: number | null;
  is_parking_event: boolean;
  _batch_id: string;
  _ingested_at: string;
}

export interface SilverMember {
  fb_member_id: string;
  account_id: string;
  fb_card_number: number | null;
  name: string;
  email: string | null;
  post_code: string | null;
  season_id: number | null;
  area: string | null;
  row: string | null;
  seat: string | null;
  issue_date: string | null;
  _batch_id: string;
  _ingested_at: string;
}

export interface SilverTicket {
  fb_ticket_number: number;
  event_id: string;
  account_id: string;
  barcode_text: string | null;
  section: string | null;
  row: string | null;
  seat: string | null;
  owner_name: string | null;
  active: boolean;
  event_type: number | null;
  _batch_id: string;
  _ingested_at: string;
}

export interface SilverAttendance {
  fb_attendance_id: number;
  attendance_datetime: string | null;
  event_id: string;
  fb_ticket_number: number | null;
  ticket_type: string | null;
  account_id: string | null;
  fb_member_id: string | null;
  turnstile_name: string | null;
  gate_code: string | null;
  scan_result: string | null;
  is_successful: boolean;
  section: string | null;
  area: string | null;
  season_id: number | null;
  _batch_id: string;
  _ingested_at: string;
}

export interface SilverTurnstile {
  code: string;
  name: string;
  door_number: number | null;
  ip_address: string | null;
  last_online: string | null;
  battery_level: number | null;
  _batch_id: string;
  _ingested_at: string;
}

/* ------------------------------- Gold marts ------------------------------- */

/** Mirrors the source's TA_SummaryInformation endpoint, recomputed from facts. */
export interface GoldEventAttendanceSummary {
  event_id: string;
  event_name: string;
  event_tipoff: string | null;
  current_scan_count: number;
  total_capacity_count: number;
  stadium_fill_capacity: string;
}

/** Mirrors TA_SummaryInformationByTurnstile. */
export interface GoldTurnstileThroughput {
  turnstile_name: string;
  current_scan_count: number;
}

/** A member-level engagement mart with no direct source equivalent. */
export interface GoldMemberEngagement {
  fb_member_id: string;
  name: string;
  email: string | null;
  events_attended: number;
  total_scans: number;
  last_attendance: string | null;
}
