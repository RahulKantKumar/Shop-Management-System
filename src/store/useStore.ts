import { create } from "zustand";
import type { InvoicePDFData } from "@/components/InvoicePDF";

export interface BillItem {
  id: string;
  name: string;
  rate: number;
  gstRate: number;
  qty: number;
}

interface DraftForm {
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
  billingDraft: DraftForm;
  invoiceDraft: DraftForm;
  inventoryDraft: InventoryDraft;
  lastSavedBillFingerprint: string | null;
  lastSavedBillData: InvoicePDFData | null;
  lastSavedInvoiceFingerprint: string | null;
  lastSavedInvoiceData: InvoicePDFData | null;

  addBillItem: (item: BillItem) => void;

  removeBillItem: (id: string) => void;

  clearBill: () => void;

  updateBillQty: (id: string, qty: number) => void;

  setBillingDraft: (draft: Partial<DraftForm>) => void;

  resetBillingDraft: () => void;

  setInvoiceDraft: (draft: Partial<DraftForm>) => void;

  resetInvoiceDraft: () => void;

  setLastSavedBill: (fingerprint: string, invoiceData: InvoicePDFData) => void;

  clearLastSavedBill: () => void;

  setLastSavedInvoice: (fingerprint: string, invoiceData: InvoicePDFData) => void;

  clearLastSavedInvoice: () => void;

  setInventoryDraft: (draft: Partial<InventoryDraft>) => void;

  resetInventoryDraft: () => void;
}

const emptyBillingDraft: DraftForm = {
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

const emptyInvoiceDraft: DraftForm = {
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
  invoiceDraft: emptyInvoiceDraft,
  inventoryDraft: emptyInventoryDraft,
  lastSavedBillFingerprint: null,
  lastSavedBillData: null,
  lastSavedInvoiceFingerprint: null,
  lastSavedInvoiceData: null,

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
      lastSavedBillFingerprint: null,
      lastSavedBillData: null,
    }),

  setInvoiceDraft: (draft) =>
    set((state) => ({
      invoiceDraft: {
        ...state.invoiceDraft,
        ...draft,
      },
    })),

  resetInvoiceDraft: () =>
    set({
      invoiceDraft: {
        ...emptyInvoiceDraft,
        items: [],
      },
      lastSavedInvoiceFingerprint: null,
      lastSavedInvoiceData: null,
    }),

  setLastSavedBill: (fingerprint, invoiceData) =>
    set({
      lastSavedBillFingerprint: fingerprint,
      lastSavedBillData: invoiceData,
    }),

  clearLastSavedBill: () =>
    set({
      lastSavedBillFingerprint: null,
      lastSavedBillData: null,
    }),

  setLastSavedInvoice: (fingerprint, invoiceData) =>
    set({
      lastSavedInvoiceFingerprint: fingerprint,
      lastSavedInvoiceData: invoiceData,
    }),

  clearLastSavedInvoice: () =>
    set({
      lastSavedInvoiceFingerprint: null,
      lastSavedInvoiceData: null,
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
