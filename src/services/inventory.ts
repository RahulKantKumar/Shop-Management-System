import type { InventoryItem } from "@/database/types";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "./api";

export const inventoryQueryKey = ["inventory"] as const;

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
