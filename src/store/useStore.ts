import { create } from "zustand";

export interface BillItem {
  id: string;
  name: string;
  rate: number;
  gstRate: number;
  qty: number;
}

interface AppState {
  currentBillItems: BillItem[];

  addBillItem: (item: BillItem) => void;

  removeBillItem: (id: string) => void;

  clearBill: () => void;

  updateBillQty: (id: string, qty: number) => void;
}

export const useStore = create<AppState>((set) => ({
  currentBillItems: [],

  addBillItem: (item) =>
    set((state) => {
      const existing = state.currentBillItems.find((i) => i.id === item.id);

      if (existing) {
        return {
          currentBillItems: state.currentBillItems.map((i) =>
            i.id === item.id
              ? {
                  ...i,
                  qty: i.qty + item.qty,
                }
              : i,
          ),
        };
      }

      return {
        currentBillItems: [...state.currentBillItems, item],
      };
    }),

  removeBillItem: (id) =>
    set((state) => ({
      currentBillItems: state.currentBillItems.filter((i) => i.id !== id),
    })),

  updateBillQty: (id, qty) =>
    set((state) => ({
      currentBillItems: state.currentBillItems.map((i) =>
        i.id === id
          ? {
              ...i,
              qty,
            }
          : i,
      ),
    })),

  clearBill: () =>
    set({
      currentBillItems: [],
    }),
}));
