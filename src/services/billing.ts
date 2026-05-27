import type { Bill } from "@/database/types";
import { queryClient } from "@/lib/queryClient";
import { inventoryQueryKey } from "./inventory";
import { apiRequest } from "./api";

export const billsQueryKey = ["bills"] as const;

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
  ]);
}

export async function getBills() {
  return apiRequest<Bill[]>("/bills");
}
