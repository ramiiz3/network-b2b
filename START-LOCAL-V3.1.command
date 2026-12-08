#!/bin/bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

fail() { echo "\nERROR: $1" >&2; exit 1; }

if ! command -v node >/dev/null 2>&1; then fail "Node.js 22.5 or newer is required."; fi
NODE_MAJOR="$(node -p "Number(process.versions.node.split('.')[0])")"
NODE_MINOR="$(node -p "Number(process.versions.node.split('.')[1])")"
if [ "$NODE_MAJOR" -lt 22 ] || { [ "$NODE_MAJOR" -eq 22 ] && [ "$NODE_MINOR" -lt 5 ]; }; then
  fail "V3.1 requires Node.js 22.5 or newer. Found $(node --version)."
fi
if [ ! -x "node_modules/.bin/vite" ]; then
  echo "Installing frontend dependencies..."
  npm install --no-audit --no-fund
fi

port_in_use() {
  node -e 'const net=require("node:net");const s=net.createConnection({host:"127.0.0.1",port:Number(process.argv[1])});s.setTimeout(500);s.once("connect",()=>{s.destroy();process.exit(0)});s.once("timeout",()=>{s.destroy();process.exit(1)});s.once("error",()=>process.exit(1));' "$1" >/dev/null 2>&1
}
ready_v31_api() {
  local port="$1" payload version database
  payload="$(curl -fsS --max-time 1 "http://127.0.0.1:${port}/health/ready" 2>/dev/null || true)"
  [ -n "$payload" ] || return 1
  version="$(printf '%s' "$payload" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{process.stdout.write(JSON.parse(s).data?.version||'')}catch{}})")"
  database="$(printf '%s' "$payload" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{process.stdout.write(JSON.parse(s).data?.database||'')}catch{}})")"
  [ "$version" = "3.1.0" ] && [ "$database" = "sqlite-local" ]
}

API_PORT=""
API_OWNED="false"
for port in $(seq 4000 4010); do
  if port_in_use "$port" && ready_v31_api "$port"; then
    API_PORT="$port"
    echo "Reusing NETWORK B2B API V3.1 on port ${API_PORT}."
    break
  fi
done
if [ -z "$API_PORT" ]; then
  for port in $(seq 4000 4010); do
    if ! port_in_use "$port"; then API_PORT="$port"; API_OWNED="true"; break; fi
  done
fi
[ -n "$API_PORT" ] || fail "Ports 4000–4010 are occupied. No unknown process was stopped. Check with: lsof -nP -iTCP:4000-4010 -sTCP:LISTEN"

FRONTEND_PORT=""
for port in $(seq 5174 5184); do
  if ! port_in_use "$port"; then FRONTEND_PORT="$port"; break; fi
done
[ -n "$FRONTEND_PORT" ] || fail "Ports 5174–5184 are occupied. Close an unused Vite process and retry."

API_PID=""
cleanup() {
  if [ -n "$API_PID" ]; then kill "$API_PID" 2>/dev/null || true; wait "$API_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT INT TERM
if [ "$API_OWNED" = "true" ]; then
  echo "Starting NETWORK B2B API V3.1 on port ${API_PORT}..."
  NETWORK_API_HOST=127.0.0.1 NETWORK_API_PORT="$API_PORT" node --disable-warning=ExperimentalWarning ./api-server/index.mjs &
  API_PID=$!
  READY="false"
  for attempt in $(seq 1 50); do
    if ready_v31_api "$API_PORT"; then READY="true"; break; fi
    if ! kill -0 "$API_PID" 2>/dev/null; then break; fi
    sleep 0.25
  done
  [ "$READY" = "true" ] || fail "API V3.1 did not become ready. Read the API error above."
fi

API_URL="http://127.0.0.1:${API_PORT}"
FRONTEND_URL="http://localhost:${FRONTEND_PORT}"
echo ""
echo "NETWORK B2B V3.1 is ready"
echo "API:      ${API_URL}"
echo "Frontend: ${FRONTEND_URL}"
echo ""
echo "Create or sign in to one NETWORK account. Registration creates the searchable profile automatically."
echo "This is a local shared service; internet users need the hosted deployment."
echo "Press Ctrl+C to stop this frontend session."
echo ""
VITE_NETWORK_API_URL="$API_URL" npm run dev -- --host 127.0.0.1 --port "$FRONTEND_PORT" --strictPort
