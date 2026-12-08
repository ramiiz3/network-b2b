#!/bin/bash
set -euo pipefail

API_URL="${1:-http://127.0.0.1:4000}"
command -v curl >/dev/null 2>&1 || { echo "curl is required."; exit 1; }

HEALTH="$(curl -fsS --max-time 3 "${API_URL%/}/health/ready")" || { echo "API is not responding at ${API_URL}."; exit 1; }
node -e 'const h=JSON.parse(process.argv[1]).data; console.log("NETWORK API:", h.version); console.log("Status:", h.status); console.log("Database:", h.database); console.log("Shared across browsers:", h.sharedAcrossBrowsers); if (h.version !== "3.1.0" || h.status !== "ready") process.exit(1);' "$HEALTH"
