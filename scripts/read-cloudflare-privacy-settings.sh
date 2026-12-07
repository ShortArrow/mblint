#!/usr/bin/env bash
# Prints, without changing anything, the two Cloudflare settings the marketplace's privacy page depends on:
# the `observability` setting of the deployed Worker, and the zone's Logpush jobs with the fields each exports.
#
# Reads:
#   CLOUDFLARE_API_TOKEN   an API token; its value is never printed
#   CLOUDFLARE_ACCOUNT_ID  the account that holds the Worker
#   CLOUDFLARE_ZONE_ID     the zone of shortarrow.jp
#   WORKER_NAME            optional; defaults to mblint-marketplace
#
# The token needs these permissions (names as Cloudflare's API documentation gives them):
#   Account > Workers Scripts Read  for GET /accounts/{account_id}/workers/scripts/{script_name}/script-settings
#   Zone > Logs Write               for GET /zones/{zone_id}/logpush/jobs; Cloudflare accepts no read-only permission
#                                   for listing Logpush jobs, and the dashboard calls this one "Logs Edit"
# Only GET requests are sent. A Logpush job's destination_conf can hold credentials, so only its sanitized
# destination_name is printed.
set -euo pipefail

: "${CLOUDFLARE_API_TOKEN:?set CLOUDFLARE_API_TOKEN}"
: "${CLOUDFLARE_ACCOUNT_ID:?set CLOUDFLARE_ACCOUNT_ID}"
: "${CLOUDFLARE_ZONE_ID:?set CLOUDFLARE_ZONE_ID}"
worker="${WORKER_NAME:-mblint-marketplace}"
api="https://api.cloudflare.com/client/v4"
status=0

get() {
  printf 'Authorization: Bearer %s\n' "$CLOUDFLARE_API_TOKEN" | curl -sS --max-time 60 -X GET -H @- "$api$1"
}

echo "== observability of the Worker $worker"
get "/accounts/$CLOUDFLARE_ACCOUNT_ID/workers/scripts/$worker/script-settings" | node -e '
  let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
    const r = JSON.parse(s);
    if (!r.success) { console.log("request failed:", JSON.stringify(r.errors)); process.exitCode = 1; return; }
    console.log(JSON.stringify(r.result.observability ?? null, null, 2));
  });' || status=1

echo "== Logpush jobs of the zone"
get "/zones/$CLOUDFLARE_ZONE_ID/logpush/jobs" | node -e '
  let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
    const r = JSON.parse(s);
    if (!r.success) { console.log("request failed:", JSON.stringify(r.errors)); process.exitCode = 1; return; }
    if (r.result.length === 0) console.log("no Logpush jobs");
    for (const job of r.result) {
      console.log(JSON.stringify({
        id: job.id, name: job.name, dataset: job.dataset, enabled: job.enabled,
        destination_name: job.destination_name,
        field_names: job.output_options?.field_names ?? null,
        logpull_options: job.logpull_options ?? null,
      }, null, 2));
    }
  });' || status=1
exit "$status"
