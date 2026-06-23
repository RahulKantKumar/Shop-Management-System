import { lazy, Suspense, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Bill } from "@/database/types";
import { useMutation, useQuery } from "@tanstack/react-query";
import { getBills, billsQueryKey } from "@/services/billing";
import { getInventory, inventoryQueryKey } from "@/services/inventory";
import {
  backupStatusQueryKey,
  backupToGoogleSheet,
  getBackupStatus,
  type BackupStatus,
} from "@/services/backup";
import { toast } from "sonner";
import {
  Receipt,
  Package,
  ArrowUpRight,
  Zap,
  TrendingUp,
  IndianRupee,
  Boxes,
  RefreshCw,
  CloudUpload,
  CloudAlert,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";

const InvoicePDFPreview = lazy(() => import("@/components/InvoicePDFPreview"));

type LegacyBillLineItem = {
  quantity?: number;
  qty?: number;
  inventoryRate?: number;
  cost?: number;
  unitCost?: number;
  rate?: number;
  productId?: string;
  id?: string;
  sku?: string;
  barcode?: string;
};

type LegacyBill = Bill & {
  subtotal?: number;
  subTotal?: number;
  items?: LegacyBillLineItem[];
};

const Home = () => {
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [billSearch, setBillSearch] = useState("");
  const { data: inventory = [] } = useQuery({
    queryKey: inventoryQueryKey,
    queryFn: getInventory,
  });
  const { data: bills = [] } = useQuery({
    queryKey: billsQueryKey,
    queryFn: getBills,
  });
  const {
    data: backupStatus,
    isError: isBackupStatusError,
    isLoading: isLoadingBackupStatus,
  } = useQuery({
    queryKey: backupStatusQueryKey,
    queryFn: getBackupStatus,
  });
  const backupMutation = useMutation({
    mutationFn: backupToGoogleSheet,
    onSuccess: (status) => {
      toast.success(
        `App synced with ${status.inventoryItems} inventory items and ${status.bills} bills.`
      );
    },
    onError: (error) => {
      if (
        error instanceof Error &&
        error.message === "GOOGLE_BACKUP_API_URL_NOT_CONFIGURED"
      ) {
        toast.error("Google backup API has not been configured on the server.");
        return;
      }

      console.error(error);
      toast.error("Could not sync the app online.");
    },
  });
  const inventoryValue = inventory.reduce(
    (s, i) => s + i.inventoryRate * i.quantity,
    0
  );

  // Today's profit: (billing amount + GST) minus inventory cost of sold items
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const todaysBills = bills.filter((b) => {
    const d = new Date(b.date);
    return d >= startOfToday && d <= endOfToday;
  });

  const billRevenueOf = (bill: Bill) =>
    Number(bill.invoiceData?.total ?? bill.total ?? 0);

  const computeBillCost = (bill: Bill) => {
    const legacyBill = bill as LegacyBill;
    const items: LegacyBillLineItem[] =
      legacyBill.invoiceData?.items ?? legacyBill.items ?? [];
    if (!Array.isArray(items) || items.length === 0) return 0;

    return items.reduce((sum, item) => {
      const qty = Number(item.quantity ?? item.qty ?? 0);
      const productId = item.productId ?? item.id ?? item.sku ?? item.barcode;
      const invItem = inventory.find(
        (inv) => inv.id === productId || inv.id === String(productId)
      );
      const unitCost = Number(
        item.inventoryRate ?? item.cost ?? item.unitCost ?? invItem?.inventoryRate ?? 0
      );

      return sum + qty * unitCost;
    }, 0);
  };

  const revenueSum = todaysBills.reduce((s, b) => s + billRevenueOf(b), 0);
  const costSum = todaysBills.reduce((s, b) => s + computeBillCost(b), 0);
  const todaysProfit = revenueSum - costSum;

  const visibleBills = useMemo(() => {
    const query = billSearch.trim().toLowerCase();
    const compactQuery = query.replace(/[₹,\s]/g, "");

    if (!query) {
      return bills.slice(0, 10);
    }

    return bills.filter((bill) => {
      const searchableText = [
        bill.customer,
        bill.id,
        bill.total,
        bill.total.toFixed(2),
        bill.invoiceData?.customerName,
        bill.invoiceData?.invoiceId,
        bill.invoiceData?.phone,
      ]
        .filter((value) => value !== undefined && value !== null)
        .join(" ")
        .toLowerCase();
      const compactSearchableText = searchableText.replace(/[₹,\s]/g, "");

      return (
        searchableText.includes(query) ||
        Boolean(compactQuery && compactSearchableText.includes(compactQuery))
      );
    });
  }, [bills, billSearch]);
  const isSearchingBills = billSearch.trim().length > 0;

  return (
    <AppShell
      title="Welcome back"
      subtitle="Quick snapshot of your shop. Jump into Billing or Inventory."
      actions={
        <BackupAction
          status={backupStatus}
          isLoading={isLoadingBackupStatus}
          hasStatusError={isBackupStatusError}
          isBackingUp={backupMutation.isPending}
          onBackup={() => backupMutation.mutate()}
        />
      }
    >
      {/* Hero card */}
      <section className="relative overflow-hidden rounded-3xl bg-secondary text-secondary-foreground p-6 md:p-10 shadow-elegant">
        <div className="absolute -top-20 -right-20 w-72 h-72 bg-primary/30 blur-3xl rounded-full" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, hsl(var(--primary)) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-end">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-semibold mb-4">
              <Zap className="w-3.5 h-3.5" /> Live shop dashboard
            </div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight font-[Space_Grotesk] max-w-2xl">
              Power your shop with{" "}
              <span className="text-primary">precise billing</span> &amp; tight
              inventory.
            </h1>
            <p className="mt-3 text-secondary-foreground/70 max-w-xl">
              Built for Dev Electricals — a fast, focused workspace to bill
              customers and keep stock accurate, every day.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <Link
                to="/billing"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full gradient-primary text-primary-foreground font-semibold shadow-glow hover:opacity-95 transition-smooth"
              >
                <Receipt className="w-4 h-4" /> New Bill
              </Link>
              <Link
                to="/inventory"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white/5 border border-white/15 text-secondary-foreground hover:bg-white/10 transition-smooth"
              >
                <Package className="w-4 h-4" /> Manage Inventory
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5 mt-6">
        <StatCard
          label="Today's profit"
          value={`₹${todaysProfit.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`}
          hint={`${todaysBills.length} bill${todaysBills.length === 1 ? "" : "s"} today`}
          icon={<IndianRupee className="w-5 h-5" />}
          to="/billing"
        />
        <StatCard
          label="Today's revenue"
          value={`₹${revenueSum.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`}
          hint={`${todaysBills.length} bill${todaysBills.length === 1 ? "" : "s"} today`}
          icon={<TrendingUp className="w-5 h-5" />}
          to="/billing"
        />
        <StatCard
          label="Inventory value"
          value={`₹${inventoryValue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`}
          hint={`${inventory.length} unique SKUs`}
          icon={<Boxes className="w-5 h-5" />}
          to="/inventory"
        />
      </section>

      {/* Recent bills */}
      <section className="mt-6 mb-6 rounded-2xl bg-card border border-border shadow-card overflow-hidden">
        <div className="px-5 md:px-6 py-4 border-b border-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Receipt className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-semibold">Recent Bills</h3>
              <p className="text-xs text-muted-foreground">
                {isSearchingBills
                  ? `${visibleBills.length} match${visibleBills.length === 1 ? "" : "es"} found`
                  : `Latest ${Math.min(bills.length, 10)} bills${bills.length > 5 ? ", scroll for more" : ""}`}
              </p>
            </div>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={billSearch}
              onChange={(event) => setBillSearch(event.target.value)}
              placeholder="Search name, mobile or amount..."
              className="h-8 pl-9"
            />
          </div>
        </div>
        {bills.length === 0 ? (
          <div className="px-6 py-12 text-center text-muted-foreground text-sm">
            No bills yet. Generate your first bill to see it here.
          </div>
        ) : visibleBills.length === 0 ? (
          <div className="px-6 py-12 text-center text-muted-foreground text-sm">
            No bills match your search.
          </div>
        ) : (
          <div className="shop-table-container max-h-[21.25rem] overflow-y-auto">
            <ul className="divide-y divide-border">
              {visibleBills.map((b) => {
                const phone = b.invoiceData?.phone?.trim();

                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedBill(b)}
                      className="grid min-h-[3.5rem] w-full grid-cols-[1fr_auto] items-center gap-3 px-5 py-2 text-left hover:bg-primary/25 focus-visible:bg-primary/15 focus-visible:outline-none transition-smooth md:px-6"
                      aria-label={`View invoice ${b.id} for ${b.customer}`}
                    >
                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                          <p className="truncate font-semibold">{b.customer}</p>
                          {phone && (
                            <span className="hidden shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-flex">
                              {phone}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {b.id} · {new Date(b.date).toLocaleString()}
                        </p>
                      </div>
                      <span className="font-bold tabular-nums">
                        ₹{b.total.toFixed(2)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      <Dialog
        open={selectedBill !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedBill(null);
          }
        }}
      >
        <DialogContent className="flex h-[92vh] w-[calc(100vw-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b border-border px-5 py-4 pr-12">
            <DialogTitle>Invoice {selectedBill?.id}</DialogTitle>
            <DialogDescription>
              {selectedBill?.customer} · Customer bill preview
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 bg-muted/30">
            {selectedBill?.invoiceData ? (
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    Loading invoice preview...
                  </div>
                }
              >
                <InvoicePDFPreview
                  data={selectedBill.invoiceData}
                  showOriginalDigitalCopy={true}
                  onComplete={() => {
                    setSelectedBill((prev) =>
                      prev
                        ? {
                            ...prev,
                            invoiceData: prev.invoiceData
                              ? {
                                  ...prev.invoiceData,
                                  showOriginalDigitalCopy: false,
                                }
                              : prev.invoiceData,
                          }
                        : prev
                    );
                  }}
                />
              </Suspense>
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-center">
                <div>
                  <p className="font-medium">Invoice preview unavailable</p>
                  <p className="mt-2 max-w-md text-sm text-muted-foreground">
                    This bill was saved before PDF invoice details were
                    recorded. New bills can be viewed here in their shared
                    invoice format.
                  </p>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
};

const StatCard = ({
  label,
  value,
  hint,
  icon,
  to,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
  to: string;
}) => (
  <Link
    to={to}
    className="group rounded-2xl p-5 md:p-6 bg-card border border-border shadow-card hover:shadow-elegant hover:-translate-y-0.5 transition-spring relative overflow-hidden"
  >
    <div className="flex items-start justify-between">
      <span className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
        {icon}
      </span>
      <ArrowUpRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:rotate-12 transition-spring" />
    </div>
    <p className="mt-4 text-xs uppercase tracking-wider text-muted-foreground">
      {label}
    </p>
    <p className="text-2xl md:text-3xl font-bold tabular-nums font-[Space_Grotesk] mt-1">
      {value}
    </p>
    <p className="text-xs text-muted-foreground mt-1">{hint}</p>
  </Link>
);

export default Home;

const BackupAction = ({
  status,
  isLoading,
  hasStatusError,
  isBackingUp,
  onBackup,
}: {
  status?: BackupStatus;
  isLoading: boolean;
  hasStatusError: boolean;
  isBackingUp: boolean;
  onBackup: () => void;
}) => {
  const reminderLevel = status?.reminderLevel ?? "none";
  const isUrgent = reminderLevel === "urgent";
  const isDue = reminderLevel === "due";
  const Icon = isUrgent ? CloudAlert : CloudUpload;
  const statusLabel = isLoading
    ? "Checking sync status..."
    : hasStatusError
    ? "Online sync unavailable"
    : status?.lastBackedUpAt
    ? `Last synced ${new Date(status.lastBackedUpAt).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })}`
    : "Not synced yet";
  const reminderLabel = isUrgent
    ? "Sync today"
    : isDue
    ? "Sync reminder"
    : "Online sync status";

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-2xl border px-3 py-2 shadow-card",
        isUrgent
          ? "border-destructive/25 bg-destructive/[0.05]"
          : isDue
          ? "border-yellow-500/25 bg-yellow-500/[0.05]"
          : "border-emerald-500/20 bg-emerald-500/[0.04]"
      )}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 shrink-0" />

          <span className="text-sm font-semibold">Cloud Backup</span>

          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-semibold",
              isUrgent
                ? "bg-destructive/10 text-destructive"
                : isDue
                ? "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400"
                : "bg-emerald-500/10 text-emerald-600"
            )}
          >
            {isUrgent ? "Required" : isDue ? "Reminder" : "Protected"}
          </span>
        </div>

        <p className="text-xs text-muted-foreground mt-0.5 truncate">
          {statusLabel}
        </p>
      </div>

      <Button
        type="button"
        onClick={onBackup}
        disabled={isBackingUp}
        className="h-9 rounded-full px-4 border border-primary/60 bg-primary/30 text-foreground shadow-sm transition-all duration-200 hover:text-black dark:hover:text-white"
      >
        <RefreshCw
          className={cn("mr-2 h-4 w-4", isBackingUp && "animate-spin")}
        />

        {isBackingUp ? "Syncing..." : "Sync"}
      </Button>
    </div>
  );
};
