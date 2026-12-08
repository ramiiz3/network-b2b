# NETWORK B2B V3.1 — Hostinger Business deployment

This release is prepared for Hostinger's managed Node.js Web App hosting. The Vite frontend and the existing Node API are served from **one Node.js application and one HTTPS origin**. This uses one Node.js website slot. It does not require Docker, Caddy, a VPS, or a second API subdomain.

## What changed for Hostinger

- The Node server listens on Hostinger's assigned `PORT` and binds to `0.0.0.0` in the managed hosting environment.
- The API and Vite production build are served from the same domain. `/v1/*` and `/health/*` remain API routes; other paths serve the React app.
- Production browser requests default to the current site origin. No localhost API URL is baked into the deployed frontend.
- Production database path defaults to `$HOME/.network-b2b/networking.sqlite`, outside the deployed project folder. `NETWORK_DB_PATH` or `NETWORK_DATA_DIR` can override it.
- Local Mac development continues to use `127.0.0.1:4000` and Vite on a local port.

## Deploy in Hostinger hPanel

1. Open **Websites → Create site → Web App (Node.js)**. Choose the domain or subdomain for NETWORK.
2. Choose **Upload your files** and upload this ZIP, or connect a Git repository containing these project files. The project root must contain `package.json`, `src/`, `api-server/`, `vite.config.ts`, and `index.html`.
3. In build settings choose:
   - Framework preset: **Other** (this is a Vite frontend plus a custom Node HTTP entry point)
   - Runtime: **Node.js**
   - Node version: **22.x** (the API uses the built-in `node:sqlite` module, which requires Node 22.5 or newer)
   - Package manager: **npm**
   - Root directory: project root
   - Build command: `npm run build`
   - Output directory: `dist`
   - Entry file: `api-server/index.mjs`
4. Add these environment variables in the Hostinger app settings:
   - `NODE_ENV` = `production`
   - `NETWORK_API_HOST` = `0.0.0.0`
   - `NETWORK_ALLOWED_ORIGINS` = `https://YOUR-CHOSEN-DOMAIN` (exact origin, no trailing slash; add a comma-separated second origin only if you also serve the app from `www`)
   - Leave `VITE_NETWORK_API_URL` unset/empty for same-origin operation. If you set it, it must equal the public HTTPS origin of this same app.
   - Do not set `PORT`; Hostinger assigns it.
   - Do not set `NETWORK_DB_PATH` inside the deployed project directory. The default location is under `$HOME/.network-b2b/`.
5. Deploy. Open `https://YOUR-CHOSEN-DOMAIN/health/ready`. It should return JSON with `status: ready`, `database: sqlite-persistent`, `internetAccessible: true`, and `version: 3.1.0`.
6. Open the app, create two different NETWORK accounts in separate browser sessions, and verify search, connect → received → accept, messages, company pages, opportunities and event registrations.
7. Restart the app in hPanel and verify both accounts and their records remain. Do not announce launch until this persistence test passes.

## Build settings and runtime constraints

Hostinger manages the Node process and supplies the listening port. Do not start PM2, Docker, an extra API port, a queue worker, or a second server process from this app. The app uses polling/request-response for live updates and does not require inbound WebSockets. Keep each HTTP request short.

Hostinger's managed Web/Cloud Node.js hosting documents a 120-second request timeout, no inbound WebSockets, no always-running background workers, and no custom ports or Docker/Redis/Python services. All Node.js sites on the plan share the account's process and memory limits. See Hostinger's current limits before adding load or other Node apps.

## Database and data safety

V3.1 retains the project's SQLite data layer for a controlled single-process pilot. It is one database file on the hosting account's home filesystem, not a managed MySQL/PostgreSQL service. Do **not** deploy multiple API instances or attempt horizontal scaling with this SQLite setup.

The app is configured to keep the SQLite file outside the deployed project folder so a code upload/redeploy does not intentionally overwrite it. However, confirm that the file under `$HOME/.network-b2b/` remains after Hostinger restarts and a redeploy before accepting production users. Back up that directory before every update.

Before a broad public launch or meaningful transaction volume, migrate this database to Hostinger MySQL (or an external managed PostgreSQL provider) and run the full two-account, transaction, backup and restore test suite. Hostinger Web/Cloud hosting offers MySQL; PostgreSQL is not hosted directly on those plans.

## Not yet production-integrated

- Payment gateway and verified ticket-payment webhooks
- Transactional email, email verification and password-reset delivery
- QR ticket issuance and scanner/check-in device flow
- Production-grade file/object storage for profile, company, pitch-deck and event uploads
- Admin moderation operations, incident response, privacy/terms review and backup automation
- PostgreSQL/MySQL migration and restore drill

Do not put real payment card details, confidential pitch decks, or sensitive buyer/supplier documents into this pilot until those controls are implemented.
