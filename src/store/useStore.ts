import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface InventoryItem {
  id: string;
  name: string;
  inventoryRate: number;
  billingRate: number;
  gstRate: number;
  quantity: number;
  restockQuantity: number;
}

export interface BillItem {
  id: string;
  name: string;
  rate: number;
  gstRate: number;
  qty: number;
}

interface AppState {
  inventory: InventoryItem[];
  bills: { id: string; date: string; customer: string; total: number }[];
  addInventoryItem: (item: Omit<InventoryItem, "id"> & { id?: string }) => void;
  recordBill: (b: { customer: string; total: number }) => void;
  consumeStock: (productId: string, qty: number) => void;
}

type PersistedAppState = Partial<Pick<AppState, "inventory" | "bills">>;
type BillRecord = AppState["bills"][number];

const seed: InventoryItem[] = [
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
];

const toNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toNonNegativeNumber = (value: unknown, fallback: number) =>
  Math.max(0, toNumber(value, fallback));

const mergeInventory = (persistedInventory: unknown): InventoryItem[] => {
  const inventoryById = new Map(seed.map((item) => [item.id, { ...item }]));

  if (!Array.isArray(persistedInventory)) {
    return Array.from(inventoryById.values());
  }

  persistedInventory.forEach((item) => {
    if (!item || typeof item !== "object") return;

    const value = item as Partial<InventoryItem>;
    const id = typeof value.id === "string" ? value.id.trim() : "";
    if (!id) return;

    const seeded = inventoryById.get(id);
    inventoryById.set(id, {
      id,
      name:
        typeof value.name === "string" && value.name.trim()
          ? value.name.trim()
          : seeded?.name ?? "Unnamed product",
      inventoryRate: toNonNegativeNumber(value.inventoryRate, seeded?.inventoryRate ?? 0),
      billingRate: toNonNegativeNumber(value.billingRate, seeded?.billingRate ?? 0),
      gstRate: toNonNegativeNumber(value.gstRate, seeded?.gstRate ?? 18),
      quantity: toNonNegativeNumber(value.quantity, seeded?.quantity ?? 0),
      restockQuantity: toNonNegativeNumber(value.restockQuantity, seeded?.restockQuantity ?? 0),
    });
  });

  return Array.from(inventoryById.values());
};

const mergeBills = (persistedBills: unknown): BillRecord[] => {
  if (!Array.isArray(persistedBills)) return [];

  return persistedBills.flatMap((bill) => {
    if (!bill || typeof bill !== "object") return [];

    const value = bill as Partial<BillRecord>;
    if (
      typeof value.id !== "string" ||
      typeof value.date !== "string" ||
      typeof value.customer !== "string"
    ) {
      return [];
    }

    return [
      {
        id: value.id,
        date: value.date,
        customer: value.customer,
        total: toNonNegativeNumber(value.total, 0),
      },
    ];
  });
};

const mergePersistedState = (
  persistedState: unknown,
  currentState: AppState
): AppState => {
  const persisted =
    persistedState && typeof persistedState === "object"
      ? (persistedState as PersistedAppState)
      : {};

  return {
    ...currentState,
    inventory: mergeInventory(persisted.inventory),
    bills: mergeBills(persisted.bills),
  };
};

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      inventory: seed,
      bills: [],
      addInventoryItem: (item) =>
        set((s) => {
          const id = item.id?.trim() || `DE-${String(s.inventory.length + 1).padStart(3, "0")}`;
          const existing = s.inventory.find((i) => i.id === id);
          if (existing) {
            return {
              inventory: s.inventory.map((i) =>
                i.id === id
                  ? {
                      ...i,
                      name: item.name || i.name,
                      inventoryRate: item.inventoryRate,
                      billingRate: item.billingRate,
                      gstRate: item.gstRate,
                      quantity: i.quantity + item.quantity,
                      restockQuantity: i.restockQuantity + item.restockQuantity,
                    }
                  : i
              ),
            };
          }
          return {
            inventory: [...s.inventory, { ...item, id }],
          };
        }),
      recordBill: (b) =>
        set((s) => ({
          bills: [
            { id: `INV-${1000 + s.bills.length + 1}`, date: new Date().toISOString(), ...b },
            ...s.bills,
          ],
        })),
      consumeStock: (productId, qty) =>
        set((s) => ({
          inventory: s.inventory.map((i) =>
            i.id === productId ? { ...i, quantity: Math.max(0, i.quantity - qty) } : i
          ),
        })),
    }),
    {
      name: "dev-electricals-store",
      version: 3,
      migrate: (persistedState) => persistedState,
      merge: mergePersistedState,
      partialize: (state) => ({
        inventory: state.inventory,
        bills: state.bills,
      }),
    }
  )
);
