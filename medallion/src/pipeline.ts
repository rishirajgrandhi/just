/**
 * Pipeline entrypoint. Orchestrates the medallion layers in order.
 *
 *   npm run pipeline        # bronze -> silver -> gold (full refresh)
 *   npm run bronze          # ingest only
 *   npm run silver          # rebuild silver from existing bronze
 *   npm run gold            # rebuild gold from existing silver
 *
 * Bronze is append-only; running the pipeline again lands a new batch and the
 * silver de-dupe keeps the latest version of each record.
 */
import { runBronze } from "./bronze/ingest.js";
import { runSilver } from "./silver/transform.js";
import { runGold } from "./gold/aggregate.js";
import { log } from "./lib/logger.js";

async function main(): Promise<void> {
  const stage = process.argv[2] ?? "all";

  if (stage === "all" || stage === "bronze") await runBronze();
  if (stage === "all" || stage === "silver") runSilver();
  if (stage === "all" || stage === "gold") runGold();

  if (!["all", "bronze", "silver", "gold"].includes(stage)) {
    log("pipeline", `unknown stage "${stage}" — use one of: all | bronze | silver | gold`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("[pipeline] failed:", err);
  process.exit(1);
});
