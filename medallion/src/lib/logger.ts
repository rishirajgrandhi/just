/** Tiny structured console logger so pipeline runs are easy to follow. */
export function log(layer: string, message: string, extra?: Record<string, unknown>): void {
  const suffix = extra ? " " + JSON.stringify(extra) : "";
  console.log(`[${layer}] ${message}${suffix}`);
}
