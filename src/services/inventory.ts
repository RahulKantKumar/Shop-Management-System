import type { InventoryItem } from "@/database/types";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "./api";

export const inventoryQueryKey = ["inventory"] as const;
export const inventorySyncStatusQueryKey = ["inventory-sync-status"] as const;

export interface InventorySyncStatus {
  configured: boolean;
  lastSyncedAt: string | null;
  syncedItems: number;
}

export async function getInventory() {
  return apiRequest<InventoryItem[]>("/inventory");
}

export async function addInventoryItem(item: InventoryItem) {
  await apiRequest("/inventory", {
    method: "POST",
    body: JSON.stringify(item),
  });
  await queryClient.invalidateQueries({ queryKey: inventoryQueryKey });
}

export async function updateInventoryItem(
  item: InventoryItem,
  previousId = item.id
) {
  await apiRequest(`/inventory/${encodeURIComponent(previousId)}`, {
    method: "PUT",
    body: JSON.stringify(item),
  });
  await queryClient.invalidateQueries({ queryKey: inventoryQueryKey });
}

export async function getInventorySyncStatus() {
  return apiRequest<InventorySyncStatus>("/inventory/sync-status");
}

export async function syncInventoryFromGoogleSheet() {
  const status = await apiRequest<InventorySyncStatus>("/inventory/sync", {
    method: "POST",
  });

  queryClient.setQueryData(inventorySyncStatusQueryKey, status);
  await queryClient.invalidateQueries({ queryKey: inventoryQueryKey });

  return status;
}
