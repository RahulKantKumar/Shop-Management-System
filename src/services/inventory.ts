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
  // Optimistically add to cache immediately before API call
  queryClient.setQueryData(inventoryQueryKey, (old: InventoryItem[] = []) => [
    ...old,
    item,
  ]);

  try {
    await apiRequest("/inventory", {
      method: "POST",
      body: JSON.stringify(item),
    });
    // Refetch to sync real server state, but with retries
    await queryClient.invalidateQueries({ queryKey: inventoryQueryKey });
  } catch (error) {
    // Rollback optimistic update if POST itself failed
    queryClient.setQueryData(inventoryQueryKey, (old: InventoryItem[] = []) =>
      old.filter((i) => i.id !== item.id)
    );
    throw error;
  }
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
