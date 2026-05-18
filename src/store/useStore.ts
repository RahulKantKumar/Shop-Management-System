import { create } from "zustand";

export interface BillItem {
  id: string;
  name: string;
  rate: number;
  gstRate: number;
  qty: number;
}

interface BillingDraft {
  customer: string;
  mobile: string;
  email: string;
  address: string;
  productIndex: string;
  qty: string;
  discount: string;
  paymentMode: string;
  query: string;
  selectedId: string | null;
  items: BillItem[];
}

interface InventoryDraft {
  productId: string;
  productName: string;
  inventoryRate: string;
  billingRate: string;
  gstRate: string;
  quantity: string;
  restockQuantity: string;
  search: string;
  editingId: string | null;
}

interface AppState {
  currentBillItems: BillItem[];
  billingDraft: BillingDraft;
  inventoryDraft: InventoryDraft;

  addBillItem: (item: BillItem) => void;

  removeBillItem: (id: string) => void;

  clearBill: () => void;

  updateBillQty: (id: string, qty: number) => void;

  setBillingDraft: (draft: Partial<BillingDraft>) => void;

  resetBillingDraft: () => void;

  setInventoryDraft: (draft: Partial<InventoryDraft>) => void;

  resetInventoryDraft: () => void;
}

const emptyBillingDraft: BillingDraft = {
  customer: "",
  mobile: "",
  email: "",
  address: "",
  productIndex: "",
  qty: "",
  discount: "",
  paymentMode: "UPI",
  query: "",
  selectedId: null,
  items: [],
};

const emptyInventoryDraft: InventoryDraft = {
  productId: "",
  productName: "",
  inventoryRate: "",
  billingRate: "",
  gstRate: "",
  quantity: "",
  restockQuantity: "",
  search: "",
  editingId: null,
};

export const useStore = create<AppState>((set) => ({
  currentBillItems: [],
  billingDraft: emptyBillingDraft,
  inventoryDraft: emptyInventoryDraft,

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
              : i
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
          : i
      ),
    })),

  clearBill: () =>
    set({
      currentBillItems: [],
    }),

  setBillingDraft: (draft) =>
    set((state) => ({
      billingDraft: {
        ...state.billingDraft,
        ...draft,
      },
    })),

  resetBillingDraft: () =>
    set({
      billingDraft: {
        ...emptyBillingDraft,
        items: [],
      },
    }),

  setInventoryDraft: (draft) =>
    set((state) => ({
      inventoryDraft: {
        ...state.inventoryDraft,
        ...draft,
      },
    })),

  resetInventoryDraft: () =>
    set({
      inventoryDraft: {
        ...emptyInventoryDraft,
      },
    }),
}));
