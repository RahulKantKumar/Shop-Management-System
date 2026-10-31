<!-- Implementation details: Detailed log of dynamic networking, port rotation, IPC bridges, and error-handling enhancements for the Shop Management System. -->

# Changes Log

## 1. Dynamic Port Discovery & Rotation
* **File:** `electron/main.cjs`
* **Problem:** Hardcoded ports (3000, 3001, etc.) caused immediate startup crashes (`listen EADDRINUSE`) when lingering background processes or external local servers occupied the default port.
* **Solution:**
  * Implemented `findAvailablePort(startPort, excludePorts)` to scan sequentially starting at port 3001 until an unoccupied port is found.
  * Separated port allocation for the backend API (`assignedApiPort`) and the Vite dev server (`vitePort`) so they never collide with each other or existing system services.

## 2. Windows Dual-Interface Socket Probing
* **File:** `electron/main.cjs`
* **Problem:** On Windows, probing only dual-stack wildcard addresses (`::`) allowed port checks to falsely succeed even when another service was actively bound to IPv4 `127.0.0.1` (e.g. an external local web app on port 3002). This caused API requests to hit the wrong server and receive unexpected HTML responses.
* **Solution:**
  * Built `probePortHost(port, host)` to probe both explicit IPv4 loopback (`127.0.0.1`) and dual-stack wildcard (`::`) sockets.
  * `isPortAvailable(port)` now requires both socket tests to pass before declaring a port available.

## 3. Synchronous IPC Preload Bridge
* **Files:** `electron/main.cjs`, `electron/preload.cjs`, `src/types/electron.d.ts`
* **Problem:** The renderer process needs to know the dynamically assigned backend port before any UI component or network request executes, without making an initial HTTP network request.
* **Solution:**
  * Exposed `api:get-config-sync` and `api:get-config` IPC channels in `electron/main.cjs`.
  * `electron/preload.cjs` retrieves the active configuration synchronously via `ipcRenderer.sendSync("api:get-config-sync")` before renderer scripts run.
  * Injected `apiUrl` and `apiPort` into `window.electronAPI`.
  * Updated TypeScript declarations in `src/types/electron.d.ts` to type `apiUrl` and `apiPort` on `Window.electronAPI`.

## 4. Centralized Dynamic Fetch Client & Content-Type Guard
* **File:** `src/services/api.ts`
* **Problem:** API calls previously relied on static fallback URLs and assumed responses were always valid JSON, causing unhandled syntax errors when non-JSON payloads were returned.
* **Solution:**
  * Updated `baseUrl` resolution to directly consume `window.electronAPI?.apiUrl`.
  * Added response content-type verification (`contentType.includes("application/json")`) to fail fast with descriptive diagnostic errors if an endpoint returns HTML or unexpected formats.

## 5. Dynamic Vite Dev Proxy Configuration
* **Files:** `electron/main.cjs`, `vite.config.ts`
* **Problem:** In development mode, the Vite development proxy defaulted to port 3001, which broke whenever the backend rotated to a different port.
* **Solution:**
  * `electron/main.cjs` passes `API_PORT` to the Vite child process environment.
  * `vite.config.ts` configures the `/api` proxy target dynamically using `process.env.API_PORT || 3001`.

## 6. Standalone Backend Server Configuration
* **File:** `server/index.mjs`
* **Problem:** The standalone Express server had static port listening logic and lacked programmatic control for testing or embedded launching.
* **Solution:**
  * Exported `startServer(options)` accepting custom `port` and `host` configurations.
  * Bound server explicitly to `127.0.0.1`.
  * Added automatic port-increment retry handling on `EADDRINUSE`.
  * Returned server and database handles for clean shutdown.

## 7. Frontend Data Safety & Fault Tolerance
* **Files:** `src/services/billing.ts`, `src/services/inventory.ts`, `src/pages/Home.tsx`
* **Problem:** When an API request failed or returned an empty object/error structure, array operations like `bills.filter()` threw `TypeError: bills.filter is not a function`, crashing dashboard views.
* **Solution:**
  * Added `Array.isArray(...) ? result : []` guards across `getBills`, `getInvoices`, and `getInventory`.
  * Added defensive array verification in `Home.tsx` before computing totals, pending balances, and filtering recent transactions.

## 8. Single-Instance Application Lock
* **File:** `electron/main.cjs`
* **Problem:** Launching multiple Electron instances created duplicate database connections and port conflicts.
* **Solution:**
  * Added `app.requestSingleInstanceLock()` to focus the existing application window and exit duplicate instances immediately.
