<!-- Implementation details: Detailed log of dynamic networking, port rotation, IPC bridges, and error-handling enhancements for the Shop Management System. -->

# Changes Log

## 1. Dynamic Port Discovery & Rotation
* **File:** `electron/main.cjs`
* **Problem:** Hardcoded ports (3000, 3001, etc.) caused immediate startup crashes (`listen EADDRINUSE`) when lingering background processes or external local servers occupied the default port.
* **Solution:**
  * Implemented `findAvailablePort(startPort, excludePorts)` to scan sequentially starting at port 3001 until an unoccupied port is found.
  * Separated port allocation for the backend API (`assignedApiPort`) and the Vite dev server (`vitePort`) so they never collide with each other or existing system services.

## 2. Multi-Interface Socket Probing & Active Connection Testing
* **File:** `electron/main.cjs`
* **Problem:** Windows socket architecture permits socket overlapping where wildcard binds (`::` or `0.0.0.0`) can succeed alongside specific interface listeners (`127.0.0.1` or `::1`). For example:
  * Port 3002 was bound on IPv4 `127.0.0.1` by an external application, but wildcard probing falsely reported it available.
  * Port 3000 was bound on IPv6 loopback `::1` by an external Vite application (`calorie-tracker`), allowing our Vite server to bind to wildcard and overlap port 3000.
* **Solution:**
  * Implemented `probeSocketConnect(port, host)` to actively attempt TCP connections against `127.0.0.1`, `::1`, and `localhost`. If any existing process accepts the connection, the port is flagged as occupied immediately.
  * Implemented `probePortHost(port, host)` verifying that server sockets can bind across all four interface scopes: IPv4 loopback (`127.0.0.1`), IPv6 loopback (`::1`), IPv4 wildcard (`0.0.0.0`), and dual-stack wildcard (`::`).
  * `isPortAvailable(port)` requires both active connection tests to be rejected AND all binding tests to succeed before assigning a port.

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

## 5. Dynamic Vite Dev Proxy & Strict Port Allocation
* **Files:** `electron/main.cjs`, `vite.config.ts`
* **Problem:** In development mode, the Vite development proxy defaulted to port 3001, which broke whenever the backend rotated to a different port. Additionally, spawning Vite without strict port enforcement could cause it to silently claim overlapping ports.
* **Solution:**
  * `electron/main.cjs` passes `API_PORT` to the Vite child process environment and spawns Vite with `--strictPort` on the dynamically verified `vitePort`.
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

---

## 9. Cross-Platform Invoice Print Dialog & In-App Preview Architecture
* **File:** `src/pages/Invoice.tsx`
* **Investigation & Conversation Context:**
  * During manual testing of the invoice printing flow, a stark visual discrepancy was observed between operating system versions:
    * On **Windows 11**, clicking "Print Invoice" invoked a modern dialog with an integrated live preview pane.
    * On **Windows 10**, clicking the exact same button summoned an ancient, grey Windows 2000/XP-era dialog (`PrintDlgEx`) listing installed printers (Fax, Microsoft Print to PDF) without any document preview.
  * Researching the technical mechanism revealed the root cause:
    * Standard Google Chrome bundles an internal HTML/CSS print preview engine. Electron deliberately strips this preview engine out to reduce distribution size.
    * Calling `window.print()` or triggering printing via an invisible `<iframe>` in Electron bypasses any web preview and directly hands the request to the host OS.
    * Windows 11 routes this request through its modern WinUI/UWP print dialog (which generates a preview), whereas Windows 10 falls back to the legacy 25-year-old Win32 `PrintDlgEx` API. On Linux, it routes to GTK or Qt dialogs which also lack consistent live PDF previews.
  * Further analysis of the original hidden iframe implementation exposed critical failure modes:
    * `opacity: 0` inline styling inadvertently applied to `@media print`, causing Chromium's print subsystem to output a completely blank, transparent sheet.
    * `0x0` dimensions collapsed layout calculations.
    * Chromium out-of-process PDF plugin (OOPIF) isolation caused cross-origin access exceptions on `contentWindow.print()`.
  * After evaluating external options (such as `react-to-print` and `print-js`), the optimal, zero-dependency solution was identified: bringing the document preview 100% inside the application's React DOM using existing project primitives.
* **Implementation Details:**
  * Replaced the hidden iframe and direct `print()` invocation in `src/pages/Invoice.tsx` with an in-app Radix UI `<Dialog>` modal hosting `<InvoicePDFPreview>`.
  * When "Print Invoice" is clicked:
    1. Form inputs are verified.
    2. The invoice record is persisted to the SQLite backend and cached for reprinting.
    3. The in-app modal opens smoothly, rendering the compiled A4 invoice inside `@react-pdf/renderer`'s `<PDFViewer showToolbar>`.
    4. Operators visually inspect customer details, line items, and GST breakdown before committing ink to paper, with full zoom, page navigation, direct PDF download, and a dedicated print button right in the viewer toolbar.
  * Sized the modal to a balanced, compact footprint (`max-w-3xl`, `h-[80vh]`) so it floats elegantly over the Invoicing dashboard with clear visual separation rather than overwhelming the desktop window.
  * Result: 100% visual and functional consistency across Windows 10, Windows 11, Linux, and macOS, with zero reliance on host OS print dialog styling.

