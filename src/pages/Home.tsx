// Implementation Details: Shop dashboard and analytics view for Dev Electricals.
// Displays live daily/monthly sales metrics, SVG trend graphs, top-selling products, and recent bills/invoices.
// Supports invoice-to-bill quotation conversion, cloud sync triggers, and invoice PDF preview modal.

import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  RefreshCw,
  CloudUpload,
  CloudAlert,
  Search,
  ShoppingCart,
  Coins,
  BarChart3,
  PieChart,
  FilePlus2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/useStore";

const InvoicePDFPreview = lazy(() => import("@/components/InvoicePDFPreview"));

type LegacyBillLineItem = {
  name?: string;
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
  const navigate = useNavigate();
  const setBillingDraft = useStore((state) => state.setBillingDraft);
  const resetBillingDraft = useStore((state) => state.resetBillingDraft);
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [billSearch, setBillSearch] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [checkingInvoiceId, setCheckingInvoiceId] = useState<string | null>(null);
  const [trendPeriod, setTrendPeriod] = useState<
    "daily" | "weekly" | "quarter"
  >("daily");
  const [hoveredTrendPoint, setHoveredTrendPoint] = useState<{
    x: number;
    y: number;
    value: number;
    color: string;
  } | null>(null);
  const { data: rawInventory = [] } = useQuery({
    queryKey: inventoryQueryKey,
    queryFn: getInventory,
  });
  const { data: rawBills = [] } = useQuery({
    queryKey: billsQueryKey,
    queryFn: getBills,
  });
  const { data: rawInvoices = [] } = useQuery({
    queryKey: invoicesQueryKey,
    queryFn: getInvoices,
  });
  const inventory = useMemo(
    () => (Array.isArray(rawInventory) ? rawInventory : []),
    [rawInventory]
  );
  const bills = useMemo(
    () => (Array.isArray(rawBills) ? rawBills : []),
    [rawBills]
  );
  const invoices = useMemo(
    () => (Array.isArray(rawInvoices) ? rawInvoices : []),
    [rawInvoices]
  );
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

    const weekly = Array.from({ length: 14 }, (_, index) => {
      const start = new Date(now);
      start.setDate(now.getDate() - (13 - index) * 7);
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
    const compactQuery = query.replace(/[\u20B9,\s]/g, "");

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
      const compactSearchableText = searchableText.replace(/[\u20B9,\s]/g, "");

      return (
        searchableText.includes(query) ||
        Boolean(compactQuery && compactSearchableText.includes(compactQuery))
      );
    });
  }, [recentBills, billSearch]);

  const visibleInvoices = useMemo(() => {
    const query = invoiceSearch.trim().toLowerCase();
    const compactQuery = query.replace(/[\u20B9,\s]/g, "");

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
      const compactSearchableText = searchableText.replace(/[\u20B9,\s]/g, "");

      return (
        searchableText.includes(query) ||
        Boolean(compactQuery && compactSearchableText.includes(compactQuery))
      );
    });
  }, [invoiceSearch, recentInvoices]);
  const isSearchingBills = billSearch.trim().length > 0;
  const isSearchingInvoices = invoiceSearch.trim().length > 0;
  const convertInvoiceToBill = async (invoice: Bill) => {
    const data = invoice.invoiceData;
    if (!data?.items?.length) {
      toast.error("This invoice does not have item details to convert.");
      return;
    }

    setCheckingInvoiceId(invoice.id);
    let availableItems: typeof data.items = [];
    try {
      const currentInventory = await getInventory();
      const inventoryIds = new Set(currentInventory.map((item) => item.id));
      availableItems = data.items.filter((item) => {
        const legacyItem = item as typeof item & LegacyBillLineItem;
        const productId = legacyItem.productId ?? legacyItem.id ?? legacyItem.sku ?? legacyItem.barcode;
        return Boolean(productId && inventoryIds.has(String(productId)));
      });
      const removedItems = data.items.filter((item) => !availableItems.includes(item));

      const removedNames = removedItems.map((item) => {
          const legacyItem = item as typeof item & LegacyBillLineItem;
          const productId = legacyItem.productId ?? legacyItem.id ?? legacyItem.sku ?? legacyItem.barcode;
          return legacyItem.name ?? (productId ? String(productId) : "Unknown product");
        }).join(", ");

      if (availableItems.length === 0) {
        toast.error(`Cannot create a bill; these products are no longer in inventory: ${removedNames}.`);
        return;
      }

      if (removedItems.length > 0) {
        toast.warning(`Removed products no longer in inventory: ${removedNames}.`);
      }
    } catch (error) {
      console.error(error);
      toast.error("Could not verify invoice products against current inventory.");
      return;
    } finally {
      setCheckingInvoiceId(null);
    }

    resetBillingDraft();
    setBillingDraft({
      customer: data.customerName || invoice.customer,
      mobile: data.phone || "",
      email: data.email || invoice.email || "",
      address: data.address || invoice.address || "",
      items: availableItems.map((item) => ({ ...item })),
      discount: data.discountPct ? String(data.discountPct) : "",
      paymentMode: data.paymentMode || "UPI",
      productIndex: "",
      qty: "",
      query: "",
      selectedId: null,
    });
    navigate("/billing");
  };
  const previousDay = salesTrend.daily[salesTrend.daily.length - 2];
  const previousMonth = salesTrend.monthly[salesTrend.monthly.length - 2];
  const percentChange = (current: number, previous: number) =>
    previous > 0 ? Math.round(((current - previous) / previous) * 100) : 0;
  const metricTiles = [
    {
      label: "Today's Sales",
      value: revenueSum,
      icon: ShoppingCart,
      change: percentChange(revenueSum, previousDay?.revenue ?? 0),
      period: "vs. yesterday",
      bars: salesTrend.daily.map((point) => point.revenue),
    },
    {
      label: "Today's Profit",
      value: todaysProfit,
      icon: Coins,
      change: percentChange(todaysProfit, previousDay?.profit ?? 0),
      period: "vs. yesterday",
      bars: salesTrend.daily.map((point) => point.profit),
    },
    {
      label: "Monthly Sales",
      value: monthlyRevenueSum,
      icon: BarChart3,
      change: percentChange(monthlyRevenueSum, previousMonth?.revenue ?? 0),
      period: "vs. last month",
      bars: salesTrend.monthly.map((point) => point.revenue),
    },
    {
      label: "Monthly Profit",
      value: monthlyProfit,
      icon: PieChart,
      change: percentChange(monthlyProfit, previousMonth?.profit ?? 0),
      period: "vs. last month",
      bars: salesTrend.monthly.map((point) => point.profit),
    },
  ];
  const trendPoints =
    trendPeriod === "daily"
      ? salesTrend.daily
      : trendPeriod === "weekly"
        ? salesTrend.weekly.slice(-7)
        : salesTrend.weekly.slice(-14);
  const trendMax = Math.max(...trendPoints.map((point) => point.revenue), 1);
  const yAxisIntervalCount = 5;
  const minimumChartRange = 30000;
  const targetChartRange = Math.max(minimumChartRange, trendMax);
  const rawYAxisStep = targetChartRange / yAxisIntervalCount;
  const yAxisMagnitude = 10 ** Math.floor(Math.log10(rawYAxisStep));
  const normalizedYAxisStep = rawYAxisStep / yAxisMagnitude;
  const niceStepMultipliers = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const yAxisStep =
    niceStepMultipliers.find((multiplier) => multiplier >= normalizedYAxisStep)! *
    yAxisMagnitude;
  const chartMax = Math.max(
    minimumChartRange,
    yAxisStep * yAxisIntervalCount
  );
  const yAxisTickCount = yAxisIntervalCount;
  const chartCoords = (key: "revenue" | "profit") =>
    trendPoints.map((point, index) => ({
      x: 48 + index * (640 / Math.max(1, trendPoints.length - 1)),
      y: 176 - (point[key] / chartMax) * 150,
    }));
  const linePath = (coords: { x: number; y: number }[]) =>
    coords.reduce((path, point, index) => {
      if (index === 0) return `M ${point.x} ${point.y}`;
      const previous = coords[index - 1];
      const controlX = (previous.x + point.x) / 2;
      return `${path} C ${controlX} ${previous.y}, ${controlX} ${point.y}, ${point.x} ${point.y}`;
    }, "");
  const revenueCoords = chartCoords("revenue");
  const profitCoords = chartCoords("profit");
  const revenuePath = linePath(revenueCoords);
  const profitPath = linePath(profitCoords);
  const revenueArea = `${revenuePath} L ${revenueCoords[revenueCoords.length - 1]?.x ?? 688} 176 L ${revenueCoords[0]?.x ?? 48} 176 Z`;
  const profitArea = `${profitPath} L ${profitCoords[profitCoords.length - 1]?.x ?? 688} 176 L ${profitCoords[0]?.x ?? 48} 176 Z`;

  return (
    <AppShell
      title="Welcome back!"
      subtitle="Here's a quick overview of your shop performance."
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
      <section className="relative">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metricTiles.map((stat) => {
            const maxBar = Math.max(...stat.bars, 1);
            const isPositive = stat.change >= 0;
            return (
              <div key={stat.label} className="group relative flex min-h-[104px] items-start gap-3 overflow-hidden rounded-xl border border-border/80 bg-card px-3.5 py-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-elegant">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-100 to-primary/20 text-amber-700 ring-1 ring-primary/10 transition-transform duration-200 group-hover:scale-105">
                  <stat.icon className="h-[18px] w-[18px]" strokeWidth={2.4} />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="truncate text-[9px] font-semibold uppercase tracking-[0.11em] text-muted-foreground">{stat.label}</p>
                  <p className="mt-1 text-xl font-bold leading-none tracking-tight text-foreground">{"₹"}{stat.value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</p>
                  <div className="mt-2 flex items-center gap-1 whitespace-nowrap text-[10px]">
                    <ArrowUpRight className={cn("h-3 w-3", isPositive ? "text-emerald-600" : "rotate-90 text-rose-600")} />
                    <span className={cn("font-semibold", isPositive ? "text-emerald-600" : "text-rose-600")}>{isPositive ? "+" : ""}{stat.change}%</span>
                    <span className="text-muted-foreground">{stat.period}</span>
                  </div>
                </div>
                <div aria-hidden="true" className="absolute bottom-2.5 right-3 flex h-8 items-end gap-[3px] opacity-80">
                  {stat.bars.slice(-6).map((bar, index) => <span key={`${stat.label}-${index}`} className="w-[4px] rounded-t-full bg-primary/55 transition-colors group-hover:bg-primary" style={{ height: `${Math.max(4, (bar / maxBar) * 30)}px` }} />)}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      {/* Analytics */}
      <section className="mt-6 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-card md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-amber-700"><BarChart3 className="h-5 w-5" /></span>
              <div><h3 className="text-base font-bold">Sales &amp; Profit Trend</h3><p className="mt-0.5 text-xs text-muted-foreground">Daily sales and profit for the selected period</p></div>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Select value={trendPeriod} onValueChange={(value) => setTrendPeriod(value as typeof trendPeriod)}>
                <SelectTrigger aria-label="Sales trend period" className="h-8 w-[120px] rounded-lg border-border/80 bg-background px-2.5 text-xs shadow-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="min-w-[120px] p-1">
                  <SelectItem value="daily" className="h-7 pl-2 pr-2 text-xs data-[state=checked]:bg-primary/10 data-[state=checked]:text-foreground [&>span:first-child]:hidden">Last 7 days</SelectItem>
                  <SelectItem value="weekly" className="h-7 pl-2 pr-2 text-xs data-[state=checked]:bg-primary/10 data-[state=checked]:text-foreground [&>span:first-child]:hidden">Last 7 weeks</SelectItem>
                  <SelectItem value="quarter" className="h-7 pl-2 pr-2 text-xs data-[state=checked]:bg-primary/10 data-[state=checked]:text-foreground [&>span:first-child]:hidden">Last Quarter</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex items-center gap-4 text-[10px] text-muted-foreground"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />Sales (₹)</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-600" />Profit (₹)</span></div>
            </div>
          </div>
          <div className="mt-3 overflow-hidden">
            <svg viewBox="0 0 720 205" preserveAspectRatio="none" role="img" aria-label="Daily sales and profit trend over the last seven days" className="h-[220px] w-full overflow-visible">
              <defs><linearGradient id="salesAreaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#f5b400" stopOpacity=".24" /><stop offset="100%" stopColor="#f5b400" stopOpacity=".025" /></linearGradient><linearGradient id="profitAreaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#16a34a" stopOpacity=".2" /><stop offset="100%" stopColor="#16a34a" stopOpacity=".035" /></linearGradient></defs>
              {Array.from({ length: yAxisTickCount + 1 }, (_, tick) => { const y=176-(tick/yAxisTickCount)*150; const value=yAxisStep*tick; const formatted=value>=1000?`${Number((value/1000).toFixed(1))}K`.replace('.0K','K'):`${Math.round(value)}`; return <g key={tick}><line x1="48" x2="690" y1={y} y2={y} stroke="hsl(var(--border))" strokeOpacity=".65" strokeDasharray={tick===0?undefined:"2 3"}/><text x="39" y={y+3} textAnchor="end" className="fill-muted-foreground" fontSize="10">{formatted}</text></g>; })}
              {trendPoints.map((point,index)=><line key={`grid-${point.label}`} x1={48+index*(640/Math.max(1,trendPoints.length-1))} x2={48+index*(640/Math.max(1,trendPoints.length-1))} y1="26" y2="176" stroke="hsl(var(--border))" strokeOpacity=".38"/>)}
              <path d={revenueArea} fill="url(#salesAreaFill)"/><path d={profitArea} fill="url(#profitAreaFill)"/><path d={revenuePath} fill="none" stroke="#f2a900" strokeWidth="2.4" strokeLinecap="round"/><path d={profitPath} fill="none" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round"/>
              {revenueCoords.map((point,index)=><circle key={`sales-dot-${index}`} cx={point.x} cy={point.y} r="4.5" fill="#f2a900" stroke="white" strokeWidth="1.5" className="cursor-pointer" tabIndex={0} aria-label={`Sales: ₹${trendPoints[index].revenue.toLocaleString("en-IN")}`} onMouseEnter={() => setHoveredTrendPoint({ ...point, value: trendPoints[index].revenue, color: "#f2a900" })} onMouseLeave={() => setHoveredTrendPoint(null)} onFocus={() => setHoveredTrendPoint({ ...point, value: trendPoints[index].revenue, color: "#f2a900" })} onBlur={() => setHoveredTrendPoint(null)}/>)}{profitCoords.map((point,index)=><circle key={`profit-dot-${index}`} cx={point.x} cy={point.y} r="4.5" fill="#16a34a" stroke="white" strokeWidth="1.5" className="cursor-pointer" tabIndex={0} aria-label={`Profit: ₹${trendPoints[index].profit.toLocaleString("en-IN")}`} onMouseEnter={() => setHoveredTrendPoint({ ...point, value: trendPoints[index].profit, color: "#16a34a" })} onMouseLeave={() => setHoveredTrendPoint(null)} onFocus={() => setHoveredTrendPoint({ ...point, value: trendPoints[index].profit, color: "#16a34a" })} onBlur={() => setHoveredTrendPoint(null)}/>)}
              {hoveredTrendPoint && (() => {
                const formattedValue = `₹${hoveredTrendPoint.value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
                const tooltipWidth = Math.max(28, formattedValue.length * 7 + 8);
                const tooltipX = Math.max(0, Math.min(hoveredTrendPoint.x - tooltipWidth / 2, 720 - tooltipWidth));
                const tooltipY = hoveredTrendPoint.y > 44 ? hoveredTrendPoint.y - 32 : hoveredTrendPoint.y + 12;
                return <g pointerEvents="none"><rect x={tooltipX} y={tooltipY} width={tooltipWidth} height="24" rx="6" fill="hsl(var(--card))" stroke={hoveredTrendPoint.color} strokeOpacity=".35"/><text x={tooltipX + tooltipWidth / 2} y={tooltipY + 16} textAnchor="middle" fontSize="11" fontWeight="400" fill={hoveredTrendPoint.color}>{formattedValue}</text></g>;
              })()}
            </svg>
            <div className="-mt-1 grid pl-[6.7%] pr-[2.5%] text-center" style={{ gridTemplateColumns: `repeat(${trendPoints.length}, minmax(0, 1fr))` }}>{trendPoints.map((point)=><div key={`label-${point.label}`} className="min-w-0 text-[10px] leading-4 text-muted-foreground"><span className="block whitespace-nowrap">{point.start.toLocaleDateString("en-IN",{day:"2-digit",month:"short"})}</span><span className="block">{point.start.toLocaleDateString("en-IN",{weekday:"short"})}</span></div>)}</div>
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
            <div className="flex flex-col gap-1 overflow-y-auto max-h-[256px] pr-0.5 shop-table-container">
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
              <span className="mt-0.5 flex h-9 w-9 items-center justify-center text-amber-500">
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
                className="h-6 pl-9"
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
              <span className="mt-0.5 flex h-9 w-9 items-center justify-center text-amber-500">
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
                className="h-6 pl-9"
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
                      <div className="grid min-h-[3.5rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pl-4 pr-2 py-2 transition-smooth hover:bg-primary/5 md:pl-6 md:pr-2">
                        <button
                          type="button"
                          onClick={() => setSelectedBill(b)}
                          className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-3 py-1 text-left focus-visible:outline-none"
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
                        <Button
                          type="button"
                          variant="outline"
                          disabled={!b.invoiceData?.items?.length || checkingInvoiceId !== null}
                          onClick={() => convertInvoiceToBill(b)}
                          className="group h-[22px] gap-1 rounded-md border-primary/60 bg-primary/25 px-1.5 text-[9px] font-semibold text-foreground shadow-sm transition-all duration-200 hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-45 sm:px-2"
                          aria-label={`Create a bill from invoice ${b.id}`}
                          title={
                            b.invoiceData?.items?.length
                              ? "Create a bill from this invoice"
                              : "Invoice item details are unavailable"
                          }
                        >
                          <FilePlus2 className="h-2.5 w-2.5 text-amber-800 transition-colors group-hover:text-primary-foreground" />
                          <span className="hidden sm:inline">{checkingInvoiceId === b.id ? "Checking..." : "Create bill"}</span>
                          <span className="sm:hidden">{checkingInvoiceId === b.id ? "..." : "Bill"}</span>
                        </Button>
                      </div>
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
            <DialogTitle>{selectedBill?.id}</DialogTitle>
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
                    This bill was saved before PDF bill details were recorded.
                    New bills can be viewed here in their shared bill format.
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
