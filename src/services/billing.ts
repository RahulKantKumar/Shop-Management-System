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
  return apiRequest<Bill[]>("/bills");
}

export async function getInvoices() {
  return apiRequest<Bill[]>("/invoices");
}
