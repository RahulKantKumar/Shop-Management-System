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
