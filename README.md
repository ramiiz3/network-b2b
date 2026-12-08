# NETWORK B2B — V3.1 Hostinger-ready source

NETWORK is a global B2B business platform for professional discovery, companies, commercial opportunities, procurement/RFQs, investment, events, messaging and business relationships.

## Deploy to Hostinger Business

Use one managed Node.js Web App for both the React/Vite frontend and the Node API. Hostinger's assigned `PORT` is used automatically, and API requests use the same HTTPS domain as the frontend. This consumes one Node.js website slot.

Follow [`HOSTINGER-DEPLOY-V3.1.md`](HOSTINGER-DEPLOY-V3.1.md) for hPanel build settings, environment variables, testing and database safety.

## Build settings

- Framework: Other
- Runtime: Node.js 22.x
- Package manager: npm
- Build command: `npm run build`
- Output directory: `dist`
- Entry file: `api-server/index.mjs`

## Local Mac testing

```bash
chmod +x START-LOCAL-V3.1.command CHECK-LOCAL-V3.1.command
./START-LOCAL-V3.1.command
```

The launcher starts the API locally and Vite on a free port. It does not stop unknown processes.

## Checks

```bash
npm run test:api
npm run build
```

## Database status

V3.1 keeps the existing SQLite data layer for a single-instance pilot. Production mode places the DB under `$HOME/.network-b2b/networking.sqlite`, outside the versioned build directory. Confirm data survives an app restart and a redeploy before accepting users. Do not run multiple API replicas. Migrate to Hostinger MySQL or an external managed PostgreSQL service before broader public launch or horizontal scaling.

## Source control

The recommended source-control repository is a private GitHub repository named `network-b2b`. See `GITHUB-PUSH-GUIDE.md` for first push, secret/data exclusions, and release workflow.

## GitHub source repository

See `GITHUB-REPOSITORY-SETUP.md` or run `./PUSH-TO-GITHUB.command` to initialise a private GitHub repository and push the first `main` branch. Review the staged file list before confirming.
