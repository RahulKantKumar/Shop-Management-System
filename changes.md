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

# Engineering Blog: The Cross-Platform Printing Mystery & In-App Preview Architecture

### The Symptom: A Windows 10 vs Windows 11 Anomaly
During testing of the invoice printing flow, a bizarre discrepancy surfaced between operating system versions:
* On **Windows 11**, clicking "Print Invoice" appeared to work reasonably well, displaying a modern layout with an integrated document preview.
* On **Windows 10**, clicking the exact same button triggered an ancient, grey Windows 2000/XP-era dialog (`PrintDlgEx`) containing a bare list of printers (Fax, Microsoft Print to PDF) and zero visual preview.

The underlying question: Why would identical React and Electron code produce a modern experience on one machine and an unstyled legacy dialogue on another?

---

### Root Cause Analysis: How Electron Talks to the Operating System

To understand the bug, one must understand how Chromium and Electron handle printing:

#### 1. Electron Does Not Bundle Chromium's Print Preview
In standard Google Chrome, pressing `Ctrl+P` or calling `window.print()` summons Chrome's custom HTML/CSS Print Preview UI (the familiar blue/white screen with pages on the left and settings on the right). However, **Electron intentionally strips out this Chromium preview UI to keep binary size manageable**.

When an Electron renderer process calls `window.print()` or `iframe.contentWindow.print()`, Electron completely bypasses any web-based preview and immediately delegates the print request directly to the host operating system's native printing API.

#### 2. The Operating System Divide
Because Electron delegates printing to the OS:
* **Windows 11:** Microsoft revamped its printing pipeline with a modern **WinUI / UWP System Print Dialog** that includes a built-in document preview pane.
* **Windows 10 (and 7/8):** Windows 10 still defaults to the legacy 25-year-old **Win32 `PrintDlgEx`** API — a bare printer selector with no preview capability whatsoever.
* **Linux (Ubuntu, Debian, Arch):** Routes through GTK (`GtkPrintUnixDialog`) or Qt, which vary unpredictably between desktop environments (GNOME vs. KDE) and often fail to render live PDF previews.

---

### The Hidden Pitfalls of the Offscreen Iframe Approach

The original implementation attempted to print silently via a hidden `<iframe>` pointing to a PDF blob URL:

```typescript
const printFrame = document.createElement("iframe");
printFrame.style.width = "0";
printFrame.style.height = "0";
printFrame.style.opacity = "0";
printFrame.src = url;
printFrame.onload = () => printFrame.contentWindow?.print();
document.body.appendChild(printFrame);
```

This approach carried several critical engineering vulnerabilities:
1. **The `opacity: 0` Blank Page Trap:** Inline styles apply to `@media print`. Applying `opacity: 0` instructs Chromium's print rasterizer to render the document with 0% opacity, spitting out a blank white sheet.
2. **Zero-Dimension Layout Collapsing:** A `0x0` iframe has no layout viewport. Chromium often fails to calculate vector coordinates, causing corrupted or empty prints.
3. **Out-of-Process PDF Isolation (OOPIF):** In modern Chromium, `application/pdf` resources run inside an isolated extension sandbox (`chrome-extension://...`). Calling `contentWindow.print()` across origins throws silent SecurityErrors or prints the parent window (the entire dashboard) instead of the invoice.
4. **Premature Commit:** The invoice was saved to SQLite before the user even confirmed printing, locking the state into "Reprint" even if the user cancelled the dialog.

---

### The Resolution: 100% In-App Preview Modal

Rather than relying on the host OS to provide a decent print dialog, the application brings the entire preview and print pipeline **inside the application's React DOM**.

#### Architectural Flow:
1. **Validation & Persistence:**
   Clicking "Print Invoice" validates form fields and persists the record to SQLite.
2. **State Transition:**
   Sets `previewInvoice(invoiceData)`, which immediately opens a Radix UI `<Dialog>` modal.
3. **Embedded Rendering via `<InvoicePDFPreview>`:**
   Inside the modal, `@react-pdf/renderer`'s `<PDFViewer showToolbar>` renders the compiled A4 invoice directly within the app's dark/light design system.
4. **Cashier Controls:**
   The cashier gets a live, interactive preview with zoom controls, page navigation, direct PDF download, and a dedicated print action.

#### Why This Approach Wins:
* **True OS Independence:** Whether running on Windows 10, Windows 11, Linux, or macOS, the user experience is 100% identical.
* **Zero Legacy Popups:** The cashier never sees the bare Win32 printer dialog just to check an invoice.
* **Pre-Print Verification:** Eliminates billing errors by letting the operator visually verify customer details, HSN codes, and GST splits before committing ink to paper.
* **Zero Dependency Overhead:** Leverages existing project primitives (`InvoicePDFPreview.tsx`, `@react-pdf/renderer`, and `@/components/ui/dialog`) without adding a single kilobyte to the bundle.

