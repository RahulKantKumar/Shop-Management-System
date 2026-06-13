import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "./api";

export const backupStatusQueryKey = ["backup-status"] as const;

export type BackupReminderLevel = "none" | "due" | "urgent";

export interface BackupStatus {
  configured: boolean;
  lastBackedUpAt: string | null;
  inventoryItems: number;
  bills: number;
  daysSinceBackup: number | null;
  reminderLevel: BackupReminderLevel;
  remoteMessage: string | null;
}

export async function getBackupStatus() {
  return apiRequest<BackupStatus>("/backup/status");
}

export async function backupToGoogleSheet() {
  const status = await apiRequest<BackupStatus>("/backup", {
    method: "POST",
  });

  queryClient.setQueryData(backupStatusQueryKey, status);

  return status;
}
