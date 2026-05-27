import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { initialInventory } from "./seed.mjs";

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sqlitePath = path.resolve(process.env.SQLITE_PATH ?? path.join(rootDirectory, "data", "shop.sqlite"));
const distDirectory = path.join(rootDirectory, "dist");
const serveStatic = process.argv.includes("--serve-static");
const port = Number(process.env.API_PORT ?? process.env.PORT ?? 3001);

mkdirSync(path.dirname(sqlitePath), { recursive: true });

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

  CREATE INDEX IF NOT EXISTS idx_bills_date ON bills(date DESC);
`);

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
const consumeStock = db.prepare(`
  UPDATE inventory
  SET quantity = MAX(0, quantity - @qty)
  WHERE id = @id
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

const recordBill = db.transaction((bill, stockItems) => {
  for (const stockItem of stockItems) {
    consumeStock.run(stockItem);
  }

  saveBill.run({
    ...bill,
    email: bill.email || null,
    address: bill.address || null,
    invoiceData: bill.invoiceData ? JSON.stringify(bill.invoiceData) : null,
  });
});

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

function parsedBills() {
  return listBills.all().map((bill) => ({
    ...bill,
    invoiceData: bill.invoiceData ? JSON.parse(bill.invoiceData) : undefined,
  }));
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
    if (request.method === "GET" && url.pathname === "/api/health") {
      sendJson(response, 200, { database: sqlitePath });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/inventory") {
      sendJson(response, 200, listInventory.all());
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/inventory") {
      addInventory.run(validatedInventoryItem(await readJson(request)));
      sendJson(response, 201, { ok: true });
      return;
    }

    if (request.method === "PUT" && url.pathname.startsWith("/api/inventory/")) {
      const previousId = decodeURIComponent(url.pathname.slice("/api/inventory/".length));
      updateInventory(validatedInventoryItem(await readJson(request)), previousId);
      sendJson(response, 200, { ok: true });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/bills") {
      sendJson(response, 200, parsedBills());
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/bills") {
      const payload = await readJson(request);
      const stockItems = Array.isArray(payload.stockItems)
        ? payload.stockItems.map((item) => ({
            id: String(item.id),
            qty: Math.max(0, Number(item.qty) || 0),
          }))
        : [];

      recordBill(validatedBill(payload.bill), stockItems);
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

server.listen(port, () => {
  console.log(`SQLite API listening on http://localhost:${port}`);
  console.log(`SQLite database: ${sqlitePath}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
