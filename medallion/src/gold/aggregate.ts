/**
 * GOLD — business-level marts.
 *
 * Responsibility: join and aggregate the clean silver entities into
 * consumption-ready tables. Notably we recompute the source's own
 * "TA Summary" figures (§8, §10) straight from the raw attendance + ticket
 * facts — demonstrating the payoff of the medallion layering: once the facts
 * are conformed in silver, gold marts (and new ones the source never exposed,
 * like per-member engagement) are cheap to derive and to trust.
 */
import { readTable, overwrite } from "../lib/lake.js";
import { log } from "../lib/logger.js";
import type {
  SilverEvent,
  SilverMember,
  SilverTicket,
  SilverAttendance,
  GoldEventAttendanceSummary,
  GoldTurnstileThroughput,
  GoldMemberEngagement,
} from "../types.js";

function pct(part: number, whole: number): string {
  if (whole <= 0) return "0.0%";
  return `${((part / whole) * 100).toFixed(1)}%`;
}

/** Per-event successful entries vs active tickets → stadium fill %. (mirrors TA_SummaryInformation) */
function eventAttendanceSummary(
  events: SilverEvent[],
  tickets: SilverTicket[],
  attendance: SilverAttendance[],
): GoldEventAttendanceSummary[] {
  return events.map((event) => {
    const activeTickets = tickets.filter(
      (t) => t.event_id === event.event_id && t.active,
    ).length;
    const scans = attendance.filter(
      (a) => a.event_id === event.event_id && a.is_successful,
    ).length;
    return {
      event_id: event.event_id,
      event_name: event.event_name,
      event_tipoff: event.event_tipoff,
      current_scan_count: scans,
      total_capacity_count: activeTickets,
      stadium_fill_capacity: pct(scans, activeTickets),
    };
  });
}

/** Successful entries per turnstile. (mirrors TA_SummaryInformationByTurnstile) */
function turnstileThroughput(attendance: SilverAttendance[]): GoldTurnstileThroughput[] {
  const counts = new Map<string, number>();
  for (const a of attendance) {
    if (!a.is_successful || !a.turnstile_name) continue;
    counts.set(a.turnstile_name, (counts.get(a.turnstile_name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([turnstile_name, current_scan_count]) => ({ turnstile_name, current_scan_count }))
    .sort((a, b) => b.current_scan_count - a.current_scan_count);
}

/** Per-member attendance engagement — a mart with no direct source endpoint. */
function memberEngagement(
  members: SilverMember[],
  attendance: SilverAttendance[],
): GoldMemberEngagement[] {
  return members
    .map((member) => {
      const scans = attendance.filter(
        (a) => a.fb_member_id === member.fb_member_id && a.is_successful,
      );
      const events = new Set(scans.map((a) => a.event_id));
      const last = scans
        .map((a) => a.attendance_datetime)
        .filter((d): d is string => d !== null)
        .sort()
        .at(-1) ?? null;
      return {
        fb_member_id: member.fb_member_id,
        name: member.name,
        email: member.email,
        events_attended: events.size,
        total_scans: scans.length,
        last_attendance: last,
      };
    })
    .sort((a, b) => b.total_scans - a.total_scans);
}

export function runGold(): void {
  log("gold", "building marts from silver");

  const events = readTable<SilverEvent>("silver", "events");
  const members = readTable<SilverMember>("silver", "members");
  const tickets = readTable<SilverTicket>("silver", "tickets");
  const attendance = readTable<SilverAttendance>("silver", "attendance");

  const summary = eventAttendanceSummary(events, tickets, attendance);
  const throughput = turnstileThroughput(attendance);
  const engagement = memberEngagement(members, attendance);

  overwrite("gold", "event_attendance_summary", summary);
  overwrite("gold", "turnstile_throughput", throughput);
  overwrite("gold", "member_engagement", engagement);

  log("gold", "marts complete", {
    event_attendance_summary: summary.length,
    turnstile_throughput: throughput.length,
    member_engagement: engagement.length,
  });

  // Print the headline mart so a pipeline run shows a tangible result.
  console.table(summary);
}
