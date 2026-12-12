import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Search,
  Package,
  TrendingUp,
  AlertTriangle,
  Boxes,
  Eye,
  EyeOff,
  Pencil,
  Save,
  X,
  Trash2,
  RotateCcw,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { addInventoryItem, deleteInventoryItem, getInventory, getInventoryMetricsHistory, inventoryMetricsQueryKey, inventoryQueryKey, updateInventoryItem, type InventoryMetricsHistory } from "@/services/inventory";
import type { InventoryItem } from "@/database/types";
import { useStore } from "@/store/useStore";

const integerInputRegex = /^\d*$/;
const decimalInputRegex = /^\d*\.?\d*$/;

const Inventory = () => {
  const { data: inventoryData = [] } = useQuery({
    queryKey: inventoryQueryKey,
    queryFn: getInventory,
    staleTime: 0,
    retry: 5,
    retryDelay: 1000,
    refetchOnWindowFocus: true,
  });
  const { data: metricsHistory } = useQuery<InventoryMetricsHistory>({
    queryKey: inventoryMetricsQueryKey,
    queryFn: getInventoryMetricsHistory,
    staleTime: 0,
    retry: 5,
    retryDelay: 1000,
    refetchOnWindowFocus: true,
  });
  const inventory = useMemo(() => inventoryData, [inventoryData]);
  const inventoryDraft = useStore((state) => state.inventoryDraft);
  const setInventoryDraft = useStore((state) => state.setInventoryDraft);
  const [showStats, setShowStats] = useState(false);
  const [errors, setErrors] = useState<{
    productName?: boolean;
    productId?: boolean;
    quantity?: boolean;
    restockQuantity?: boolean;
    inventoryRate?: boolean;
    billingRate?: boolean;
    gstRate?: boolean;
  }>({});
  const {
    productId,
    productName,
    inventoryRate,
    billingRate,
    gstRate,
    quantity,
    restockQuantity,
    search,
    editingId,
  } = inventoryDraft;

  const totalSkus = inventory.length;
  const totalUnits = inventory.reduce((s, i) => s + i.quantity, 0);
  const lowStock = inventory.filter(
    (i) => i.quantity <= i.restockQuantity
  ).length;
  const inventoryValue = inventory.reduce(
    (s, i) => s + i.inventoryRate * i.quantity,
    0
  );
  const previousMonth = metricsHistory?.previousMonth;
  const history = metricsHistory?.recentHistory ?? [];
  const monthOverMonthChange = (current: number, previous?: number) => {
    if (previous === undefined) return 0;
    if (previous === 0) return current === 0 ? 0 : null;
    return ((current - previous) / Math.abs(previous)) * 100;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter(
      (i) => i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q)
    );
  }, [inventory, search]);

  const isEditing = editingId !== null;

  const clearForm = () => {
    setInventoryDraft({
      productId: "",
      productName: "",
      inventoryRate: "",
      billingRate: "",
      gstRate: "",
      quantity: "",
      restockQuantity: "",
      editingId: null,
    });
    setErrors({});
  };

  const editItem = (item: InventoryItem) => {
    setInventoryDraft({
      editingId: item.id,
      productId: item.id,
      productName: item.name,
      inventoryRate: String(item.inventoryRate),
      billingRate: String(item.billingRate),
      gstRate: String(item.gstRate),
      quantity: String(item.quantity),
      restockQuantity: String(item.restockQuantity),
    });
    setErrors({});
  };

  const deleteEditingItem = async () => {
    if (!editingId) return;

    try {
      await deleteInventoryItem(editingId);
      toast.success("Product deleted");
      clearForm();
    } catch (error) {
      console.error(error);
      toast.error("Could not delete inventory item.");
    }
  };

  const submit = async () => {
    let hasError = false;
    const newErrors: typeof errors = {};

    if (!productName.trim()) {
      newErrors.productName = true;
      hasError = true;
    }
    if (!productId.trim()) {
      newErrors.productId = true;
      hasError = true;
    }
    if (!quantity.trim()) {
      newErrors.quantity = true;
      hasError = true;
    }
    if (!restockQuantity.trim()) {
      newErrors.restockQuantity = true;
      hasError = true;
    }
    if (!inventoryRate.trim()) {
      newErrors.inventoryRate = true;
      hasError = true;
    }
    if (!billingRate.trim()) {
      newErrors.billingRate = true;
      hasError = true;
    }
    if (!gstRate.trim()) {
      newErrors.gstRate = true;
      hasError = true;
    }

    if (hasError) {
      setErrors((prev) => ({ ...prev, ...newErrors }));
      if (!productName.trim()) return toast.error("Product name is required.");
      if (!productId.trim()) return toast.error("Product ID is required.");
      if (!quantity.trim()) return toast.error("Quantity is required.");
      if (!restockQuantity.trim())
        return toast.error("Restock quantity is required.");
      if (!inventoryRate.trim())
        return toast.error("Inventory rate is required.");
      if (!billingRate.trim()) return toast.error("Billing rate is required.");
      if (!gstRate.trim()) return toast.error("GST rate is required.");
      return;
    }

    const ir = Number(inventoryRate);
    const br = Number(billingRate);
    const gst = Number(gstRate);
    const qty = Number(quantity);
    const restockQty = Number(restockQuantity);

    if (!Number.isFinite(qty) || qty < 0 || (!isEditing && qty <= 0)) {
      newErrors.quantity = true;
      hasError = true;
    }
    if (!Number.isFinite(restockQty) || restockQty < 0) {
      newErrors.restockQuantity = true;
      hasError = true;
    }
    if (!Number.isFinite(ir) || ir <= 0) {
      newErrors.inventoryRate = true;
      hasError = true;
    }
    if (!Number.isFinite(br) || br <= 0) {
      newErrors.billingRate = true;
      hasError = true;
    }
    if (!Number.isFinite(br) || br < ir) {
      newErrors.billingRate = true;
      hasError = true;
    }
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
      newErrors.gstRate = true;
      hasError = true;
    }

    if (hasError) {
      setErrors((prev) => ({ ...prev, ...newErrors }));
      if (!Number.isFinite(qty) || qty < 0 || (!isEditing && qty <= 0)) {
        return toast.error("Enter a valid quantity.");
      }
      if (!Number.isFinite(restockQty) || restockQty < 0) {
        return toast.error("Enter a valid restock quantity.");
      }
      if (!Number.isFinite(ir) || ir <= 0) {
        return toast.error("Enter a valid inventory rate.");
      }
      if (!Number.isFinite(br) || br <= 0) {
        return toast.error("Enter a valid selling price.");
      }
      if (br < ir) {
        return toast.error(
          "Selling price must be equal to or greater than inventory rate."
        );
      }
      if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
        return toast.error("Enter a valid GST rate between 0 and 100.");
      }
      return;
    }

    const item = {
      id: productId.trim(),
      name: productName.trim(),
      inventoryRate: ir,
      billingRate: br,
      gstRate: gst,
      quantity: qty,
      restockQuantity: restockQty,
    };

    try {
      if (isEditing) {
        await updateInventoryItem(item, editingId);
        toast.success("Product updated");
      } else {
        await addInventoryItem(item);
        toast.success("Inventory updated");
      }

      clearForm();
    } catch (error) {
      if (error instanceof Error && error.message === "DUPLICATE_PRODUCT_ID") {
        toast.error("A product with this ID already exists.");
        setErrors((prev) => ({ ...prev, productId: true }));
        return;
      }

      console.error(error);
      toast.error("Could not save inventory item.");
    }
  };

  return (
    <AppShell
      title="Inventory"
      subtitle="Manage stock, costs and billing rates for every product."
      actions={
        <Button
          type="button"
          variant="outline"
          onClick={() => setShowStats((visible) => !visible)}
          aria-pressed={showStats}
          className="h-10 rounded-full px-4 border-border bg-white/10 text-foreground hover:bg-primary/20 hover:text-foreground"
        >
          {showStats ? (
            <EyeOff className="w-4 h-4 mr-2" />
          ) : (
            <Eye className="w-4 h-4 mr-2" />
          )}
          {showStats ? "Hide Stats" : "Show Stats"}
        </Button>
      }
    >
      {/* Stats */}
      {showStats && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 md:gap-5 mb-4 md:mb-6">
          <Stat
            label="SKUs"
            value={totalSkus.toString()}
            detail="Products in catalog"
            change={monthOverMonthChange(totalSkus, previousMonth?.totalSkus)}
            history={history.map((snapshot) => snapshot.totalSkus)}
            icon={<Boxes className="w-4 h-4" />}
          />
          <Stat
            label="Units in stock"
            value={totalUnits.toLocaleString("en-IN")}
            detail="Available across products"
            change={monthOverMonthChange(totalUnits, previousMonth?.totalUnits)}
            history={history.map((snapshot) => snapshot.totalUnits)}
            icon={<Package className="w-4 h-4" />}
          />
          <Stat
            label="Low stock"
            value={lowStock.toString()}
            detail="At or below restock level"
            change={monthOverMonthChange(lowStock, previousMonth?.lowStock)}
            history={history.map((snapshot) => snapshot.lowStock)}
            accent={lowStock > 0 ? "warn" : "primary"}
            icon={<AlertTriangle className="w-4 h-4" />}
          />
          <Stat
            label="Inventory value"
            detail="At current inventory rates"
            change={monthOverMonthChange(inventoryValue, previousMonth?.inventoryValue)}
            history={history.map((snapshot) => snapshot.inventoryValue)}
            value={`₹${inventoryValue.toLocaleString("en-IN")}`}
            accent="value"
            icon={<TrendingUp className="w-4 h-4" strokeWidth={2.6} />}
          />
        </section>
      )}

      {/* Add / Edit form */}
      <section className="rounded-xl bg-card border border-border shadow-card p-2.5 sm:p-3 md:p-4 gradient-surface">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-100 to-primary/20 text-amber-700 ring-1 ring-primary/10">
              <Plus className="h-4 w-4" />
            </span>
            <h3 className="font-semibold">
              {isEditing ? "Edit Product" : "Add / Restock Product"}
            </h3>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={clearForm}
            aria-label="Clear all product fields"
            title="Clear all product fields"
            className="h-8 shrink-0 rounded-full px-3"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Clear
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-x-2 gap-y-1 sm:gap-x-2.5 sm:gap-y-1.5 lg:grid-cols-4">
          <Field label="Product Name">
            <Input
              required
              value={productName}
              onChange={(e) => {
                setInventoryDraft({ productName: e.target.value });
                if (errors.productName) {
                  setErrors((prev) => ({ ...prev, productName: false }));
                }
              }}
              placeholder="e.g. LED Bulb 9W"
              error={errors.productName}
            />
          </Field>
          <Field label="Product Id">
            <Input
              required
              value={productId}
              onChange={(e) => {
                setInventoryDraft({ productId: e.target.value });
                if (errors.productId) {
                  setErrors((prev) => ({ ...prev, productId: false }));
                }
              }}
              placeholder="Product ID"
              error={errors.productId}
            />
          </Field>
          <Field label="Quantity">
            <Input
              required
              value={quantity}
              onChange={(e) => {
                const value = e.target.value;
                if (integerInputRegex.test(value)) {
                  setInventoryDraft({ quantity: value });
                  if (errors.quantity) {
                    setErrors((prev) => ({ ...prev, quantity: false }));
                  }
                }
              }}
              placeholder="0"
              inputMode="numeric"
              error={errors.quantity}
            />
          </Field>
          <Field label="Restock Quantity">
            <Input
              required
              value={restockQuantity}
              onChange={(e) => {
                const value = e.target.value;
                if (integerInputRegex.test(value)) {
                  setInventoryDraft({ restockQuantity: value });
                  if (errors.restockQuantity) {
                    setErrors((prev) => ({ ...prev, restockQuantity: false }));
                  }
                }
              }}
              placeholder="0"
              inputMode="numeric"
              error={errors.restockQuantity}
            />
          </Field>
          <Field label="Inventory Rate (₹)">
            <Input
              required
              value={inventoryRate}
              onChange={(e) => {
                const value = e.target.value;
                if (decimalInputRegex.test(value)) {
                  setInventoryDraft({ inventoryRate: value });
                  if (errors.inventoryRate) {
                    setErrors((prev) => ({ ...prev, inventoryRate: false }));
                  }
                }
              }}
              placeholder="Cost price"
              inputMode="decimal"
              error={errors.inventoryRate}
            />
          </Field>
          <Field label="Selling Price (₹)">
            <Input
              required
              value={billingRate}
              onChange={(e) => {
                const value = e.target.value;
                if (decimalInputRegex.test(value)) {
                  setInventoryDraft({ billingRate: value });
                  if (errors.billingRate) {
                    setErrors((prev) => ({ ...prev, billingRate: false }));
                  }
                }
              }}
              placeholder="Selling price"
              inputMode="decimal"
              error={errors.billingRate}
            />
          </Field>
          <Field label="GST Rate (%)">
            <Input
              required
              value={gstRate}
              onChange={(e) => {
                const value = e.target.value;
                if (decimalInputRegex.test(value)) {
                  const parsed = Number(value);
                  if (
                    value === "" ||
                    (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100)
                  ) {
                    setInventoryDraft({ gstRate: value });
                    if (errors.gstRate) {
                      setErrors((prev) => ({ ...prev, gstRate: false }));
                    }
                  }
                }
              }}
              placeholder="e.g. 18"
              inputMode="decimal"
              error={errors.gstRate}
            />
          </Field>
          <div className="flex items-end">
            <div className="flex w-full justify-end gap-2">
              {isEditing && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={deleteEditingItem}
                  aria-label="Delete product"
                  title="Delete product"
                  className="h-[var(--control-height)] w-8 shrink-0 rounded-full px-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
              {isEditing && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearForm}
                  aria-label="Cancel editing"
                  title="Cancel"
                  className="h-[var(--control-height)] rounded-full px-2 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <X className="w-4 h-4 mr-1" /> Cancel
                </Button>
              )}
              <Button
                onClick={submit}
                aria-label={isEditing ? "Save product" : "Add product"}
                title={isEditing ? "Save" : "Add"}
                className="w-full md:w-auto h-[var(--control-height)] rounded-full px-4 gradient-primary text-primary-foreground hover:opacity-95 hover:-translate-y-0.5 hover:shadow-lg shadow-glow font-semibold active:scale-95 transition-all duration-200"
              >
                {isEditing ? (
                  <Save className="w-4 h-4 mr-1" />
                ) : (
                  <Plus className="w-4 h-4 mr-1" />
                )}
                {isEditing ? "Save" : "Add"}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Table */}
      <section className="rounded-2xl bg-card border border-border shadow-card overflow-hidden mt-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 md:px-6 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Package className="w-6 h-6 text-amber-500" />
            <h3 className="font-semibold">Stock Ledger</h3>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setInventoryDraft({ search: e.target.value })}
              placeholder="Search id or product…"
              className="pl-9 h-[25.6px]"
            />
          </div>
        </div>

        <div className="shop-table-container overflow-x-auto max-h-[60vh] md:max-h-[48vh] overflow-y-auto">
          <table className="w-full text-xs leading-none table-fixed">
            <thead>
              <tr className="bg-primary text-primary-foreground sticky top-0 z-10">
                <th className="text-left font-semibold px-4 py-1.5 w-28">ID</th>
                <th className="text-left font-semibold px-4 py-1.5">Product</th>
                <th className="text-right font-semibold px-4 py-1.5 w-36">
                  Inventory Rate (₹)
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-32">
                  Selling Price (₹)
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-28">
                  GST (%)
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-32">
                  Quantity
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-20">
                  Edit
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-muted-foreground"
                  >
                    No products match your search.
                  </td>
                </tr>
              )}
              {filtered.map((i) => {
                const low = i.quantity <= i.restockQuantity;
                const out = i.quantity === 0;
                return (
                  <tr
                    key={i.id}
                    className={cn(
                      "h-7 border-b border-border last:border-0 hover:bg-gradient-to-r hover:from-primary/5 hover:to-transparent transition-all duration-200 [&>td]:py-1",
                      editingId === i.id && "bg-gradient-to-r from-primary/15 via-primary/5 to-transparent ring-1 ring-primary/20"
                    )}
                  >
                    <td className="px-4 py-1.5 max-w-0">
                      <span className="font-mono px-2 rounded-md text-foreground/80 block truncate">
                        {i.id}
                      </span>
                    </td>
                    <td className="px-4 py-1.5 font-medium max-w-0">
                      <span className="block truncate">{i.name}</span>
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums text-muted-foreground">
                      {i.inventoryRate.toFixed(2)}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums font-semibold">
                      {i.billingRate.toFixed(2)}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums text-muted-foreground">
                      {i.gstRate.toFixed(2)}
                    </td>
                    <td className="px-4 py-1.5 text-right">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold tabular-nums hover:scale-110 transition-transform duration-200",
                          out
                            ? "bg-destructive/10 text-destructive"
                            : low
                              ? "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400"
                              : "bg-success/10 text-[hsl(var(--success))]"
                        )}
                      >
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            out
                              ? "bg-destructive"
                              : low
                                ? "bg-yellow-500"
                                : "bg-[hsl(var(--success))]"
                          )}
                        />
                        {i.quantity}
                      </span>
                    </td>
                    <td className="px-4 py-1.5 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => editItem(i)}
                        aria-label={`Edit ${i.name}`}
                        className="h-5 w-5 rounded-full text-muted-foreground hover:text-amber-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
};

const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div>
    <Label className="text-xs uppercase tracking-wider text-muted-foreground">
      {label}
    </Label>
    <div className="mt-1.5">{children}</div>
  </div>
);

const metricChangeTone = (change: number, accent?: "primary" | "warn" | "value") => {
  const roundedChange = Math.round(change);
  if (roundedChange === 0) return "text-primary";
  const improved = accent === "warn" ? roundedChange < 0 : roundedChange > 0;
  return improved ? "text-emerald-600" : "text-rose-600";
};

const metricChangeArrow = (change: number) => {
  const roundedChange = Math.round(change);
  return roundedChange < 0 ? "↓" : "↑";
};

const metricChangeBarTone = (change: number | null, accent?: "primary" | "warn" | "value") => {
  const roundedChange = Math.round(change ?? 0);
  if (roundedChange === 0) return "bg-primary";
  const improved = accent === "warn" ? roundedChange < 0 : roundedChange > 0;
  return improved ? "bg-emerald-500" : "bg-rose-500";
};

const Stat = ({
  label,
  value,
  detail,
  change,
  history,
  icon,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  change: number | null;
  history: number[];
  icon: React.ReactNode;
  accent?: "primary" | "warn" | "value";
}) => (
  <div
    className={cn(
      "group relative flex min-h-[104px] items-start gap-3 overflow-hidden rounded-xl border border-border/80 bg-card px-3.5 py-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-elegant",
      accent === "value" && "border-[#252a32] bg-[#252a32] text-white hover:border-primary/70"
    )}
  >
    <div className={cn(
      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 transition-transform duration-200 group-hover:scale-105 [&>svg]:h-[18px] [&>svg]:w-[18px]",
      accent === "warn"
        ? "bg-destructive/10 text-destructive ring-destructive/20"
        : accent === "value"
          ? "bg-background text-amber-700 ring-border/60"
          : "bg-primary/15 text-amber-700 ring-primary/20"
    )}>
      {icon}
    </div>
    <div className="min-w-0 flex-1 pt-0.5">
      <p className={cn(
        "truncate text-[9px] font-semibold uppercase tracking-[0.11em] text-muted-foreground",
        accent === "value" && "text-primary"
      )}>{label}</p>
      <p className={cn(
        "mt-1 truncate text-xl font-bold leading-none tracking-tight tabular-nums text-foreground",
        accent === "warn" && "text-destructive",
        accent === "value" && "text-white"
      )}>{value}</p>
      {change === null ? (
        <p className={cn("mt-2 truncate pr-9 text-[10px] text-muted-foreground", accent === "value" && "text-white/60")}>{detail}</p>
      ) : (
        <div className="mt-2 flex items-center gap-1 whitespace-nowrap pr-9 text-[11px] tabular-nums">
          <span className={cn(
            "font-bold",
            metricChangeTone(change, accent)
          )}>
            {metricChangeArrow(change)} {Math.abs(change).toLocaleString("en-IN", { maximumFractionDigits: 0 })}%
          </span>
          <span className={cn("text-muted-foreground", accent === "value" && "text-white/60")}>vs. last month</span>
        </div>
      )}
    </div>
    {(() => {
      const visibleHistory = history.slice(-6);
      const max = Math.max(...visibleHistory, 1);
      const missingBars = 6 - visibleHistory.length;
      return (
        <div aria-hidden="true" className="pointer-events-none absolute bottom-2.5 right-3 flex h-8 items-end gap-[3px] opacity-80">
          {Array.from({ length: missingBars }, (_, index) => (
            <span key={`${label}-placeholder-${index}`} className="w-[4px] rounded-t-full bg-muted-foreground/30" style={{ height: "4px" }} />
          ))}
          {visibleHistory.map((point, index) => (
            <span
              key={`${label}-history-${index}`}
              className={cn("w-[4px] rounded-t-full", metricChangeBarTone(change, accent))}
              style={{ height: `${Math.max(4, (point / max) * 30)}px` }}
            />
          ))}
        </div>
      );
    })()}
  </div>
);

export default Inventory;
