/**
 * SILVER — cleaned, conformed, de-duplicated.
 *
 * Responsibility: read raw bronze rows and produce well-typed entity tables.
 * Steps applied per entity:
 *   1. cast source fields to real types (numbers, booleans, ISO datetimes)
 *   2. rename to consistent snake_case columns
 *   3. drop rows with a missing natural key
 *   4. de-duplicate on the natural key, keeping the most recently ingested copy
 *
 * Silver is fully rebuilt from bronze on every run (idempotent).
 */
import { readTable, overwrite } from "../lib/lake.js";
import { log } from "../lib/logger.js";
import type {
  BronzeRecord,
  SilverEvent,
  SilverMember,
  SilverTicket,
  SilverAttendance,
  SilverTurnstile,
} from "../types.js";

/* ------------------------------- casting helpers ------------------------------ */

function str(v: unknown): string {
  return v === null || v === undefined ? "" : String(v).trim();
}
function strOrNull(v: unknown): string | null {
  const s = str(v);
  return s.length ? s : null;
}
function num(v: unknown): number | null {
  if (v === null || v === undefined || str(v) === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function bool(v: unknown): boolean {
  const s = str(v).toLowerCase();
  return s === "1" || s === "true";
}
/** Normalise a source DateTime (CCYY-MM-DDThh:mm:ss) to an ISO string. */
function isoDate(v: unknown): string | null {
  const s = str(v);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** De-duplicate rows on a composite natural key, last write wins. */
function dedupe<T>(rows: T[], key: (r: T) => string): T[] {
  const byKey = new Map<string, T>();
  for (const row of rows) byKey.set(key(row), row);
  return [...byKey.values()];
}

/** Read a bronze table sorted so the newest ingest is applied last (wins dedupe). */
function bronzeRows(table: string): BronzeRecord[] {
  return readTable<BronzeRecord>("bronze", table).sort((a, b) =>
    a._ingestedAt.localeCompare(b._ingestedAt),
  );
}

/* --------------------------------- transforms --------------------------------- */

function buildEvents(): SilverEvent[] {
  const rows = bronzeRows("events")
    .map((b): SilverEvent => {
      const p = b.payload;
      return {
        event_id: str(p.EventID),
        event_name: str(p.EventName),
        event_tipoff: isoDate(p.EventTipOff),
        fb_event_number: num(p.FBEventNumber),
        event_type: num(p.EventType),
        is_parking_event: bool(p.IsParkingEvent),
        _batch_id: b._batchId,
        _ingested_at: b._ingestedAt,
      };
    })
    .filter((e) => e.event_id.length > 0);
  return dedupe(rows, (e) => e.event_id);
}

function buildMembers(): SilverMember[] {
  const rows = bronzeRows("members")
    .map((b): SilverMember => {
      const p = b.payload;
      return {
        fb_member_id: str(p.FBMemberID),
        account_id: str(p.AccountID),
        fb_card_number: num(p.FBCardNumber),
        name: str(p.Name),
        email: strOrNull(p.Email),
        post_code: strOrNull(p.PostCode),
        season_id: num(p.SeasonID),
        area: strOrNull(p.Area),
        row: strOrNull(p.Row),
        seat: strOrNull(p.Seat),
        issue_date: isoDate(p.IssueDate),
        _batch_id: b._batchId,
        _ingested_at: b._ingestedAt,
      };
    })
    .filter((m) => m.fb_member_id.length > 0);
  return dedupe(rows, (m) => m.fb_member_id);
}

function buildTickets(): SilverTicket[] {
  const rows = bronzeRows("tickets")
    .map((b): SilverTicket => {
      const p = b.payload;
      return {
        fb_ticket_number: num(p.FBTicketNumber) ?? 0,
        event_id: str(p.EventID),
        account_id: str(p.AccountID),
        barcode_text: strOrNull(p.BarcodeText),
        section: strOrNull(p.Section),
        row: strOrNull(p.Row),
        seat: strOrNull(p.Seat),
        owner_name: strOrNull(p.OwnerName),
        active: bool(p.Active),
        event_type: num(p.EventType),
        _batch_id: b._batchId,
        _ingested_at: b._ingestedAt,
      };
    })
    .filter((t) => t.fb_ticket_number > 0 && t.event_id.length > 0);
  return dedupe(rows, (t) => `${t.fb_ticket_number}|${t.event_id}`);
}

function buildAttendance(): SilverAttendance[] {
  const rows = bronzeRows("attendance")
    .map((b): SilverAttendance => {
      const p = b.payload;
      const scanResult = strOrNull(p.ScanResult);
      return {
        fb_attendance_id: num(p.FBAttendanceID) ?? 0,
        attendance_datetime: isoDate(p.AttendanceDatetime),
        event_id: str(p.EventID),
        fb_ticket_number: num(p.FBTicketNumber),
        ticket_type: strOrNull(p.TicketType),
        account_id: strOrNull(p.AccountId),
        fb_member_id: strOrNull(p.FBMemberID),
        turnstile_name: strOrNull(p.TurnstileName),
        gate_code: strOrNull(p.GateCode),
        scan_result: scanResult,
        is_successful: (scanResult ?? "").toLowerCase() === "success",
        section: strOrNull(p.Section),
        area: strOrNull(p.Area),
        season_id: num(p.SeasonID),
        _batch_id: b._batchId,
        _ingested_at: b._ingestedAt,
      };
    })
    .filter((a) => a.fb_attendance_id > 0 && a.event_id.length > 0);
  return dedupe(rows, (a) => String(a.fb_attendance_id));
}

function buildTurnstiles(): SilverTurnstile[] {
  const rows = bronzeRows("turnstiles")
    .map((b): SilverTurnstile => {
      const p = b.payload;
      return {
        code: str(p.Code),
        name: str(p.Name),
        door_number: num(p.DoorNumber),
        ip_address: strOrNull(p.IPAddress),
        last_online: isoDate(p.LastOnline),
        battery_level: num(p.BatteryLevel),
        _batch_id: b._batchId,
        _ingested_at: b._ingestedAt,
      };
    })
    .filter((t) => t.code.length > 0);
  return dedupe(rows, (t) => t.code);
}

export function runSilver(): void {
  log("silver", "rebuilding conformed entities from bronze");

  const events = buildEvents();
  const members = buildMembers();
  const tickets = buildTickets();
  const attendance = buildAttendance();
  const turnstiles = buildTurnstiles();

  overwrite("silver", "events", events);
  overwrite("silver", "members", members);
  overwrite("silver", "tickets", tickets);
  overwrite("silver", "attendance", attendance);
  overwrite("silver", "turnstiles", turnstiles);

  log("silver", "rebuild complete", {
    events: events.length,
    members: members.length,
    tickets: tickets.length,
    attendance: attendance.length,
    turnstiles: turnstiles.length,
  });
}
