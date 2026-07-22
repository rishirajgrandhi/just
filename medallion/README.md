# Medallion Architecture — Example Setup

A small, **runnable** example of a [medallion architecture](https://www.databricks.com/glossary/medallion-architecture)
(Bronze → Silver → Gold) built around a data source that actually appears in
this repository's knowledge base: the **FC Cincinnati "API CRM Export Data
Integration"** (vault: `SP/D/0181`, `eth5yi-SPD0181_API_CRM_Export_Integration_FC_Cincinnati.md`).

That spec describes a paged, date-windowed REST API exposing stadium
access-control data — Events, Members, Tickets, Attendance, Turnstiles, and
pre-aggregated "TA Summary" stats. That incremental-pull shape is a textbook
fit for a bronze landing zone, which is why it was chosen as the example
source. The same layout applies to the **MLS API** (vault:
`96bbc8-MLS_API_Guide.md`), whose request/poll/retrieve warehouse pulls would
land in bronze the same way.

> The pipeline runs **offline out of the box** using bundled sample payloads,
> so no credentials or network access are required to see it work.

## The three layers

| Layer | Purpose | What this example does | Write mode |
|-------|---------|------------------------|------------|
| 🥉 **Bronze** | Raw landing zone | Pulls each CRM endpoint and stores every row **exactly as received**, wrapped in provenance metadata (`_source`, `_batchId`, `_ingestedAt`, `_page`). No parsing, no cleaning. | Append-only / immutable |
| 🥈 **Silver** | Cleaned & conformed | Casts types (numbers, booleans, ISO datetimes), renames to `snake_case`, drops rows with a missing natural key, and de-duplicates on the natural key (latest ingest wins). Produces well-typed entity tables. | Full rebuild (idempotent) |
| 🥇 **Gold** | Business marts | Joins/aggregates silver into consumption-ready tables — including a from-scratch recomputation of the source's own `TA_SummaryInformation` fill-percentage stats, plus a per-member engagement mart the source never exposed. | Full rebuild (idempotent) |

### Data flow

```
FC Cincinnati CRM API                Bronze              Silver                 Gold
(EventInformation, …)   ──ingest──▶  raw rows   ──clean──▶  events        ──agg──▶  event_attendance_summary
                                     + metadata             members                turnstile_throughput
                                     (append)               tickets                member_engagement
                                                            attendance
                                                            turnstiles
```

## Layout

```
medallion/
├── src/
│   ├── config.ts                 # source endpoints, credentials (env), incremental window
│   ├── types.ts                  # record shapes for each layer
│   ├── lib/
│   │   ├── lake.ts               # file-based "lakehouse" (JSONL per layer/table)
│   │   └── logger.ts
│   ├── ingest/
│   │   ├── fcCincinnatiClient.ts # paged API client (live + offline-sample modes)
│   │   └── sampleData.ts         # sample payloads shaped like the CRM spec
│   ├── bronze/ingest.ts          # 🥉 land raw rows + provenance
│   ├── silver/transform.ts       # 🥈 clean / type / de-dupe / conform
│   ├── gold/aggregate.ts         # 🥇 business marts
│   └── pipeline.ts               # orchestrates bronze → silver → gold
└── data/                         # generated lake output (git-ignored)
    ├── bronze/  silver/  gold/   # one <table>.jsonl file per layer
```

Each table is a [JSON Lines](https://jsonlines.org/) file — inspectable with
`cat`/`jq` — standing in for the Delta/Parquet tables a production medallion
stack (Spark, Databricks, DuckDB, Snowflake, …) would use.

## Running it

Requires Node 20+. `tsx` runs the TypeScript directly, so **no install step is
needed** if `tsx` is already on your `PATH`:

```bash
cd medallion

npx tsx src/pipeline.ts        # full run: bronze → silver → gold
npx tsx src/pipeline.ts bronze # ingest only
npx tsx src/pipeline.ts silver # rebuild silver from existing bronze
npx tsx src/pipeline.ts gold   # rebuild gold from existing silver
```

Or, after `npm install`, via the package scripts: `npm run pipeline`,
`npm run bronze`, `npm run silver`, `npm run gold`, `npm run clean`.

A full run prints the headline `event_attendance_summary` mart, e.g.:

```
┌─────────┬────────────┬──────────────────────────────┬────────────────────┬──────────────────────┬───────────────────────┐
│ event_id   │ event_name                   │ current_scan_count │ total_capacity_count │ stadium_fill_capacity │
├────────────┼──────────────────────────────┼────────────────────┼──────────────────────┼───────────────────────┤
│ 'EVT-1001' │ 'FC Cincinnati vs Columbus'  │ 3                  │ 3                    │ '100.0%'              │
└────────────┴──────────────────────────────┴────────────────────┴──────────────────────┴───────────────────────┘
```

## Pulling live data instead of samples

Set the CRM credentials from the spec as environment variables. When
`FCC_API_KEY` is present the ingest client switches from sample mode to the
real paged API pull (POST `Header` + `FromDateTime`/`ToDateTime`/`PageNumber`,
looping until `Statistics.NumberOfPages` is exhausted — exactly as documented
in `SP/D/0181` §3–§14):

```bash
export FCC_BASE_URL="http://<host>/FGB_WebApplication/CRM/Production/API/CRM"
export FCC_APP_ID="1001051148"
export FCC_API_KEY="<your key>"
export FCC_AGENCY_CODE="FCC"
export FROM_DATETIME="2022-01-01T00:00:00"
export TO_DATETIME="2022-01-31T23:59:59"   # spec caps most calls at a 30-day window
npx tsx src/pipeline.ts
```

## Why the layering pays off

The CRM API already ships pre-aggregated summaries (`TA_SummaryInformation`,
`…ByTurnstile`, `…ByArea`). This example deliberately **recomputes** those
numbers in the gold layer from the raw attendance + ticket facts landed in
bronze and conformed in silver. That is the whole point of the pattern:

- **Bronze** keeps an immutable, replayable copy of the source — if a
  transform is wrong, you fix silver/gold and rebuild, without re-pulling.
- **Silver** is where correctness lives once (type-casting, de-duplication,
  dropping bad rows), so every downstream consumer inherits it.
- **Gold** marts — including ones the source never exposed, like
  `member_engagement` — become cheap, trustworthy derivations rather than
  bespoke one-off queries.

## Extending this example

- **Add a source** — add a `SourceConfig` in `config.ts` (e.g. the MLS API) and
  a matching client under `ingest/`; bronze/silver/gold are source-agnostic.
- **Add an entity** — add a `build<Entity>()` in `silver/transform.ts` and a
  `Silver<Entity>` type in `types.ts`.
- **Add a mart** — add an aggregation in `gold/aggregate.ts` and a `Gold<Mart>`
  type. The `TA_SummaryInformationByArea` drill-downs (§9, §11–§13) are natural
  next marts to build from the existing silver `attendance` table.
```
