/**
 * Bundled sample payloads shaped like the FC Cincinnati CRM API responses
 * (vault: SP/D/0181). Used automatically when no live API key is configured so
 * the pipeline runs offline.
 *
 * The data is deliberately "dirty" — duplicate rows, string-encoded numbers,
 * blank keys, mixed casing — so the silver layer has real cleaning to do.
 */

/** Raw rows keyed by logical table name. Values match the spec's field names. */
export const SAMPLE_ROWS: Record<string, Record<string, unknown>[]> = {
  events: [
    { EventID: "EVT-1001", EventName: "FC Cincinnati vs Columbus", EventTipOff: "2022-01-08T19:30:00", FBEventNumber: "5001", EventType: 1, IsParkingEvent: 0 },
    { EventID: "EVT-1002", EventName: "FC Cincinnati vs Nashville", EventTipOff: "2022-01-15T18:00:00", FBEventNumber: "5002", EventType: 1, IsParkingEvent: 0 },
    { EventID: "EVT-9001", EventName: "Matchday Parking", EventTipOff: "2022-01-15T15:00:00", FBEventNumber: "5003", EventType: 3, IsParkingEvent: 1 },
    // Duplicate of EVT-1001 arriving on a later page — silver must de-dupe.
    { EventID: "EVT-1001", EventName: "FC Cincinnati vs Columbus", EventTipOff: "2022-01-08T19:30:00", FBEventNumber: "5001", EventType: 1, IsParkingEvent: 0 },
  ],
  members: [
    { FBMemberID: "M-0001", AccountID: "ACC-501", FBCardNumber: "800001", Name: "Ada Lovelace", Email: "ada@example.com", PostCode: "45202", SeasonID: 2022, Area: "West Stand", Row: "12", Seat: "5", IssueDate: "2019-06-01T09:00:00" },
    { FBMemberID: "M-0002", AccountID: "ACC-502", FBCardNumber: "800002", Name: "Alan Turing", Email: "alan@example.com", PostCode: "45203", SeasonID: 2022, Area: "East Stand", Row: "3", Seat: "18", IssueDate: "2020-08-14T10:30:00" },
    { FBMemberID: "M-0003", AccountID: "ACC-503", FBCardNumber: "800003", Name: "Grace Hopper", Email: "", PostCode: "45204", SeasonID: 2022, Area: "West Stand", Row: "12", Seat: "6", IssueDate: "2021-01-20T12:00:00" },
    // Blank natural key — silver must drop this row.
    { FBMemberID: "", AccountID: "ACC-504", FBCardNumber: "0", Name: "Corrupt Row", Email: "", PostCode: "", SeasonID: 0, Area: "", Row: "", Seat: "", IssueDate: "" },
  ],
  tickets: [
    { FBTicketNumber: "70001", EventID: "EVT-1001", AccountID: "ACC-501", BarcodeText: "BC70001", Section: "W1", Row: "12", Seat: "5", OwnerName: "Ada Lovelace", Active: 1, EventType: 1 },
    { FBTicketNumber: "70002", EventID: "EVT-1001", AccountID: "ACC-502", BarcodeText: "BC70002", Section: "E1", Row: "3", Seat: "18", OwnerName: "Alan Turing", Active: 1, EventType: 1 },
    { FBTicketNumber: "70003", EventID: "EVT-1001", AccountID: "ACC-503", BarcodeText: "BC70003", Section: "W1", Row: "12", Seat: "6", OwnerName: "Grace Hopper", Active: 1, EventType: 1 },
    { FBTicketNumber: "70004", EventID: "EVT-1002", AccountID: "ACC-501", BarcodeText: "BC70004", Section: "W1", Row: "12", Seat: "5", OwnerName: "Ada Lovelace", Active: 1, EventType: 1 },
    { FBTicketNumber: "70005", EventID: "EVT-1002", AccountID: "ACC-502", BarcodeText: "BC70005", Section: "E1", Row: "3", Seat: "18", OwnerName: "Alan Turing", Active: 0, EventType: 1 },
  ],
  attendance: [
    { FBAttendanceID: "900001", AttendanceDatetime: "2022-01-08T18:41:00", EventID: "EVT-1001", FBTicketNumber: "70001", TicketType: "Card", AccountId: "ACC-501", FBMemberID: "M-0001", TurnstileName: "West A", GateCode: "WA", ScanResult: "Success", Section: "W1", SeasonID: 2022 },
    { FBAttendanceID: "900002", AttendanceDatetime: "2022-01-08T18:52:00", EventID: "EVT-1001", FBTicketNumber: "70002", TicketType: "Card", AccountId: "ACC-502", FBMemberID: "M-0002", TurnstileName: "East A", GateCode: "EA", ScanResult: "Success", Section: "E1", SeasonID: 2022 },
    { FBAttendanceID: "900003", AttendanceDatetime: "2022-01-08T19:05:00", EventID: "EVT-1001", FBTicketNumber: "70003", TicketType: "Barcode", AccountId: "ACC-503", FBMemberID: "M-0003", TurnstileName: "West A", GateCode: "WA", ScanResult: "Success", Section: "W1", SeasonID: 2022 },
    // Failed scan — counts as attendance row but NOT as a successful entry.
    { FBAttendanceID: "900004", AttendanceDatetime: "2022-01-08T19:10:00", EventID: "EVT-1001", FBTicketNumber: "70003", TicketType: "Barcode", AccountId: "ACC-503", FBMemberID: "M-0003", TurnstileName: "West A", GateCode: "WA", ScanResult: "Failed", FailureReason: "Already scanned", Section: "W1", SeasonID: 2022 },
    { FBAttendanceID: "900005", AttendanceDatetime: "2022-01-15T17:20:00", EventID: "EVT-1002", FBTicketNumber: "70004", TicketType: "Card", AccountId: "ACC-501", FBMemberID: "M-0001", TurnstileName: "West A", GateCode: "WA", ScanResult: "Success", Section: "W1", SeasonID: 2022 },
    // Duplicate scan event — silver must de-dupe on FBAttendanceID.
    { FBAttendanceID: "900005", AttendanceDatetime: "2022-01-15T17:20:00", EventID: "EVT-1002", FBTicketNumber: "70004", TicketType: "Card", AccountId: "ACC-501", FBMemberID: "M-0001", TurnstileName: "West A", GateCode: "WA", ScanResult: "Success", Section: "W1", SeasonID: 2022 },
  ],
  turnstiles: [
    { Code: "WA", Name: "West A", DoorNumber: "1", IPAddress: "10.114.132.20", LastOnline: "2022-01-15T20:00:00", BatteryLevel: "88" },
    { Code: "EA", Name: "East A", DoorNumber: "2", IPAddress: "10.114.132.21", LastOnline: "2022-01-15T20:00:00", BatteryLevel: "72" },
  ],
};
