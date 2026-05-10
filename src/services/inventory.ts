import { db, type InventoryItem } from "@/database/db";

export async function getInventory() {
  return db.inventory.toArray();
}

export async function addInventoryItem(item: InventoryItem) {
  const existing = await db.inventory.get(item.id);

  if (existing) {
    await db.inventory.update(item.id, {
      ...item,
      quantity: existing.quantity + item.quantity,
      restockQuantity:
        existing.restockQuantity +
        item.restockQuantity,
    });
  } else {
    await db.inventory.put(item);
  }
}

export async function updateInventoryItem(
  item: InventoryItem,
  previousId = item.id
) {
  await db.transaction("rw", db.inventory, async () => {
    if (item.id !== previousId) {
      const duplicate = await db.inventory.get(item.id);

      if (duplicate) {
        throw new Error("DUPLICATE_PRODUCT_ID");
      }

      await db.inventory.delete(previousId);
    }

    await db.inventory.put(item);
  });
}

export async function consumeStock(
  productId: string,
  qty: number
) {
  await db.transaction("rw", db.inventory, async () => {
    const item = await db.inventory.get(productId);

    if (!item) return;

    await db.inventory.update(productId, {
      quantity: Math.max(0, item.quantity - qty),
    });
  });
}
