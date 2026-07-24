import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  CloudAlert,
  CloudUpload,
  PackageX,
  User,
  Minus,
  Square,
  X,
} from "lucide-react";
import logo from "@/assets/logo.png";
import type { InventoryItem } from "@/database/types";
import { getInventory, inventoryQueryKey } from "@/services/inventory";
import {
  getBackupStatus,
  backupStatusQueryKey,
  type BackupStatus,
} from "@/services/backup";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export const TopBar = () => {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { data: inventory, isLoading: isLoadingAlerts } = useQuery({
    queryKey: inventoryQueryKey,
    queryFn: getInventory,
  });
  const { data: backupStatus, isLoading: isLoadingBackupStatus } = useQuery({
    queryKey: backupStatusQueryKey,
    queryFn: getBackupStatus,
  });
  const lowStockItems = (inventory ?? [])
    .filter((item) => item.quantity <= item.restockQuantity)
    .sort(
      (a, b) =>
        Number(a.quantity > 0) - Number(b.quantity > 0) ||
        a.quantity - b.quantity ||
        a.name.localeCompare(b.name)
    );
  const hasBackupReminder =
    backupStatus?.reminderLevel === "due" ||
    backupStatus?.reminderLevel === "urgent";
  const notificationCount = lowStockItems.length + (hasBackupReminder ? 1 : 0);
  const isLoadingNotifications = isLoadingAlerts || isLoadingBackupStatus;
  const notificationLabel = isLoadingNotifications
    ? "Checking notifications"
    : notificationCount === 0
    ? "No notifications"
    : `${notificationCount} notification${notificationCount === 1 ? "" : "s"}`;

  const electron = window.electronAPI;

  return (
    <header className="h-16 shrink-0 gradient-header border-b border-primary/30 shadow-elegant relative z-30">
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_12px_2px_hsl(var(--primary)/0.3)]" />

      <div className="h-full px-2 md:px-3 flex items-center justify-between relative">
        {/* Left Logo */}
        <div className="flex items-center min-w-[180px]">
          <img
            src={logo}
            alt="Dev Electricals"
            width={44}
            height={44}
            className="w-10 h-10 md:w-12 md:h-12 object-contain drop-shadow-[0_0_12px_hsl(var(--primary)/0.35)] hover:scale-105 transition-transform duration-300"
          />
        </div>

        {/* Center Title */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <h1 className="text-2xl font-bold text-primary tracking-tight font-[Space_Grotesk] drop-shadow-[0_0_12px_hsl(var(--primary)/0.25)] whitespace-nowrap [text-shadow:0_0_20px_hsl(var(--primary)/0.3)]">
            DEV ELECTRICALS
          </h1>
        </div>

        {/* Right Side */}
        <div className="flex items-center gap-2">
          <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={notificationLabel}
                className="relative w-10 h-10 rounded-full bg-white/10 border border-white/15 text-white/85 hover:text-primary hover:border-primary/45 hover:bg-primary/10 hover:rotate-12 data-[state=open]:text-primary data-[state=open]:border-primary/45 data-[state=open]:bg-primary/10 transition-all duration-300 flex items-center justify-center"
              >
                <Bell className="w-4 h-4" />

                {notificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center ring-2 ring-[hsl(220_18%_15%)] animate-bounce">
                    {notificationCount > 99 ? "99+" : notificationCount}
                  </span>
                )}
              </button>
            </PopoverTrigger>

            <PopoverContent
              align="end"
              sideOffset={10}
              className="w-[min(calc(100vw-2rem),19.2rem)] overflow-hidden rounded-xl border-border bg-card p-0 shadow-card"
            >
              <div className="flex items-start justify-between gap-2.5 border-b border-border bg-muted/35 px-3 py-2.5">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Notifications
                  </p>

                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    Updates and alerts from your workspace
                  </p>
                </div>
              </div>

              {isLoadingNotifications ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                  Checking notifications...
                </p>
              ) : notificationCount === 0 ? (
                <div className="flex flex-col items-center px-4 py-6 text-center">
                  <span className="mb-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>

                  <p className="text-xs font-semibold text-foreground">
                    You're all caught up
                  </p>

                  <p className="mt-1 text-[10px] text-muted-foreground">
                    New updates and alerts will appear here.
                  </p>
                </div>
              ) : (
                <div className="shop-table-container max-h-[16rem] overflow-y-auto">
                  <div className="divide-y divide-border">
                    {hasBackupReminder && backupStatus && (
                      <BackupNotification
                        status={backupStatus}
                        onOpen={() => setNotificationsOpen(false)}
                      />
                    )}

                    {lowStockItems.map((item) => (
                      <RestockNotification
                        key={item.id}
                        item={item}
                        onOpen={() => setNotificationsOpen(false)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </PopoverContent>
          </Popover>

          {/* Profile Section */}
          <div className="flex items-center gap-2">
            {/* User */}
            <button
              className="
      h-10 w-10
      rounded-full
      bg-white/10
      border border-white/15
      flex items-center justify-center
      text-white/80
      hover:text-primary
      hover:bg-primary/10
      hover:border-primary/40
      transition-all duration-200
    "
              aria-label="Profile"
            >
              <User className="w-4 h-4" />
            </button>

            {/* Separator */}
            <div className="h-5 w-px bg-border/40 mx-1" />

            {/* Window Controls */}
            <div className="flex items-center gap-0.5">
              <button
                className="h-9 w-9 rounded-lg flex items-center justify-center text-white/70 hover:bg-emerald-500/20 hover:text-emerald-400 transition-all duration-200"
                aria-label="Minimize"
                onClick={() => electron?.minimize()}
              >
                <Minus className="w-4 h-4" />
              </button>

              <button
                className="h-9 w-9 rounded-lg flex items-center justify-center text-white/70 hover:bg-blue-500/20 hover:text-blue-400 transition-all duration-200"
                aria-label="Maximize"
                onClick={() => electron?.maximize()}
              >
                <Square className="w-4 h-4" />
              </button>

              <button
                className="h-9 w-9 rounded-lg flex items-center justify-center text-white/70 hover:bg-red-500/20 hover:text-red-400 transition-all duration-200"
                aria-label="Close"
                onClick={() => electron?.close()}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

const BackupNotification = ({
  status,
  onOpen,
}: {
  status: BackupStatus;
  onOpen: () => void;
}) => {
  const urgent = status.reminderLevel === "urgent";
  const Icon = urgent ? CloudAlert : CloudUpload;
  const title = urgent ? "Sync app today" : "Sync app online";
  const ageLabel =
    status.daysSinceBackup === null
      ? "Not synced yet"
      : `${status.daysSinceBackup} day${
          status.daysSinceBackup === 1 ? "" : "s"
        } since last sync`;

  return (
    <div className="flex gap-2.5 px-2.5 py-2.5 hover:bg-muted/30 transition-smooth">
      <span
        className={cn(
          "mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
          urgent
            ? "bg-destructive/10 text-destructive"
            : "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400"
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between gap-1.5">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
            Online sync status
          </p>
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold",
              urgent
                ? "bg-destructive/10 text-destructive"
                : "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400"
            )}
          >
            {urgent ? "Required" : "Reminder"}
          </span>
        </div>
        <p className="truncate text-sm font-semibold text-foreground">
          {title}
        </p>
        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span>{ageLabel}</span>
          <Link
            to="/"
            onClick={onOpen}
            aria-label="Open dashboard online sync action"
            className={cn(
              "group ml-auto inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold uppercase tracking-wider transition-smooth",
              urgent
                ? "text-destructive hover:text-destructive"
                : "text-yellow-700 hover:text-primary dark:text-yellow-400"
            )}
          >
            Sync
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};

const RestockNotification = ({
  item,
  onOpen,
}: {
  item: InventoryItem;
  onOpen: () => void;
}) => {
  const outOfStock = item.quantity === 0;
  const atRestockLevel = item.quantity === item.restockQuantity;
  const status = outOfStock
    ? "Out of stock"
    : atRestockLevel
    ? "At restock level"
    : "Below restock level";

  return (
    <div className="flex gap-2.5 px-2.5 py-2.5 hover:bg-muted/30 transition-smooth">
      <span
        className={cn(
          "mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
          outOfStock
            ? "bg-destructive/10 text-destructive"
            : "bg-primary/15 text-yellow-700 dark:text-yellow-400"
        )}
      >
        {outOfStock ? (
          <PackageX className="h-3.5 w-3.5" />
        ) : (
          <AlertTriangle className="h-3.5 w-3.5" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between gap-1.5">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
            Restock level
          </p>
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold",
              outOfStock
                ? "bg-destructive/10 text-destructive"
                : "bg-primary/15 text-yellow-700 dark:text-yellow-400"
            )}
          >
            {status}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 font-mono text-sm text-muted-foreground">
            {item.id}
          </span>
          <p className="truncate text-sm font-semibold text-foreground">
            {item.name}
          </p>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span>
            <span className="font-semibold text-foreground">
              {item.quantity}
            </span>{" "}
            available
          </span>
          <span className="h-3 w-px bg-border" />
          <span>
            Restock level{" "}
            <span className="font-semibold text-foreground">
              {item.restockQuantity}
            </span>
          </span>
          <Link
            to="/inventory"
            onClick={onOpen}
            aria-label={`Open inventory for ${item.name}`}
            className={cn(
              "group ml-auto inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold uppercase tracking-wider transition-smooth",
              outOfStock
                ? "text-destructive hover:text-destructive"
                : "text-yellow-700 hover:text-primary dark:text-yellow-400"
            )}
          >
            View
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
