/**
 * Optional local-dev logging only (DEBUG defaults to false).
 * Never logs selected text or message payloads.
 */
const DEBUG = false;

export function devLog(scope, message) {
  if (!DEBUG) return;
  console.log(`[Uni:${scope}]`, message);
}

export function devWarn(scope, message) {
  if (!DEBUG) return;
  console.warn(`[Uni:${scope}]`, message);
}