// Implementation Details: Service client for bills and pro-forma invoices API endpoints.
// Dispatches bill recordings, invoice generations, and cache invalidations with React Query.

import type { Bill } from "@/database/types";
import { queryClient } from "@/lib/queryClient";
import { inventoryMetricsQueryKey, inventoryQueryKey } from "./inventory";
import { apiRequest } from "./api";

export const billsQueryKey = ["bills"] as const;
export const invoicesQueryKey = ["invoices"] as const;

export async function saveBill(
  bill: Bill,
  stockItems: Array<{ id: string; qty: number }>
) {
  await apiRequest("/bills", {
    method: "POST",
    body: JSON.stringify({ bill, stockItems }),
  });
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: billsQueryKey }),
    queryClient.invalidateQueries({ queryKey: inventoryQueryKey }),
    queryClient.invalidateQueries({ queryKey: inventoryMetricsQueryKey }),
  ]);
}

export async function saveInvoice(bill: Bill) {
  await apiRequest("/invoices", {
    method: "POST",
    body: JSON.stringify({ bill }),
  });
  await queryClient.invalidateQueries({ queryKey: invoicesQueryKey });
}

export async function getBills() {
  const result = await apiRequest<Bill[]>("/bills");
  return Array.isArray(result) ? result : [];
}

export async function getInvoices() {
  const result = await apiRequest<Bill[]>("/invoices");
  return Array.isArray(result) ? result : [];
}
