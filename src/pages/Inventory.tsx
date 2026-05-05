import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useStore } from "@/store/useStore";
import { Plus, Search, Package, TrendingUp, AlertTriangle, Boxes, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const Inventory = () => {
  const inventory = useStore((state) => state.inventory);
  const addInventoryItem = useStore((state) => state.addInventoryItem);
  const [productId, setProductId] = useState("");
  const [productName, setProductName] = useState("");
  const [inventoryRate, setInventoryRate] = useState("");
  const [billingRate, setBillingRate] = useState("");
  const [gstRate, setGstRate] = useState("");
  const [quantity, setQuantity] = useState("");
  const [restockQuantity, setRestockQuantity] = useState("");
  const [search, setSearch] = useState("");
  const [showStats, setShowStats] = useState(false);

  const totalSkus = inventory.length;
  const totalUnits = inventory.reduce((s, i) => s + i.quantity, 0);
  const lowStock = inventory.filter((i) => i.quantity <= i.restockQuantity).length;
  const inventoryValue = inventory.reduce((s, i) => s + i.inventoryRate * i.quantity, 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter(
      (i) => i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q)
    );
  }, [inventory, search]);

  const submit = () => {
    if (!productName.trim()) return toast.error("Product name is required.");
    if (!productId.trim()) return toast.error("Product ID is required.");
    if (!quantity.trim()) return toast.error("Quantity is required.");
    if (!restockQuantity.trim()) return toast.error("Restock quantity is required.");
    if (!inventoryRate.trim()) return toast.error("Inventory rate is required.");
    if (!billingRate.trim()) return toast.error("Billing rate is required.");
    if (!gstRate.trim()) return toast.error("GST rate is required.");

    const ir = Number(inventoryRate);
    const br = Number(billingRate);
    const gst = Number(gstRate);
    const qty = Number(quantity);
    const restockQty = Number(restockQuantity);
    if (!Number.isFinite(qty) || qty <= 0) return toast.error("Enter a valid quantity.");
    if (!Number.isFinite(restockQty) || restockQty < 0) {
      return toast.error("Enter a valid restock quantity.");
    }
    if (!Number.isFinite(ir) || ir <= 0) return toast.error("Enter a valid inventory rate.");
    if (!Number.isFinite(br) || br <= 0) return toast.error("Enter a valid billing rate.");
    if (!Number.isFinite(gst) || gst < 0) return toast.error("Enter a valid GST rate.");

    addInventoryItem({
      id: productId.trim(),
      name: productName.trim(),
      inventoryRate: ir,
      billingRate: br,
      gstRate: gst,
      quantity: qty,
      restockQuantity: restockQty,
    });
    toast.success("Inventory updated");
    setProductId("");
    setProductName("");
    setInventoryRate("");
    setBillingRate("");
    setGstRate("");
    setQuantity("");
    setRestockQuantity("");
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
          {showStats ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showStats ? "Stats" : "Stats"}
        </Button>
      }
    >
      {/* Stats */}
      {showStats && (
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5 mb-6">
        <Stat label="SKUs" value={totalSkus.toString()} icon={<Boxes className="w-4 h-4" />} />
        <Stat label="Units in stock" value={totalUnits.toLocaleString("en-IN")} icon={<Package className="w-4 h-4" />} />
        <Stat label="Low stock" value={lowStock.toString()} accent="warn" icon={<AlertTriangle className="w-4 h-4" />} />
        <Stat
          label="Inventory value"
          value={`₹${inventoryValue.toLocaleString("en-IN")}`}
          accent="primary"
          icon={<TrendingUp className="w-4 h-4" />}
        />
      </section>
      )}

      {/* Add form */}
      <section className="rounded-xl bg-card border border-border shadow-card p-3 md:p-4 gradient-surface pb-6 md:pb-6">
        <div className="flex items-center gap-2 ">
          <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
            <Plus className="w-4 h-4" />
          </span>
          <h3 className="font-semibold">Add / Restock Product</h3>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <Field label="Product Name">
            <Input required value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="e.g. LED Bulb 9W" />
          </Field>
          <Field label="Product Id">
            <Input required value={productId} onChange={(e) => setProductId(e.target.value)} placeholder="Product ID" />
          </Field>
          <Field label="Quantity">
            <Input required value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0" inputMode="numeric" />
          </Field>
          <Field label="Restock Quantity">
            <Input required value={restockQuantity} onChange={(e) => setRestockQuantity(e.target.value)} placeholder="0" inputMode="numeric" />
          </Field>
          <Field label="Inventory Rate (₹)">
            <Input required value={inventoryRate} onChange={(e) => setInventoryRate(e.target.value)} placeholder="Cost price" inputMode="decimal" />
          </Field>
          <Field label="Billing Rate (₹)">
            <Input required value={billingRate} onChange={(e) => setBillingRate(e.target.value)} placeholder="Selling price" inputMode="decimal" />
          </Field>
          <Field label="GST Rate (%)">
            <Input required value={gstRate} onChange={(e) => setGstRate(e.target.value)} placeholder="e.g. 18" inputMode="decimal" />
          </Field>
          <div className="flex items-end">
            <Button
              onClick={submit}
              className="w-full md:w-auto md:ml-auto h-11 rounded-full px-8 gradient-primary text-primary-foreground hover:opacity-95 shadow-glow font-semibold"
            >
              <Plus className="w-4 h-4 mr-1" /> Add
            </Button>
          </div>
        </div>
      </section>

      {/* Table */}
      <section className="rounded-2xl bg-card border border-border shadow-card overflow-hidden mt-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 md:px-6 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" />
            <h3 className="font-semibold">Stock Ledger</h3>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search id or product…"
              className="pl-9 h-8"
            />
          </div>
        </div>
        <div className="shop-table-container overflow-x-auto max-h-[60vh] md:max-h-[42vh] overflow-y-auto">
          <table className="w-full text-xs leading-none whitespace-nowrap">
            <thead>
              <tr className="bg-primary text-primary-foreground">
                <th className="text-left font-semibold px-4 py-1.5 w-28">ID</th>
                <th className="text-left font-semibold px-4 py-1.5">Product</th>
                <th className="text-right font-semibold px-4 py-1.5 w-36">Inventory Rate (₹)</th>
                <th className="text-right font-semibold px-4 py-1.5 w-32">Billing Rate (₹)</th>
                <th className="text-right font-semibold px-4 py-1.5 w-28">GST (%)</th>
                <th className="text-right font-semibold px-4 py-1.5 w-32">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                    No products match your search.
                  </td>
                </tr>
              )}
              {filtered.map((i) => {
                const low = i.quantity <= i.restockQuantity;
                const out = i.quantity === 0;
                return (
                  <tr key={i.id} className="h-7 border-b border-border last:border-0 hover:bg-accent/30 transition-smooth [&>td]:py-1">
                    <td className="px-4 py-1.5">
                      <span className="font-mono px-2 py-0.5 rounded-md bg-secondary/10 text-foreground/80">
                        {i.id}
                      </span>
                    </td>
                    <td className="px-4 py-1.5 font-medium">{i.name}</td>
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
                          "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold tabular-nums",
                          out
                            ? "bg-destructive/10 text-destructive"
                            : low
                            ? "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400"
                            : "bg-success/10 text-[hsl(var(--success))]"
                        )}
                      >
                        <span className={cn("w-1.5 h-1.5 rounded-full", out ? "bg-destructive" : low ? "bg-yellow-500" : "bg-[hsl(var(--success))]")} />
                        {i.quantity}
                      </span>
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

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>
    <div className="mt-1.5">{children}</div>
  </div>
);

const Stat = ({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  accent?: "primary" | "warn";
}) => (
  <div
    className={cn(
      "rounded-2xl p-4 md:p-5 border shadow-card transition-smooth",
      accent === "primary"
        ? "bg-secondary text-secondary-foreground border-secondary"
        : "bg-card border-border"
    )}
  >
    <div className={cn("flex items-center gap-2 text-xs uppercase tracking-wider", accent === "primary" ? "text-primary" : "text-muted-foreground")}>
      {icon}
      {label}
    </div>
    <p className={cn("mt-2 text-2xl md:text-3xl font-bold tabular-nums font-[Space_Grotesk]", accent === "warn" && "text-destructive")}>
      {value}
    </p>
  </div>
);

export default Inventory;
