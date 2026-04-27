import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface InventoryItem {
  id: string;
  name: string;
  inventoryRate: number;
  billingRate: number;
  quantity: number;
}

export interface BillItem {
  id: string;
  name: string;
  rate: number;
  qty: number;
}

interface AppState {
  inventory: InventoryItem[];
  bills: { id: string; date: string; customer: string; total: number }[];
  addInventoryItem: (item: Omit<InventoryItem, "id"> & { id?: string }) => void;
  recordBill: (b: { customer: string; total: number }) => void;
  consumeStock: (productId: string, qty: number) => void;
}

const seed: InventoryItem[] = [
  { id: "DE-001", name: "LED Bulb 9W (Cool White)", inventoryRate: 45, billingRate: 75, quantity: 120 },
  { id: "DE-002", name: "Copper Wire 2.5mm (1m)", inventoryRate: 28, billingRate: 42, quantity: 540 },
  { id: "DE-003", name: "Modular Switch 6A", inventoryRate: 55, billingRate: 95, quantity: 80 },
  { id: "DE-004", name: "MCB 32A Single Pole", inventoryRate: 180, billingRate: 280, quantity: 24 },
  { id: "DE-005", name: "Ceiling Fan 1200mm", inventoryRate: 1450, billingRate: 1990, quantity: 12 },
  { id: "DE-006", name: "Extension Board 6 Socket", inventoryRate: 320, billingRate: 499, quantity: 36 },
];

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
                      quantity: i.quantity + item.quantity,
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
    { name: "dev-electricals-store" }
  )
);
