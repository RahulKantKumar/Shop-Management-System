import { db, type Bill } from "@/database/db";

export async function saveBill(bill: Bill) {
  return db.bills.put(bill);
}

export async function getBills() {
  return db.bills.orderBy("date").reverse().toArray();
}
