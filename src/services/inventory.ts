// Implementation Details: Service client for inventory management, stock synchronization, and metric snapshots.
// Communicates with backend SQLite API, maintaining query cache invalidations with React Query.

import type { InventoryItem } from "@/database/types";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "./api";

export const inventoryQueryKey = ["inventory"] as const;
export const inventoryMetricsQueryKey = ["inventory-metrics"] as const;
export const inventorySyncStatusQueryKey = ["inventory-sync-status"] as const;

export interface InventoryMetrics {
  totalSkus: number;
  totalUnits: number;
  lowStock: number;
  inventoryValue: number;
}

export interface InventoryMetricsHistory {
  current: InventoryMetrics;
  previousMonth: (InventoryMetrics & { snapshotDate: string }) | null;
  recentHistory: Array<InventoryMetrics & { snapshotDate: string }>;
}

export interface InventoryItemRequest {
  id: string;
  name: string;
  qty: number;
}

export interface InventoryAvailabilityIssue {
  id: string;
  name: string;
  requestedQty: number;
  availableQty: number | null;
}

export interface InventorySyncStatus {
  configured: boolean;
  lastSyncedAt: string | null;
  syncedItems: number;
}

export async function getInventory() {
  const result = await apiRequest<InventoryItem[]>("/inventory");
  return Array.isArray(result) ? result : [];
}

export async function getInventoryMetricsHistory() {
  return apiRequest<InventoryMetricsHistory>("/inventory/metrics");
}

export function getInventoryAvailabilityIssues(
  requests: InventoryItemRequest[],
  inventory: InventoryItem[]
): InventoryAvailabilityIssue[] {
  const inventoryById = new Map(inventory.map((item) => [item.id, item]));
  const requestedById = new Map<string, InventoryItemRequest>();

  requests.forEach((request, index) => {
    const key = request.id || `__missing_${index}`;
    const previous = requestedById.get(key);
    requestedById.set(key, {
      id: request.id,
      name: request.name || request.id || "Unknown product",
      qty: (previous?.qty ?? 0) + Math.max(0, Number(request.qty) || 0),
    });
  });

  return [...requestedById.values()].flatMap((request) => {
    const inventoryItem = request.id ? inventoryById.get(request.id) : undefined;
    if (!inventoryItem || inventoryItem.quantity < request.qty) {
      return [{
        id: request.id,
        name: inventoryItem?.name ?? request.name,
        requestedQty: request.qty,
        availableQty: inventoryItem?.quantity ?? null,
      }];
    }

    return [];
  });
}

async function invalidateInventoryQueries() {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: inventoryQueryKey }),
    queryClient.invalidateQueries({ queryKey: inventoryMetricsQueryKey }),
  ]);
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
    await invalidateInventoryQueries();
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
  await invalidateInventoryQueries();
}

export async function deleteInventoryItem(id: string) {
  await apiRequest(`/inventory/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  await invalidateInventoryQueries();
}

export async function getInventorySyncStatus() {
  return apiRequest<InventorySyncStatus>("/inventory/sync-status");
}

export async function syncInventoryFromGoogleSheet() {
  const status = await apiRequest<InventorySyncStatus>("/inventory/sync", {
    method: "POST",
  });

  queryClient.setQueryData(inventorySyncStatusQueryKey, status);
  await invalidateInventoryQueries();

  return status;
}
