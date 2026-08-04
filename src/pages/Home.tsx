import { lazy, Suspense, useCallback, useMemo, useState } from "react";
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
import {
  billsQueryKey,
  getBills,
  getInvoices,
  invoicesQueryKey,
} from "@/services/billing";
import { getInventory, inventoryQueryKey } from "@/services/inventory";
import {
  backupStatusQueryKey,
  backupToGoogleSheet,
  getBackupStatus,
  type BackupStatus,
} from "@/services/backup";
import { toast } from "sonner";
import {
  ReceiptText,
  ReceiptIndianRupee,
  ArrowUpRight,
  Zap,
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
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const { data: inventory = [] } = useQuery({
    queryKey: inventoryQueryKey,
    queryFn: getInventory,
  });
  const { data: bills = [] } = useQuery({
    queryKey: billsQueryKey,
    queryFn: getBills,
  });
  const { data: invoices = [] } = useQuery({
    queryKey: invoicesQueryKey,
    queryFn: getInvoices,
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

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const endOfMonth = new Date();
  // FIX 1: was setMonth(getMonth() + 1, 0) which sets day=0 of next-next month.
  // Correct: last day of current month = day 0 of next month.
  endOfMonth.setMonth(endOfMonth.getMonth() + 1, 0);
  endOfMonth.setHours(23, 59, 59, 999);

  const todaysBills = bills.filter((b) => {
    const d = new Date(b.date);
    return d >= startOfToday && d <= endOfToday;
  });

  const monthlyBills = bills.filter((b) => {
    const d = new Date(b.date);
    return d >= startOfMonth && d <= endOfMonth;
  });

  const billRevenueOf = useCallback(
    (bill: Bill) => Number(bill.invoiceData?.total ?? bill.total ?? 0),
    []
  );

  const computeBillCost = useCallback(
    (bill: Bill) => {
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
          item.inventoryRate ??
            item.cost ??
            item.unitCost ??
            invItem?.inventoryRate ??
            0
        );

        return sum + qty * unitCost;
      }, 0);
    },
    [inventory]
  );

  const revenueSum = todaysBills.reduce((s, b) => s + billRevenueOf(b), 0);
  const monthlyRevenueSum = monthlyBills.reduce(
    (s, b) => s + billRevenueOf(b),
    0
  );
  const costSum = todaysBills.reduce((s, b) => s + computeBillCost(b), 0);
  const monthlyCostSum = monthlyBills.reduce(
    (s, b) => s + computeBillCost(b),
    0
  );
  const todaysProfit = revenueSum - costSum;
  const monthlyProfit = monthlyRevenueSum - monthlyCostSum;

  const salesTrend = useMemo(() => {
    const now = new Date();

    const daily = Array.from({ length: 7 }, (_, index) => {
      const start = new Date(now);
      start.setDate(now.getDate() - (6 - index));
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 1);

      const daysAgo = 6 - index;
      const label =
        daysAgo === 0
          ? "Today"
          : daysAgo === 1
            ? "Yest."
            : start.toLocaleDateString("en-IN", { weekday: "short" });

      return { label, start, end, revenue: 0, profit: 0 };
    });

    const weekly = Array.from({ length: 6 }, (_, index) => {
      const start = new Date(now);
      start.setDate(now.getDate() - (5 - index) * 7);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(start.getDate() + 7);

      return {
        label: `W${index + 1}`,
        start,
        end,
        revenue: 0,
        profit: 0,
      };
    });

    const monthly = Array.from({ length: 6 }, (_, index) => {
      const start = new Date(
        now.getFullYear(),
        now.getMonth() - (5 - index),
        1
      );
      // FIX 2: end-of-month was off by one. day=0 of month M+1 = last day of M.
      // Original used (4 - index) which skipped a month. Correct offset is (4 - index) + 1 = (5 - index).
      const end = new Date(
        now.getFullYear(),
        now.getMonth() - (5 - index) + 1,
        0
      );
      end.setHours(23, 59, 59, 999);

      return {
        label: start.toLocaleDateString("en-IN", { month: "short" }),
        start,
        end,
        revenue: 0,
        profit: 0,
      };
    });

    bills.forEach((bill) => {
      const billDate = new Date(bill.date);
      const revenue = billRevenueOf(bill);
      const cost = computeBillCost(bill);
      const profit = revenue - cost;

      daily.forEach((bucket) => {
        if (billDate >= bucket.start && billDate < bucket.end) {
          bucket.revenue += revenue;
          bucket.profit += profit;
        }
      });

      weekly.forEach((bucket) => {
        if (billDate >= bucket.start && billDate < bucket.end) {
          bucket.revenue += revenue;
          bucket.profit += profit;
        }
      });

      monthly.forEach((bucket) => {
        if (billDate >= bucket.start && billDate <= bucket.end) {
          bucket.revenue += revenue;
          bucket.profit += profit;
        }
      });
    });

    return { daily, weekly, monthly };
  }, [bills, computeBillCost, billRevenueOf]);

  const topProducts = useMemo(() => {
    const productMap = new Map<
      string,
      {
        name: string;
        qty: number;
        revenue: number;
        margin: number;
      }
    >();

    bills.forEach((bill) => {
      const items =
        (bill as LegacyBill).invoiceData?.items ??
        (bill as LegacyBill).items ??
        [];

      items.forEach((item) => {
        const qty = Number(item.quantity ?? item.qty ?? 0);
        if (!qty) return;

        const productId = item.productId ?? item.id ?? item.sku ?? item.barcode;
        const invItem = inventory.find(
          (inv) => inv.id === productId || inv.id === String(productId)
        );
        const unitPrice = Number(item.rate ?? invItem?.billingRate ?? 0);
        const unitCost = Number(
          item.inventoryRate ??
            item.cost ??
            item.unitCost ??
            invItem?.inventoryRate ??
            0
        );
        const revenue = qty * unitPrice;
        const margin = revenue - qty * unitCost;
        const name = item.name ?? invItem?.name ?? `Item ${productId ?? ""}`;

        const existing = productMap.get(name);
        if (existing) {
          existing.qty += qty;
          existing.revenue += revenue;
          existing.margin += margin;
        } else {
          productMap.set(name, { name, qty, revenue, margin });
        }
      });
    });

    // FIX 3: slice limit was hardcoded to 4; raised to 20 to match the scrollable list UI.
    return Array.from(productMap.values())
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 20);
  }, [bills, inventory]);

  const recentBills = useMemo(() => {
    return bills;
  }, [bills]);

  const recentInvoices = useMemo(() => {
    return invoices;
  }, [invoices]);

  const visibleBills = useMemo(() => {
    const query = billSearch.trim().toLowerCase();
    const compactQuery = query.replace(/[₹,\s]/g, "");

    if (!query) {
      return recentBills.slice(0, 10);
    }

    return recentBills.filter((bill) => {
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
  }, [recentBills, billSearch]);

  const visibleInvoices = useMemo(() => {
    const query = invoiceSearch.trim().toLowerCase();
    const compactQuery = query.replace(/[₹,\s]/g, "");

    if (!query) {
      return recentInvoices.slice(0, 10);
    }

    return recentInvoices.filter((bill) => {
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
  }, [invoiceSearch, recentInvoices]);
  const isSearchingBills = billSearch.trim().length > 0;
  const isSearchingInvoices = invoiceSearch.trim().length > 0;

  return (
    <AppShell
      title="Welcome back!"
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
      {/* Business snapshot */}
      <section className="relative overflow-hidden rounded-3xl bg-secondary text-secondary-foreground p-6 md:p-7 shadow-elegant">
        <div className="absolute -top-28 -right-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-44 w-44 rounded-full bg-primary/5 blur-3xl" />

        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, hsl(var(--primary)) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="absolute inset-0 bg-gradient-to-r from-primary/[0.035] via-transparent to-transparent" />

        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary backdrop-blur-sm">
            <Zap className="h-3.5 w-3.5" />
            Business Overview
          </div>

          <h2 className="mt-4 text-3xl md:text-[2.4rem] font-bold tracking-tight leading-tight font-[Space_Grotesk]">
            Your business,
            <span className="text-primary"> at a glance.</span>
          </h2>

          <p className="mt-4 max-w-3xl text-base leading-7 text-secondary-foreground/75">
            Monitor sales, profitability and overall business performance from a
            single dashboard designed to help you make faster, smarter decisions
            every day.
          </p>

          <div className="mt-6 grid gap-3 md:grid-cols-4">
            {[
              { label: "Today's Profit", value: todaysProfit },
              { label: "Today's Sales", value: revenueSum },
              { label: "Monthly Profit", value: monthlyProfit },
              { label: "Monthly Sales", value: monthlyRevenueSum },
            ].map((stat) => (
              <div
                key={stat.label}
                className="group h-full rounded-2xl border border-white/10 border-t-primary/40 bg-white/[0.035] px-5 py-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:bg-white/[0.055] hover:shadow-lg"
              >
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-primary" />
                  <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-secondary-foreground/55">
                    {stat.label}
                  </p>
                </div>
                <p className="mt-2 text-[1.85rem] font-semibold tracking-tight leading-none">
                  ₹
                  {stat.value.toLocaleString("en-IN", {
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Analytics */}
      <section className="mt-6 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                Sales trend
              </p>
              <h3 className="mt-1 font-semibold">
                Daily, weekly & monthly performance
              </h3>
            </div>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">
              Growth insights
            </span>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {[
              {
                label: "Daily",
                revenue:
                  salesTrend.daily[salesTrend.daily.length - 1]?.revenue ?? 0,
                profit:
                  salesTrend.daily[salesTrend.daily.length - 1]?.profit ?? 0,
              },
              {
                label: "Weekly",
                revenue:
                  salesTrend.weekly[salesTrend.weekly.length - 1]?.revenue ?? 0,
                profit:
                  salesTrend.weekly[salesTrend.weekly.length - 1]?.profit ?? 0,
              },
              {
                label: "Monthly",
                revenue:
                  salesTrend.monthly[salesTrend.monthly.length - 1]?.revenue ??
                  0,
                profit:
                  salesTrend.monthly[salesTrend.monthly.length - 1]?.profit ??
                  0,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-border/70 bg-background/60 p-3"
              >
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  {item.label}
                </p>
                <p className="mt-2 text-lg font-semibold text-foreground">
                  ₹
                  {item.revenue.toLocaleString("en-IN", {
                    maximumFractionDigits: 0,
                  })}
                </p>
                <p className="text-xs text-muted-foreground">
                  Profit ₹
                  {item.profit.toLocaleString("en-IN", {
                    maximumFractionDigits: 0,
                  })}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-border/70 bg-background/60 p-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Revenue last 7 days</span>
              <span>Busy days vs slow days</span>
            </div>
            <div className="mt-3 flex h-24 items-end gap-2">
              {salesTrend.daily.map((point) => {
                const max = Math.max(
                  ...salesTrend.daily.map((item) => item.revenue),
                  1
                );
                const height = Math.max(14, (point.revenue / max) * 100);

                return (
                  <div
                    key={point.label}
                    className="flex flex-1 flex-col items-center gap-2"
                  >
                    <div
                      className="w-full rounded-t-full bg-gradient-to-t from-primary to-primary/40"
                      style={{ height: `${height}%` }}
                    />
                    <span className="text-[10px] text-muted-foreground">
                      {point.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                Top-selling products
              </p>
              <h3 className="mt-1 font-semibold">
                Best performers for planning
              </h3>
            </div>
            <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-600 shrink-0">
              Stock ready
            </span>
          </div>

          {topProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 p-4 text-sm text-muted-foreground">
              No product sales data yet. Billing activity will appear here.
            </div>
          ) : (
            // SCROLLBAR: matches shop-table-container used in the bills section below
            <div className="flex flex-col gap-1 overflow-y-auto max-h-[205px] pr-0.5 shop-table-container">
              {topProducts.map((product, index) => (
                <div
                  key={product.name}
                  className="flex items-center justify-between rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium leading-tight">
                        {product.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground leading-tight">
                        {product.qty} sold · margin ₹
                        {product.margin.toLocaleString("en-IN", {
                          maximumFractionDigits: 0,
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold leading-tight">
                      ₹
                      {product.revenue.toLocaleString("en-IN", {
                        maximumFractionDigits: 0,
                      })}
                    </p>
                    <p className="text-[10px] text-muted-foreground leading-tight">
                      revenue
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent bills */}
      <section className="mt-6 mb-6 grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl bg-card border border-border shadow-card overflow-hidden">
          <div className="px-5 md:px-6 py-4 border-b border-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 flex h-9 w-9 items-center justify-center text-primary">
                <ReceiptIndianRupee className="h-8 w-8" />
              </span>
              <div>
                <h3 className="font-semibold">Recent Bills</h3>
                <p className="text-xs text-muted-foreground">
                  {isSearchingBills
                    ? `${visibleBills.length} match${visibleBills.length === 1 ? "" : "es"} found`
                    : `Latest ${Math.min(recentBills.length, 10)} bills${recentBills.length > 5 ? ", scroll for more" : ""}`}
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
          {recentBills.length === 0 ? (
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
        </div>

        <div className="rounded-2xl bg-card border border-border shadow-card overflow-hidden">
          <div className="px-5 md:px-6 py-4 border-b border-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 flex h-9 w-9 items-center justify-center text-primary">
                <ReceiptText className="w-8 h-8" />
              </span>
              <div>
                <h3 className="font-semibold">Recent Invoices</h3>
                <p className="text-xs text-muted-foreground">
                  {isSearchingInvoices
                    ? `${visibleInvoices.length} match${visibleInvoices.length === 1 ? "" : "es"} found`
                    : `Latest ${Math.min(recentInvoices.length, 10)} invoices${recentInvoices.length > 5 ? ", scroll for more" : ""}`}
                </p>
              </div>
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={invoiceSearch}
                onChange={(event) => setInvoiceSearch(event.target.value)}
                placeholder="Search name, mobile or amount..."
                className="h-8 pl-9"
              />
            </div>
          </div>
          {recentInvoices.length === 0 ? (
            <div className="px-6 py-12 text-center text-muted-foreground text-sm">
              No invoices yet. Generate your first invoice to see it here.
            </div>
          ) : visibleInvoices.length === 0 ? (
            <div className="px-6 py-12 text-center text-muted-foreground text-sm">
              No invoices match your search.
            </div>
          ) : (
            <div className="shop-table-container max-h-[21.25rem] overflow-y-auto">
              <ul className="divide-y divide-border">
                {visibleInvoices.map((b) => {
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
        </div>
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
            <DialogTitle>Bill {selectedBill?.id}</DialogTitle>
            <DialogDescription>
              {selectedBill?.customer} · Customer bill preview
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 bg-muted/30">
            {selectedBill?.invoiceData ? (
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    Loading bill preview...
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
                  <p className="font-medium">Bill preview unavailable</p>
                  <p className="mt-2 max-w-md text-sm text-muted-foreground">
                    This bill was saved before PDF bill details were
                    recorded. New bills can be viewed here in their shared
                    bill format.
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
    className="group relative overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-card transition-spring hover:-translate-y-0.5 hover:shadow-elegant md:p-5"
  >
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
          {label}
        </p>
        <p className="mt-1 text-2xl font-bold tabular-nums font-[Space_Grotesk]">
          {value}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </div>
    </div>
    <ArrowUpRight className="absolute bottom-3 right-3 h-4 w-4 text-muted-foreground transition-spring group-hover:-translate-y-0.5 group-hover:rotate-12 group-hover:text-primary" />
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
        ? `Last synced ${new Date(status.lastBackedUpAt).toLocaleString(
            "en-IN",
            {
              dateStyle: "medium",
              timeStyle: "short",
            }
          )}`
        : "Not synced yet";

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
