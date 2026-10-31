// Implementation Details: Embedded HTTP and SQLite API server for Dev Electricals.
// Exposes endpoints for inventory management, bills, pro-forma invoices, Google Sheet sync, and backups.
// Uses better-sqlite3 with WAL journal mode. Exports startServer to allow dynamic port binding by Electron.

import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { initialInventory } from "./seed.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDirectory = path.resolve(__dirname, "..");
const sqlitePath = path.resolve(process.env.SQLITE_PATH ?? path.join(rootDirectory, "data", "shop.sqlite"));
const distDirectory = path.join(rootDirectory, "dist");
const serveStatic = process.argv.includes("--serve-static");
const port = Number(process.env.API_PORT ?? process.env.PORT ?? 3001);
const googleSheetUrl = process.env.GOOGLE_SHEET_URL?.trim() ?? "";
const defaultGoogleBackupApiUrl =
  "https://script.google.com/macros/s/AKfycbziJivIHmDIvM8f9fl7K7kKZem_lY0OLT6sUTNb3ok8vCd6UYJaqCP54qn_sanil8w5Xg/exec";
const googleBackupApiUrl =
  process.env.GOOGLE_BACKUP_API_URL?.trim() || defaultGoogleBackupApiUrl;
const backupReminderDayMs = 24 * 60 * 60 * 1000;

mkdirSync(path.dirname(sqlitePath), { recursive: true });

console.log("SQLite Database:", sqlitePath);
console.log("SQLite Database:", process.env.SQLITE_PATH || sqlitePath);

const db = new Database(sqlitePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    inventory_rate REAL NOT NULL,
    billing_rate REAL NOT NULL,
    gst_rate REAL NOT NULL,
    quantity INTEGER NOT NULL,
    restock_quantity INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bills (
    id TEXT PRIMARY KEY,
    customer TEXT NOT NULL,
    email TEXT,
    address TEXT,
    total REAL NOT NULL,
    date TEXT NOT NULL,
    invoice_data TEXT
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    customer TEXT NOT NULL,
    email TEXT,
    address TEXT,
    total REAL NOT NULL,
    date TEXT NOT NULL,
    invoice_data TEXT
  );

  CREATE TABLE IF NOT EXISTS inventory_sync_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    last_synced_at TEXT,
    synced_items INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS inventory_metric_snapshots (
    snapshot_date TEXT PRIMARY KEY,
    total_skus INTEGER NOT NULL,
    total_units INTEGER NOT NULL,
    low_stock INTEGER NOT NULL,
    inventory_value REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS backup_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    reminder_started_at TEXT,
    last_backed_up_at TEXT,
    inventory_items INTEGER NOT NULL DEFAULT 0,
    bills INTEGER NOT NULL DEFAULT 0,
    remote_message TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_bills_date ON bills(date DESC);
`);

const backupStateColumns = db.prepare("PRAGMA table_info(backup_state)").all();

if (!backupStateColumns.some((column) => column.name === "reminder_started_at")) {
  db.exec("ALTER TABLE backup_state ADD COLUMN reminder_started_at TEXT");
}

const insertInventory = db.prepare(`
  INSERT INTO inventory (
    id, name, inventory_rate, billing_rate, gst_rate, quantity, restock_quantity
  ) VALUES (
    @id, @name, @inventoryRate, @billingRate, @gstRate, @quantity, @restockQuantity
  )
`);

if (db.prepare("SELECT COUNT(*) AS count FROM inventory").get().count === 0) {
  db.transaction((items) => {
    for (const item of items) {
      insertInventory.run(item);
    }
  })(initialInventory);
}

const inventoryColumns = `
  id,
  name,
  inventory_rate AS inventoryRate,
  billing_rate AS billingRate,
  gst_rate AS gstRate,
  quantity,
  restock_quantity AS restockQuantity
`;
const billColumns = `
  id,
  customer,
  email,
  address,
  total,
  date,
  invoice_data AS invoiceData
`;

const listInventory = db.prepare(`SELECT ${inventoryColumns} FROM inventory ORDER BY id`);
const readInventoryMetrics = db.prepare(`
  SELECT
    COUNT(*) AS totalSkus,
    COALESCE(SUM(quantity), 0) AS totalUnits,
    COALESCE(SUM(CASE WHEN quantity <= restock_quantity THEN 1 ELSE 0 END), 0) AS lowStock,
    COALESCE(SUM(inventory_rate * quantity), 0) AS inventoryValue
  FROM inventory
`);
const saveInventoryMetricsSnapshot = db.prepare(`
  INSERT INTO inventory_metric_snapshots (
    snapshot_date, total_skus, total_units, low_stock, inventory_value
  ) VALUES (
    @snapshotDate, @totalSkus, @totalUnits, @lowStock, @inventoryValue
  )
  ON CONFLICT(snapshot_date) DO UPDATE SET
    total_skus = excluded.total_skus,
    total_units = excluded.total_units,
    low_stock = excluded.low_stock,
    inventory_value = excluded.inventory_value
`);
const getPreviousMonthInventorySnapshot = db.prepare(`
  SELECT
    snapshot_date AS snapshotDate,
    total_skus AS totalSkus,
    total_units AS totalUnits,
    low_stock AS lowStock,
    inventory_value AS inventoryValue
  FROM inventory_metric_snapshots
  WHERE snapshot_date >= @previousMonthStart AND snapshot_date < @currentMonthStart
  ORDER BY snapshot_date DESC
  LIMIT 1
`);
const listRecentInventoryMetricSnapshots = db.prepare(`
  SELECT
    snapshot_date AS snapshotDate,
    total_skus AS totalSkus,
    total_units AS totalUnits,
    low_stock AS lowStock,
    inventory_value AS inventoryValue
  FROM inventory_metric_snapshots
  ORDER BY snapshot_date DESC
  LIMIT 7
`);
const addInventory = db.prepare(`
  INSERT INTO inventory (
    id, name, inventory_rate, billing_rate, gst_rate, quantity, restock_quantity
  ) VALUES (
    @id, @name, @inventoryRate, @billingRate, @gstRate, @quantity, @restockQuantity
  )
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    inventory_rate = excluded.inventory_rate,
    billing_rate = excluded.billing_rate,
    gst_rate = excluded.gst_rate,
    quantity = inventory.quantity + excluded.quantity,
    restock_quantity = inventory.restock_quantity + excluded.restock_quantity
`);
const findInventory = db.prepare("SELECT id FROM inventory WHERE id = ?");
const getInventoryStock = db.prepare("SELECT quantity FROM inventory WHERE id = ?");
const deleteInventory = db.prepare("DELETE FROM inventory WHERE id = ?");
const replaceInventory = db.prepare(`
  INSERT INTO inventory (
    id, name, inventory_rate, billing_rate, gst_rate, quantity, restock_quantity
  ) VALUES (
    @id, @name, @inventoryRate, @billingRate, @gstRate, @quantity, @restockQuantity
  )
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    inventory_rate = excluded.inventory_rate,
    billing_rate = excluded.billing_rate,
    gst_rate = excluded.gst_rate,
    quantity = excluded.quantity,
    restock_quantity = excluded.restock_quantity
`);
const listBills = db.prepare(`SELECT ${billColumns} FROM bills ORDER BY date DESC`);
const saveBill = db.prepare(`
  INSERT INTO bills (id, customer, email, address, total, date, invoice_data)
  VALUES (@id, @customer, @email, @address, @total, @date, @invoiceData)
  ON CONFLICT(id) DO UPDATE SET
    customer = excluded.customer,
    email = excluded.email,
    address = excluded.address,
    total = excluded.total,
    date = excluded.date,
    invoice_data = excluded.invoice_data
`);
const listInvoices = db.prepare(`SELECT ${billColumns} FROM invoices ORDER BY date DESC`);
const saveInvoice = db.prepare(`
  INSERT INTO invoices (id, customer, email, address, total, date, invoice_data)
  VALUES (@id, @customer, @email, @address, @total, @date, @invoiceData)
  ON CONFLICT(id) DO UPDATE SET
    customer = excluded.customer,
    email = excluded.email,
    address = excluded.address,
    total = excluded.total,
    date = excluded.date,
    invoice_data = excluded.invoice_data
`);
const consumeStock = db.prepare(`
  UPDATE inventory
  SET quantity = MAX(0, quantity - @qty)
  WHERE id = @id
`);
const getInventorySyncState = db.prepare(`
  SELECT last_synced_at AS lastSyncedAt, synced_items AS syncedItems
  FROM inventory_sync_state
  WHERE id = 1
`);
const saveInventorySyncState = db.prepare(`
  INSERT INTO inventory_sync_state (id, last_synced_at, synced_items)
  VALUES (1, @lastSyncedAt, @syncedItems)
  ON CONFLICT(id) DO UPDATE SET
    last_synced_at = excluded.last_synced_at,
    synced_items = excluded.synced_items
`);
const getBackupState = db.prepare(`
  SELECT
    reminder_started_at AS reminderStartedAt,
    last_backed_up_at AS lastBackedUpAt,
    inventory_items AS inventoryItems,
    bills,
    remote_message AS remoteMessage
  FROM backup_state
  WHERE id = 1
`);
const ensureBackupState = db.prepare(`
  INSERT INTO backup_state (id, reminder_started_at)
  VALUES (1, @reminderStartedAt)
  ON CONFLICT(id) DO NOTHING
`);
const saveBackupState = db.prepare(`
  INSERT INTO backup_state (
    id, reminder_started_at, last_backed_up_at, inventory_items, bills, remote_message
  ) VALUES (
    1, @lastBackedUpAt, @lastBackedUpAt, @inventoryItems, @bills, @remoteMessage
  )
  ON CONFLICT(id) DO UPDATE SET
    reminder_started_at = excluded.reminder_started_at,
    last_backed_up_at = excluded.last_backed_up_at,
    inventory_items = excluded.inventory_items,
    bills = excluded.bills,
    remote_message = excluded.remote_message
`);

const updateInventory = db.transaction((item, previousId) => {
  if (item.id !== previousId && findInventory.get(item.id)) {
    const error = new Error("DUPLICATE_PRODUCT_ID");
    error.status = 409;
    throw error;
  }

  if (item.id !== previousId) {
    deleteInventory.run(previousId);
  }

  replaceInventory.run(item);
});

const recordBill = db.transaction((bill, fallbackStockItems = []) => {
  // Use the immutable line-item snapshot as the source of truth so stock
  // validation/consumption cannot drift from the bill that is saved.
  const stockItems = Array.isArray(bill.invoiceData?.items)
    ? bill.invoiceData.items.map((item) => {
        const id = typeof item.id === "string" ? item.id.trim() : "";
        const qty = Number(item.qty);

        if (!id || !Number.isInteger(qty) || qty <= 0) {
          const error = new Error("INVALID_BILL_ITEMS");
          error.status = 400;
          throw error;
        }

        return { id, qty };
      })
    : fallbackStockItems;

  if (stockItems.length === 0) {
    const error = new Error("BILL_ITEMS_REQUIRED");
    error.status = 400;
    throw error;
  }

  const requestedById = new Map();
  for (const stockItem of stockItems) {
    requestedById.set(
      stockItem.id,
      (requestedById.get(stockItem.id) ?? 0) + stockItem.qty
    );
  }

  for (const [id, requestedQty] of requestedById) {
    const inventoryItem = getInventoryStock.get(id);
    if (!inventoryItem) {
      const error = new Error(`INVENTORY_ITEM_NOT_FOUND:${id}`);
      error.status = 409;
      throw error;
    }

    if (inventoryItem.quantity < requestedQty) {
      const error = new Error(
        `INSUFFICIENT_STOCK:${id}:${inventoryItem.quantity}:${requestedQty}`
      );
      error.status = 409;
      throw error;
    }
  }

  for (const [id, qty] of requestedById) {
    consumeStock.run({ id, qty });
  }

  saveBill.run({
    ...bill,
    email: bill.email || null,
    address: bill.address || null,
    invoiceData: bill.invoiceData ? JSON.stringify(bill.invoiceData) : null,
  });
});

const recordInvoice = db.transaction((bill) => {
  saveInvoice.run({
    ...bill,
    email: bill.email || null,
    address: bill.address || null,
    invoiceData: bill.invoiceData ? JSON.stringify(bill.invoiceData) : null,
  });
});

const syncInventoryRows = db.transaction((items, lastSyncedAt) => {
  for (const item of items) {
    replaceInventory.run(item);
  }

  saveInventorySyncState.run({
    lastSyncedAt,
    syncedItems: items.length,
  });
});

function businessDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function saveCurrentInventoryMetricsSnapshot() {
  saveInventoryMetricsSnapshot.run({
    snapshotDate: businessDate(),
    ...readInventoryMetrics.get(),
  });
}

function getInventoryMetricsHistory() {
  const today = businessDate();
  const [year, month] = today.split("-").map(Number);
  const currentMonthStart = `${year}-${String(month).padStart(2, "0")}-01`;
  const previousMonthStart = new Date(Date.UTC(year, month - 2, 1))
    .toISOString()
    .slice(0, 10);

  return {
    current: readInventoryMetrics.get(),
    previousMonth: getPreviousMonthInventorySnapshot.get({
      previousMonthStart,
      currentMonthStart,
    }) ?? null,
    recentHistory: listRecentInventoryMetricSnapshots.all().reverse(),
  };
}

saveCurrentInventoryMetricsSnapshot();

function sendJson(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function validatedInventoryItem(value) {
  if (
    !value ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    !value.id.trim() ||
    !value.name.trim()
  ) {
    throw new Error("INVALID_INVENTORY_ITEM");
  }

  const item = {
    id: value.id.trim(),
    name: value.name.trim(),
    inventoryRate: Number(value.inventoryRate),
    billingRate: Number(value.billingRate),
    gstRate: Number(value.gstRate),
    quantity: Number(value.quantity),
    restockQuantity: Number(value.restockQuantity),
  };

  if (
    !Number.isFinite(item.inventoryRate) ||
    !Number.isFinite(item.billingRate) ||
    !Number.isFinite(item.gstRate) ||
    !Number.isInteger(item.quantity) ||
    !Number.isInteger(item.restockQuantity) ||
    item.quantity < 0 ||
    item.restockQuantity < 0
  ) {
    throw new Error("INVALID_INVENTORY_ITEM");
  }

  return item;
}

function validatedBill(value) {
  if (
    !value ||
    typeof value.id !== "string" ||
    typeof value.customer !== "string" ||
    typeof value.date !== "string" ||
    !Number.isFinite(Number(value.total))
  ) {
    throw new Error("INVALID_BILL");
  }

  return {
    ...value,
    id: value.id.trim(),
    customer: value.customer.trim(),
    total: Number(value.total),
  };
}

function inventorySyncStatus() {
  const state = getInventorySyncState.get();

  return {
    configured: Boolean(googleSheetUrl),
    lastSyncedAt: state?.lastSyncedAt ?? null,
    syncedItems: state?.syncedItems ?? 0,
  };
}

function backupAgeDays(referenceAt) {
  if (!referenceAt) {
    return null;
  }

  const backedUpAt = Date.parse(referenceAt);

  if (!Number.isFinite(backedUpAt)) {
    return null;
  }

  return Math.max(0, Math.floor((Date.now() - backedUpAt) / backupReminderDayMs));
}

function backupReminderLevel(lastBackedUpAt, reminderStartedAt) {
  const daysSinceReminderStart = backupAgeDays(lastBackedUpAt ?? reminderStartedAt);

  if (daysSinceReminderStart === null) {
    return "none";
  }

  if (daysSinceReminderStart >= 7) {
    return "urgent";
  }

  if (daysSinceReminderStart >= 3) {
    return "due";
  }

  return "none";
}

function backupStatus() {
  let state = getBackupState.get();

  if (!state) {
    ensureBackupState.run({ reminderStartedAt: new Date().toISOString() });
    state = getBackupState.get();
  }

  const lastBackedUpAt = state?.lastBackedUpAt ?? null;
  const reminderStartedAt = state?.reminderStartedAt ?? null;

  return {
    configured: Boolean(googleBackupApiUrl),
    lastBackedUpAt,
    inventoryItems: state?.inventoryItems ?? 0,
    bills: state?.bills ?? 0,
    daysSinceBackup: backupAgeDays(lastBackedUpAt),
    reminderLevel: backupReminderLevel(lastBackedUpAt, reminderStartedAt),
    remoteMessage: state?.remoteMessage ?? null,
  };
}

function googleVisualizationUrl(sheetUrl) {
  let parsedUrl;

  try {
    parsedUrl = new URL(sheetUrl);
  } catch {
    throw new Error("INVALID_GOOGLE_SHEET_URL");
  }

  const sheetId = parsedUrl.pathname.match(/\/spreadsheets\/d\/([^/]+)/)?.[1];

  if (parsedUrl.hostname !== "docs.google.com" || !sheetId) {
    throw new Error("INVALID_GOOGLE_SHEET_URL");
  }

  const fragmentParams = new URLSearchParams(parsedUrl.hash.replace(/^#/, ""));
  const gid = parsedUrl.searchParams.get("gid") ?? fragmentParams.get("gid") ?? "0";
  const dataUrl = new URL(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq`);

  dataUrl.searchParams.set("tqx", "out:json");
  dataUrl.searchParams.set("headers", "1");
  dataUrl.searchParams.set("gid", gid);

  return dataUrl;
}

function normalizedColumnName(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findColumnIndex(headers, aliases) {
  return headers.findIndex((header) => aliases.includes(header));
}

function parseGoogleSheetInventory(body) {
  const match = body.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?\s*$/);

  if (!match) {
    throw new Error("INVALID_GOOGLE_SHEET_RESPONSE");
  }

  const result = JSON.parse(match[1]);

  if (result.status !== "ok" || !result.table) {
    throw new Error("GOOGLE_SHEET_UNAVAILABLE");
  }

  const headers = result.table.cols.map((column) =>
    normalizedColumnName(column.label || column.id)
  );
  const columnIndexes = {
    id: findColumnIndex(headers, ["id", "productid", "productindex", "sku"]),
    name: findColumnIndex(headers, ["name", "product", "productname", "item", "itemname"]),
    inventoryRate: findColumnIndex(headers, ["inventoryrate", "costprice", "purchaserate"]),
    billingRate: findColumnIndex(headers, ["billingrate", "sellingprice", "salerate"]),
    gstRate: findColumnIndex(headers, ["gstrate", "gst", "gstpercent", "gstpercentage"]),
    quantity: findColumnIndex(headers, ["quantity", "qty", "stock", "stockquantity"]),
    restockQuantity: findColumnIndex(headers, ["restockquantity", "restockqty", "restocklevel", "threshold"]),
  };

  if (Object.values(columnIndexes).some((index) => index === -1)) {
    throw new Error("GOOGLE_SHEET_COLUMNS_MISSING");
  }

  const items = result.table.rows
    .map((row) => {
      const valueAt = (index) => row.c[index]?.v ?? "";
      const rawId = valueAt(columnIndexes.id);

      if (!String(rawId).trim()) {
        return null;
      }

      return validatedInventoryItem({
        id: rawId,
        name: valueAt(columnIndexes.name),
        inventoryRate: valueAt(columnIndexes.inventoryRate),
        billingRate: valueAt(columnIndexes.billingRate),
        gstRate: valueAt(columnIndexes.gstRate),
        quantity: valueAt(columnIndexes.quantity),
        restockQuantity: valueAt(columnIndexes.restockQuantity),
      });
    })
    .filter(Boolean);

  if (items.length === 0) {
    throw new Error("GOOGLE_SHEET_HAS_NO_INVENTORY");
  }

  return items;
}

async function loadGoogleSheetInventory() {
  if (!googleSheetUrl) {
    const error = new Error("GOOGLE_SHEET_URL_NOT_CONFIGURED");
    error.status = 400;
    throw error;
  }

  let response;

  try {
    response = await fetch(googleVisualizationUrl(googleSheetUrl));
  } catch {
    const error = new Error("GOOGLE_SHEET_REQUEST_FAILED");
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error("GOOGLE_SHEET_REQUEST_FAILED");
    error.status = 502;
    throw error;
  }

  return parseGoogleSheetInventory(await response.text());
}

function parsedBills() {
  return listBills.all().map((bill) => ({
    ...bill,
    invoiceData: bill.invoiceData ? JSON.parse(bill.invoiceData) : undefined,
  }));
}

function parsedInvoices() {
  return listInvoices.all().map((bill) => ({
    ...bill,
    invoiceData: bill.invoiceData ? JSON.parse(bill.invoiceData) : undefined,
  }));
}

function googleBackupPayload(createdAt) {
  const inventory = listInventory.all();
  const bills = parsedBills();

  return {
    action: "backup",
    source: "dev-electricals",
    createdAt,
    counts: {
      inventoryItems: inventory.length,
      bills: bills.length,
    },
    data: {
      inventory,
      bills,
      invoices: parsedInvoices(),
    },
  };
}

async function sendGoogleBackup() {
  if (!googleBackupApiUrl) {
    const error = new Error("GOOGLE_BACKUP_API_URL_NOT_CONFIGURED");
    error.status = 400;
    throw error;
  }

  const backedUpAt = new Date().toISOString();
  const payload = googleBackupPayload(backedUpAt);
  let response;

  try {
    response = await fetch(googleBackupApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    const error = new Error("GOOGLE_BACKUP_REQUEST_FAILED");
    error.status = 502;
    throw error;
  }

  const responseBody = await response.text();

  if (!response.ok) {
    const error = new Error("GOOGLE_BACKUP_REQUEST_FAILED");
    error.status = 502;
    throw error;
  }

  let remoteMessage = "";

  if (responseBody.trim()) {
    try {
      const result = JSON.parse(responseBody);

      if (result.ok === false || result.success === false || result.status === "error") {
        const error = new Error(result.error || result.message || "GOOGLE_BACKUP_API_REJECTED");
        error.status = 502;
        throw error;
      }

      remoteMessage = String(result.message ?? result.status ?? "Backup completed");
    } catch (error) {
      if (error.status) {
        throw error;
      }

      remoteMessage = responseBody.trim().slice(0, 160);
    }
  }

  saveBackupState.run({
    lastBackedUpAt: backedUpAt,
    inventoryItems: payload.counts.inventoryItems,
    bills: payload.counts.bills,
    remoteMessage: remoteMessage || null,
  });

  return backupStatus();
}

function serveAsset(requestPath, response) {
  const routePath = decodeURIComponent(requestPath);
  const assetPath = routePath === "/" ? "index.html" : routePath.slice(1);
  const resolvedPath = path.resolve(distDirectory, assetPath);
  const candidate =
    resolvedPath.startsWith(`${distDirectory}${path.sep}`) &&
    existsSync(resolvedPath) &&
    statSync(resolvedPath).isFile()
      ? resolvedPath
      : path.join(distDirectory, "index.html");

  if (!existsSync(candidate)) {
    sendJson(response, 404, { error: "Build the frontend before starting production mode." });
    return;
  }

  const extension = path.extname(candidate);
  const contentTypes = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".ico": "image/x-icon",
    ".js": "text/javascript; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ttf": "font/ttf",
  };

  response.writeHead(200, { "Content-Type": contentTypes[extension] ?? "application/octet-stream" });
  response.end(readFileSync(candidate));
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);

  try {
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/health") {
      sendJson(response, 200, { database: sqlitePath });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/inventory") {
      sendJson(response, 200, listInventory.all());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/inventory/metrics") {
      saveCurrentInventoryMetricsSnapshot();
      sendJson(response, 200, getInventoryMetricsHistory());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/inventory/sync-status") {
      sendJson(response, 200, inventorySyncStatus());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/backup/status") {
      sendJson(response, 200, backupStatus());
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/inventory/sync") {
      const items = await loadGoogleSheetInventory();
      const lastSyncedAt = new Date().toISOString();

      syncInventoryRows(items, lastSyncedAt);
      saveCurrentInventoryMetricsSnapshot();
      sendJson(response, 200, inventorySyncStatus());
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/backup") {
      sendJson(response, 200, await sendGoogleBackup());
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/inventory") {
      addInventory.run(validatedInventoryItem(await readJson(request)));
      saveCurrentInventoryMetricsSnapshot();
      sendJson(response, 201, { ok: true });
      return;
    }

    if (request.method === "PUT" && url.pathname.startsWith("/api/inventory/")) {
      const previousId = decodeURIComponent(url.pathname.slice("/api/inventory/".length));
      updateInventory(validatedInventoryItem(await readJson(request)), previousId);
      saveCurrentInventoryMetricsSnapshot();
      sendJson(response, 200, { ok: true });
      return;
    }

    if (request.method === "DELETE" && url.pathname.startsWith("/api/inventory/")) {
      const id = decodeURIComponent(url.pathname.slice("/api/inventory/".length));
      deleteInventory.run(id);
      saveCurrentInventoryMetricsSnapshot();
      sendJson(response, 200, { ok: true });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/bills") {
      sendJson(response, 200, parsedBills());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/invoices") {
      sendJson(response, 200, parsedInvoices());
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/bills") {
      const payload = await readJson(request);
      const fallbackStockItems = Array.isArray(payload.stockItems)
        ? payload.stockItems.map((item) => ({
            id: typeof item.id === "string" ? item.id.trim() : "",
            qty: Number(item.qty),
          }))
        : [];

      recordBill(validatedBill(payload.bill), fallbackStockItems);
      saveCurrentInventoryMetricsSnapshot();
      sendJson(response, 201, { ok: true });
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/invoices") {
      const payload = await readJson(request);
      recordInvoice(validatedBill(payload.bill));
      sendJson(response, 201, { ok: true });
      return;
    }

    if (serveStatic && request.method === "GET" && !url.pathname.startsWith("/api/")) {
      serveAsset(url.pathname, response);
      return;
    }

    sendJson(response, 404, { error: "Not found" });
  } catch (error) {
    const status = error.status ?? 400;
    sendJson(response, status, { error: error.message });
  }
});

export { db };

export function startServer(options = {}) {
  let listenPort = Number(options.port ?? port);
  const host = options.host ?? "127.0.0.1";

  return new Promise((resolve, reject) => {
    function tryListen() {
      const onError = (err) => {
        server.removeListener("listening", onListening);
        if (err.code === "EADDRINUSE") {
          console.warn(`[API] Port ${listenPort} is busy, rotating to ${listenPort + 1}...`);
          listenPort += 1;
          tryListen();
        } else {
          server.removeListener("error", onError);
          reject(err);
        }
      };

      const onListening = () => {
        server.removeListener("error", onError);
        console.log(`[API] SQLite API listening on http://${host}:${listenPort}`);
        console.log(`[API] SQLite database: ${sqlitePath}`);
        resolve({ port: listenPort, server, db });
      };

      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(listenPort, host);
    }

    tryListen();
  });
}

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

// Standalone mode: node server/index.mjs
if (process.argv[1] === __filename) {
  startServer({ port }).catch((err) => {
    console.error("[API] Fatal startup error:", err);
    process.exit(1);
  });
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
