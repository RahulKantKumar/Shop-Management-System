# Dev Electricals — Project Overview & Architecture

This repository implements a small billing and inventory application built with a React + Vite frontend and a minimal Node.js backend exposing a local SQLite API. The app is opinionated for small shops: it stores products and bills locally in SQLite, supports Google Sheet import for bulk inventory updates, and can optionally back up data to a remote Google Apps Script endpoint.

This README explains the architecture, how the pieces interact, key workflows (development, production, sync/backup), and where to look when changing UI or server behavior.

## High-level Architecture

- Frontend: React (Vite) app in `src/` — single-page application with pages in `src/pages` and shared UI components in `src/components`.
- Backend: lightweight Node.js HTTP server in `server/index.mjs` that opens a SQLite database (`data/shop.sqlite`) and provides JSON API endpoints under `/api/*`.
- Database: SQLite (using `better-sqlite3`) with schema created at runtime; initial data seeded from `server/seed.mjs` if the inventory table is empty.
- Dev runner: `scripts/dev.mjs` concurrently starts the backend and the Vite dev server for HMR.

Diagram (conceptual): frontend <-> Vite dev server (8080) --proxy--> backend API (3001) <-> SQLite

## Project layout (important files)

- `server/index.mjs` — API server, DB schema, request handlers, sync/backup logic.
- `server/seed.mjs` — `initialInventory` used to populate DB on first run.
- `src/` — React source code.
  - `src/pages/` — main pages (Home, Inventory, Billing, etc.).
  - `src/components/layout/TopBar.tsx` and `AppShell.tsx` — global layout and header.
  - `src/components/ui/sonner.tsx` — wrapper around Sonner toast notifications.
  - `src/services/` — API clients used by React (e.g. `inventory.ts`, `billing.ts`, `backup.ts`).
- `vite.config.ts` — dev server and proxy configuration.
- `package.json` — scripts and dependencies.

## API Summary (server/index.mjs)

Common endpoints used by the frontend:

- `GET /api/health` — returns the path to the SQLite DB and a basic health check.
- `GET /api/inventory` — list inventory rows.
- `POST /api/inventory` — add inventory (upsert-like behaviour via SQL `ON CONFLICT`).
- `PUT /api/inventory/:previousId` — replace or rename an item (validates for duplicate IDs).
- `POST /api/inventory/sync` — fetches a Google Sheet (configured via `GOOGLE_SHEET_URL`) and replaces/updates rows; called when user triggers sync.
- `GET /api/inventory/sync-status` — returns last sync metadata.
- `GET /api/bills` — list saved bills (invoices).
- `POST /api/bills` — record a bill and consume stock quantities.
- `POST /api/backup` and `GET /api/backup/status` — integration to push data to a remote Google Apps Script endpoint and check reminder state.

See `server/index.mjs` for implementation details and validation rules.

## Development

Install dependencies and start both servers (backend + Vite):

```bash
npm install
npm run dev
```

- Dev runner: `npm run dev` launches `scripts/dev.mjs`, which spawns the backend (`node server/index.mjs`) and the Vite dev server. The app will be available at `http://localhost:8080` and the API at `http://localhost:3001`.
- HMR: Vite provides hot module replacement for frontend edits. Backend logs appear in the same terminal.

Common dev tips:
- If you change backend-only code, backend restarts (child process); frontend HMR remains independent.
- If you are running `npm start` (production mode), the server serves the static `dist` directory — build first with `npm run build`.

## Production

Build and serve the static frontend while the same Node server exposes the API and serves files from `dist/`:

```bash
npm run build
npm start
```

- `start` runs `node server/index.mjs --serve-static` and serves the built UI from `dist/` in addition to the API.

## Windows Electron release

Create an unsigned Windows x64 installer from the VS Code terminal:

```powershell
npm.cmd run release:win
```

The installer is written to `release/Dev Electricals-Setup-<version>.exe`. Code signing is optional for this project. Windows may show a SmartScreen warning for an unsigned installer. Before sharing a release, install it and check startup, inventory persistence, billing, invoicing, and printing.

## Environment variables

- `SQLITE_PATH` — optional path for the SQLite file (defaults to `data/shop.sqlite`).
- `PORT` or `API_PORT` — change backend port (defaults to `3001`).
- `GOOGLE_SHEET_URL` — public Google Sheet URL used by the inventory sync endpoint.
- `GOOGLE_BACKUP_API_URL` — remote Google Apps Script endpoint receiving backups.

Set environment variables before starting the server. Example (PowerShell):

```powershell
$env:GOOGLE_SHEET_URL="https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit#gid=0"
$env:GOOGLE_BACKUP_API_URL="https://script.google.com/macros/s/your-script/exec"
npm run dev
```

## Inventory sync (Google Sheet)

- The sync process fetches a Google Visualization CSV/JSON feed and maps columns using flexible header aliases. Required fields: product id, name, inventory/billing/gst rates, quantity, restock level.
- The server validates rows and replaces or inserts inventory rows. Items missing from the sheet are preserved in SQLite.
- Use the `Sync inventory` button on the Home page to trigger a sync; check status from `GET /api/inventory/sync-status`.

## Backup workflow

- The dashboard's backup action packages inventory and bills into a JSON payload and posts it to `GOOGLE_BACKUP_API_URL`.
- After a successful backup the server records the timestamp locally and the UI shows reminders based on elapsed days (3 days → reminder, 7 days → urgent).

## Notifications & toasts

- The app uses `sonner` (wrapped in `src/components/ui/sonner.tsx`) for user-facing toast messages (`toast.success`, `toast.error`, etc.).
- There is also an internal Radix-based toast system (`src/components/ui/toaster.tsx`) used in other places — be mindful which API pages call.

If you want to adjust toast placement, timing, or add a close button, edit `src/components/ui/sonner.tsx` or the `Toaster` wrapper.

## Where to change UI text shown in screenshots

- The large sync card visible on the Home page is rendered from `src/pages/Home.tsx` (the `BackupAction` component).
- The notifications entry shown in the header popover is in `src/components/layout/TopBar.tsx` (`BackupNotification`).

## Troubleshooting

- I changed a frontend file but saw no visual update: ensure you are loading `http://localhost:8080` (Vite dev server). `http://localhost:3001` is only the API unless you used `--serve-static`.
- If Vite reports an HMR update but the browser doesn't change, open developer console for module errors or do a hard reload (`Ctrl+F5`).
- If the server fails to start because SQLite cannot be written, check `SQLITE_PATH` permissions and that the `data/` directory exists.

## Testing

- Unit tests use Vitest. Run `npm test` or `npm run test`.

## Contributing

- Keep code edits minimal and focused. Follow existing code patterns (Tailwind + utility classes, small functional components).
- If you change the DB schema in `server/index.mjs`, add a migration or handle existing installs (the server code already alters backup_state for one schema case).

---

If you want, I can also:
- add a short architecture diagram file,
- extract a dedicated developer troubleshooting section into `docs/`,
- or open a PR with these README changes.

File: [README.md](README.md)
