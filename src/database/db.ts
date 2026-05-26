import Dexie, { type Table } from "dexie";
import type { InvoicePDFData } from "@/components/InvoicePDF";

export interface InventoryItem {
  id: string;
  name: string;
  inventoryRate: number;
  billingRate: number;
  gstRate: number;
  quantity: number;
  restockQuantity: number;
}

export interface Bill {
  id: string;
  customer: string;
  email?: string;
  address?: string;
  total: number;
  date: string;
  invoiceData?: InvoicePDFData;
}

class DevElectricalsDB extends Dexie {
  inventory!: Table<InventoryItem, string>;
  bills!: Table<Bill, string>;

  constructor() {
    super("DevElectricalsDB");

    this.version(1).stores({
      inventory: "id, name",
      bills: "id, date",
    });
  }
}

export const db = new DevElectricalsDB();
