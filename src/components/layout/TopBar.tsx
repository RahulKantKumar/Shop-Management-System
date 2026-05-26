import { useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, ArrowRight, Bell, CheckCircle2, PackageX, Zap } from "lucide-react";
import logo from "@/assets/logo.png";
import { db, type InventoryItem } from "@/database/db";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export const TopBar = () => {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const restockAlerts = useLiveQuery(
    () =>
      db.inventory
        .filter((item) => item.quantity <= item.restockQuantity)
        .toArray(),
    [],
  );
  const isLoadingAlerts = restockAlerts === undefined;
  const lowStockItems = [...(restockAlerts ?? [])].sort(
    (a, b) =>
      Number(a.quantity > 0) - Number(b.quantity > 0) ||
      a.quantity - b.quantity ||
      a.name.localeCompare(b.name),
  );
  const notificationCount = lowStockItems.length;
  const notificationLabel = isLoadingAlerts
    ? "Checking notifications"
    : notificationCount === 0
      ? "No notifications"
      : `${notificationCount} notification${notificationCount === 1 ? "" : "s"}`;

  return (
    <header className="h-20 shrink-0 gradient-header border-b border-primary/30 shadow-elegant relative z-30">
      <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent" />
      <div className="h-full px-4 md:px-8 flex items-center justify-between gap-4 relative">
        <div className="flex items-center gap-3">
          <img
            src={logo}
            alt="Dev Electricals"
            width={44}
            height={44}
            className="w-12 h-12 md:w-16 md:h-16 object-contain drop-shadow-[0_0_12px_hsl(var(--primary)/0.35)]"
          />
        </div>

        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center pointer-events-none">
          <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-primary tracking-tight font-[Space_Grotesk] drop-shadow-[0_0_12px_hsl(var(--primary)/0.25)] whitespace-nowrap">
            DEV ELECTRICALS
          </h1>
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] sm:tracking-[0.22em] text-white/70 -mt-0.5 whitespace-nowrap">
            Billing & Inventory Suite
          </p>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          {/* <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-full bg-white/10 border border-white/15 text-white/85 shadow-[inset_0_1px_0_hsl(0_0%_100%/0.08)]">
            <Search className="w-4 h-4" />
            <input
              placeholder="Search products, bills..."
              className="bg-transparent outline-none text-sm text-white placeholder:text-white/45 w-56"
            />
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-primary/15 border border-primary/25 text-primary">
              Ctrl K
            </kbd>
          </div> */}

          <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={notificationLabel}
                className="relative w-10 h-10 rounded-full bg-white/10 border border-white/15 text-white/85 hover:text-primary hover:border-primary/45 hover:bg-primary/10 data-[state=open]:text-primary data-[state=open]:border-primary/45 data-[state=open]:bg-primary/10 transition-smooth flex items-center justify-center"
              >
                <Bell className="w-4 h-4" />
                {notificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center ring-2 ring-[hsl(220_18%_15%)]">
                    {notificationCount > 99 ? "99+" : notificationCount}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={10}
              className="w-[min(calc(100vw-2rem),24rem)] overflow-hidden rounded-2xl border-border bg-card p-0 shadow-card"
            >
              <div className="flex items-start justify-between gap-3 border-b border-border bg-muted/35 px-4 py-3.5">
                <div>
                  <p className="font-semibold text-foreground">Notifications</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Updates and alerts from your workspace
                  </p>
                </div>
                {!isLoadingAlerts && notificationCount > 0 && (
                  <span className="mt-0.5 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-bold text-foreground">
                    {notificationCount}
                  </span>
                )}
              </div>

              {isLoadingAlerts ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  Checking notifications...
                </p>
              ) : notificationCount === 0 ? (
                <div className="flex flex-col items-center px-5 py-8 text-center">
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-semibold text-foreground">
                    You're all caught up
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    New updates and alerts will appear here.
                  </p>
                </div>
              ) : (
                <div className="shop-table-container max-h-[20rem] overflow-y-auto">
                  <div className="flex items-center justify-between bg-muted/20 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <span>Inventory</span>
                    <div className="flex items-center gap-3">
                      <span>{notificationCount} restock alert{notificationCount === 1 ? "" : "s"}</span>
                      <Link
                        to="/inventory"
                        onClick={() => setNotificationsOpen(false)}
                        className="flex items-center gap-1 text-foreground transition-smooth hover:text-primary"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5 text-primary" />
                      </Link>
                    </div>
                  </div>
                  <div className="divide-y divide-border">
                    {lowStockItems.map((item) => (
                      <RestockNotification key={item.id} item={item} />
                    ))}
                  </div>
                </div>
              )}
            </PopoverContent>
          </Popover>

          <div className="flex items-center gap-2 pl-2 md:pl-3 md:border-l border-white/10">
            <div className="w-9 h-9 rounded-full gradient-primary flex items-center justify-center font-bold text-primary-foreground shadow-glow">
              <Zap className="w-4 h-4" strokeWidth={2.5} />
            </div>
            <div className="hidden md:block">
              <p className="text-xs text-white/65 leading-none">Operator</p>
              <p className="text-sm font-semibold text-white leading-tight mt-0.5">
                Admin
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

const RestockNotification = ({ item }: { item: InventoryItem }) => {
  const outOfStock = item.quantity === 0;
  const atRestockLevel = item.quantity === item.restockQuantity;
  const status = outOfStock
    ? "Out of stock"
    : atRestockLevel
      ? "At restock level"
      : "Below restock level";

  return (
    <div className="flex gap-3 px-4 py-3 hover:bg-muted/30 transition-smooth">
      <span
        className={cn(
          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
          outOfStock
            ? "bg-destructive/10 text-destructive"
            : "bg-primary/15 text-yellow-700 dark:text-yellow-400",
        )}
      >
        {outOfStock ? (
          <PackageX className="h-4 w-4" />
        ) : (
          <AlertTriangle className="h-4 w-4" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Restock level
        </p>
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-sm font-semibold text-foreground">{item.name}</p>
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
              outOfStock
                ? "bg-destructive/10 text-destructive"
                : "bg-primary/15 text-yellow-700 dark:text-yellow-400",
            )}
          >
            {status}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{item.id}</p>
        <p className="mt-1.5 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{item.quantity}</span> available
          <span className="mx-1.5 text-border">|</span>
          Restock level <span className="font-semibold text-foreground">{item.restockQuantity}</span>
        </p>
      </div>
    </div>
  );
};
