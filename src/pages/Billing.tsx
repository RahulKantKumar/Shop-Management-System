import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useStore, BillItem } from "@/store/useStore";
import { Plus, Printer, Trash2, Receipt, User, Phone, Package2, Hash } from "lucide-react";
import { toast } from "sonner";

const Billing = () => {
  const inventory = useStore((state) => state.inventory);
  const recordBill = useStore((state) => state.recordBill);
  const consumeStock = useStore((state) => state.consumeStock);
  const [customer, setCustomer] = useState("");
  const [mobile, setMobile] = useState("");
  const [productName, setProductName] = useState("");
  const [productIndex, setProductIndex] = useState("");
  const [qty, setQty] = useState("");
  const [discount, setDiscount] = useState("");
  const [items, setItems] = useState<BillItem[]>([]);

  const matched = useMemo(() => {
    if (productIndex.trim()) {
      return inventory.find((i) => i.id.toLowerCase() === productIndex.trim().toLowerCase());
    }
    if (productName.trim()) {
      return inventory.find((i) =>
        i.name.toLowerCase().includes(productName.trim().toLowerCase())
      );
    }
    return undefined;
  }, [inventory, productName, productIndex]);

  const subtotal = items.reduce((s, i) => s + i.rate * i.qty, 0);
  const discountPct = Math.max(0, Math.min(100, Number(discount) || 0));
  const discountAmt = (subtotal * discountPct) / 100;
  const total = subtotal - discountAmt;

  const addItem = () => {
    if (!matched)
      return toast.error("No matching product. Try the Product Index.");
    const q = Number(qty);
    if (!q || q <= 0) return toast.error("Enter a valid quantity.");
    const existingQty = items.find((p) => p.id === matched.id)?.qty ?? 0;
    if (q + existingQty > matched.quantity)
      return toast.error(`Only ${matched.quantity} in stock.`);

    setItems((prev) => {
      const existing = prev.find((p) => p.id === matched.id);
      if (existing) {
        return prev.map((p) =>
          p.id === matched.id ? { ...p, qty: p.qty + q } : p,
        );
      }
      return [
        ...prev,
        {
          id: matched.id,
          name: matched.name,
          rate: matched.billingRate,
          qty: q,
        },
      ];
    });
    setProductName("");
    setProductIndex("");
    setQty("");
    toast.success(`Added ${matched.name}`);
  };

  const removeItem = (id: string) =>
    setItems((p) => p.filter((i) => i.id !== id));

  const printBill = () => {
    if (!items.length) return toast.error("Add items to the bill first.");
    if (!customer.trim()) return toast.error("Enter customer name.");
    items.forEach((i) => consumeStock(i.id, i.qty));
    recordBill({ customer, total });
    toast.success("Bill recorded. Opening print preview…");
    setTimeout(() => window.print(), 200);
    setItems([]);
    setCustomer("");
    setMobile("");
    setDiscount("");
  };

  const rows = [ ...items, ...Array.from({ length: Math.max(0, 8 - items.length) }),];

  return (
    <AppShell
      title="Billing"
      subtitle="Generate a customer bill — pull items straight from inventory."
      actions={
        <Button
          variant="outline"
          className="rounded-full"
          onClick={() => setItems([])}
        >
          <Trash2 className="w-4 h-4 mr-2" /> Clear
        </Button>
      }
    >
      {/* Customer + product capture */}
      <section className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-card border border-border shadow-card p-5 md:p-6 gradient-surface">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-8 h-8 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
              <User className="w-4 h-4" />
            </span>
            <h3 className="font-semibold">Customer Details</h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Customer Name" icon={<User className="w-4 h-4" />}>
              <Input
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="e.g. Rohan Sharma"
              />
            </Field>
            <Field label="Mobile Number" icon={<Phone className="w-4 h-4" />}>
              <Input
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="Enter mobile number"
                inputMode="numeric"
              />
            </Field>
          </div>
        </div>

        <div className="rounded-xl bg-card border border-border shadow-card p-3 md:p-4 gradient-surface">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
              <Package2 className="w-4 h-4" />
            </span>
            <h3 className="font-semibold">Add Product</h3>
          </div>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Product Name"
                icon={<Package2 className="w-4 h-4" />}
              >
                <Input
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Search by name"
                  list="product-names"
                />
                <datalist id="product-names">
                  {inventory.map((i) => (
                    <option key={i.id} value={i.name} />
                  ))}
                </datalist>
              </Field>
              <Field label="Product Index" icon={<Hash className="w-4 h-4" />}>
                <Input
                  value={productIndex}
                  onChange={(e) => setProductIndex(e.target.value)}
                  placeholder="e.g. DE-001"
                />
              </Field>
            </div>

            <div className="grid sm:grid-cols-[1fr_auto] gap-4 items-end">
              <Field label="Quantity">
                <Input
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="0"
                  inputMode="numeric"
                />
              </Field>
              <Button
                onClick={addItem}
                className="h-11 rounded-full px-6 shadow-glow gradient-primary text-primary-foreground hover:opacity-95"
              >
                <Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>

            {matched && (
              <div className="text-xs flex items-center justify-between rounded-lg bg-accent text-accent-foreground px-3 py-2">
                <span className="font-medium truncate">{matched.name}</span>
                <span>
                  ₹{matched.billingRate} · {matched.quantity} in stock
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Items table */}
      <section className="mt-6 rounded-2xl bg-card border border-border shadow-card overflow-hidden">
        <div className="flex items-center justify-between px-5 md:px-6 py-4 border-b border-border bg-secondary/[0.02]">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-primary" />
            <h3 className="font-semibold">Bill Items</h3>
          </div>
          <span className="text-xs text-muted-foreground">
            {items.length} item{items.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="overflow-x-auto max-h-[60vh] md:max-h-[55vh] overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-primary text-primary-foreground">
                <th className="text-left font-semibold px-4 py-1.5 w-24">
                  S. No.
                </th>
                <th className="text-left font-semibold px-4 py-1.5">Item</th>
                <th className="text-right font-semibold px-4 py-1.5 w-28">
                  Rate
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-20">
                  Qty
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-32">
                  Amount
                </th>
                <th className="w-12"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const item = row as BillItem | undefined;
                return (
                  <tr
                    key={item?.id ?? `empty-${idx}`}
                    className="border-b border-border last:border-0 hover:bg-accent/30 transition-smooth"
                  >
                    <td className="px-4 py-1.5 text-muted-foreground tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-1.5 font-medium">
                      {item?.name ?? (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums">
                      {item ? `₹${item.rate.toFixed(2)}` : ""}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums">
                      {item ? item.qty : ""}
                    </td>
                    <td className="px-4 py-1.5 text-right font-semibold tabular-nums">
                      {item ? `₹${(item.rate * item.qty).toFixed(2)}` : ""}
                    </td>
                    <td className="px-2 py-1.5">
                      {item && (
                        <button
                          aria-label="Remove"
                          onClick={() => removeItem(item.id)}
                          className="w-7 h-7 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-smooth flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Totals */}
      <section className="mt-6 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        {/* DISCOUNT */}
        <div className="w-full xl:w-auto rounded-xl bg-card border border-border shadow-card px-4 sm:px-5 py-3 flex flex-wrap items-center gap-3">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            Discount (%)
          </Label>

          <Input
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            placeholder="0"
            inputMode="numeric"
            className="w-20 h-9 text-sm"
          />

          <span className="text-sm text-muted-foreground whitespace-nowrap">
            − ₹{discountAmt.toFixed(2)}
          </span>
        </div>

        {/* RIGHT SIDE (COMPACT TOTAL CARD) */}
        <div className="w-full xl:w-auto rounded-xl bg-secondary text-secondary-foreground px-4 sm:px-5 py-3 shadow-elegant relative overflow-hidden">
          <div className="absolute -top-6 -right-6 w-24 h-24 bg-primary/20 blur-2xl rounded-full" />

          <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 xl:gap-8">
            {/* NUMBERS */}
            <div className="grid grid-cols-2 gap-4 sm:flex sm:items-center sm:gap-7 flex-1 min-w-0">
              <div className="min-w-0 sm:min-w-[140px]">
                <p className="text-xs uppercase opacity-70">Subtotal</p>
                <p className="text-base font-semibold tabular-nums whitespace-nowrap">
                  ₹{subtotal.toFixed(2)}
                </p>
              </div>

              <div className="min-w-0 sm:min-w-[160px]">
                <p className="text-xs uppercase opacity-70">Total</p>
                <p className="text-xl font-bold text-primary tabular-nums font-[Space_Grotesk] whitespace-nowrap leading-none">
                  ₹{total.toFixed(2)}
                </p>
              </div>
            </div>

            {/* BUTTON */}
            <Button
              onClick={printBill}
              className="w-full sm:w-auto shrink-0 h-10 px-5 rounded-full gradient-primary text-primary-foreground hover:opacity-95 shadow-glow text-base font-semibold whitespace-nowrap"
            >
              <Printer className="w-4 h-4 mr-2" /> Print
            </Button>
          </div>
        </div>
      </section>
    </AppShell>
  );
};

const Field = ({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div>
    <Label className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
      {icon}
      {label}
    </Label>
    <div className="mt-1.5">{children}</div>
  </div>
);

export default Billing;
