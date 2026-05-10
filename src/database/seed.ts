import { db } from "./db";

export async function seedInventory() {
  const count = await db.inventory.count();

  if (count > 0) return;

  await db.inventory.bulkPut([
    { id: "DE-001", name: "LED Bulb 9W (Cool White)", inventoryRate: 45, billingRate: 75, gstRate: 18, quantity: 120, restockQuantity: 14 },
    { id: "DE-002", name: "Copper Wire 2.5mm (1m)", inventoryRate: 28, billingRate: 42, gstRate: 18, quantity: 540, restockQuantity: 62 },
    { id: "DE-003", name: "Modular Switch 6A", inventoryRate: 55, billingRate: 95, gstRate: 18, quantity: 80, restockQuantity: 9 },
    { id: "DE-004", name: "MCB 32A Single Pole", inventoryRate: 180, billingRate: 280, gstRate: 18, quantity: 24, restockQuantity: 3 },
    { id: "DE-005", name: "Ceiling Fan 1200mm", inventoryRate: 1450, billingRate: 1990, gstRate: 18, quantity: 12, restockQuantity: 1 },
    { id: "DE-006", name: "Extension Board 6 Socket", inventoryRate: 320, billingRate: 499, gstRate: 18, quantity: 36, restockQuantity: 4 },
    { id: "DE-007", name: "Tube Light 20W (Cool)", inventoryRate: 95, billingRate: 149, gstRate: 18, quantity: 68, restockQuantity: 8 },
    { id: "DE-008", name: "Bulb Holder (Porcelain)", inventoryRate: 18, billingRate: 35, gstRate: 18, quantity: 200, restockQuantity: 23 },
    { id: "DE-009", name: "PVC Conduit 3/4\" (1m)", inventoryRate: 22, billingRate: 40, gstRate: 18, quantity: 320, restockQuantity: 37 },
    { id: "DE-010", name: "Socket Outlet 3 Pin (16A)", inventoryRate: 60, billingRate: 110, gstRate: 18, quantity: 90, restockQuantity: 10 },
    { id: "DE-011", name: "LED Panel 12W (Square)", inventoryRate: 420, billingRate: 649, gstRate: 18, quantity: 30, restockQuantity: 3 },
    { id: "DE-012", name: "Fuse Cartridge 6A", inventoryRate: 12, billingRate: 25, gstRate: 18, quantity: 450, restockQuantity: 52 },
    { id: "DE-013", name: "Switch Plate 1 Gang", inventoryRate: 25, billingRate: 45, gstRate: 18, quantity: 150, restockQuantity: 17 },
    { id: "DE-014", name: "Junction Box (Plastic)", inventoryRate: 30, billingRate: 55, gstRate: 18, quantity: 140, restockQuantity: 16 },
    { id: "DE-015", name: "Connector (Wire Nut) Pack", inventoryRate: 40, billingRate: 79, gstRate: 18, quantity: 220, restockQuantity: 25 },
    { id: "DE-016", name: "LED Driver 12V 2A", inventoryRate: 260, billingRate: 399, gstRate: 18, quantity: 48, restockQuantity: 6 },
    { id: "DE-017", name: "Bulb 5W (Warm)", inventoryRate: 35, billingRate: 59, gstRate: 18, quantity: 160, restockQuantity: 18 },
    { id: "DE-018", name: "Rigid Conduit Clip (Pack)", inventoryRate: 20, billingRate: 39, gstRate: 18, quantity: 300, restockQuantity: 35 },
    { id: "DE-019", name: "Ceiling Rose (Plastic)", inventoryRate: 28, billingRate: 49, gstRate: 18, quantity: 180, restockQuantity: 21 },
    { id: "DE-020", name: "MCB 16A Single Pole", inventoryRate: 95, billingRate: 150, gstRate: 18, quantity: 72, restockQuantity: 8 },
  ]);
}