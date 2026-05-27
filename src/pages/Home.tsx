import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Bill } from "@/database/types";
import { useQuery } from "@tanstack/react-query";
import { getBills, billsQueryKey } from "@/services/billing";
import { getInventory, inventoryQueryKey } from "@/services/inventory";
import { Receipt, Package, ArrowUpRight, Zap, TrendingUp, Boxes } from "lucide-react";

const InvoicePDFPreview = lazy(() => import("@/components/InvoicePDFPreview"));

const Home = () => {
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const { data: inventory = [] } = useQuery({
    queryKey: inventoryQueryKey,
    queryFn: getInventory,
  });
  const { data: bills = [] } = useQuery({
    queryKey: billsQueryKey,
    queryFn: getBills,
  });
  const totalUnits = inventory.reduce((s, i) => s + i.quantity, 0);
  const inventoryValue = inventory.reduce((s, i) => s + i.inventoryRate * i.quantity, 0);
  const revenue = bills.reduce((s, b) => s + b.total, 0);

  return (
    <AppShell
      title="Welcome back"
      subtitle="Quick snapshot of your shop. Jump into Billing or Inventory."
    >
      {/* Hero card */}
      <section className="relative overflow-hidden rounded-3xl bg-secondary text-secondary-foreground p-6 md:p-10 shadow-elegant">
        <div className="absolute -top-20 -right-20 w-72 h-72 bg-primary/30 blur-3xl rounded-full" />
        <div className="absolute inset-0 opacity-[0.05]"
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
              <span className="text-primary">precise billing</span> &amp; tight inventory.
            </h1>
            <p className="mt-3 text-secondary-foreground/70 max-w-xl">
              Built for Dev Electricals — a fast, focused workspace to bill customers and keep stock accurate, every day.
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
          label="Today's revenue"
          value={`₹${revenue.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`}
          hint={`${bills.length} bill${bills.length === 1 ? "" : "s"} printed`}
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
        <StatCard
          label="Units in stock"
          value={totalUnits.toLocaleString("en-IN")}
          hint="Across all products"
          icon={<Package className="w-5 h-5" />}
          to="/inventory"
        />
      </section>

      {/* Recent bills */}
      <section className="mt-6 rounded-2xl bg-card border border-border shadow-card overflow-hidden">
        <div className="px-5 md:px-6 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-primary" />
            <h3 className="font-semibold">Recent Bills</h3>
          </div>
          <Link to="/billing" className="text-xs text-primary font-semibold inline-flex items-center gap-1 hover:underline">
            New bill <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
        {bills.length === 0 ? (
          <div className="px-6 py-12 text-center text-muted-foreground text-sm">
            No bills yet. Generate your first bill to see it here.
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {bills.slice(0, 5).map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => setSelectedBill(b)}
                  className="w-full px-5 md:px-6 py-3 flex items-center justify-between text-left hover:bg-accent/30 focus-visible:bg-accent/30 focus-visible:outline-none transition-smooth"
                  aria-label={`View invoice ${b.id} for ${b.customer}`}
                >
                  <div>
                    <p className="font-medium">{b.customer}</p>
                    <p className="text-xs text-muted-foreground">
                      {b.id} · {new Date(b.date).toLocaleString()}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums">₹{b.total.toFixed(2)}</span>
                </button>
              </li>
            ))}
          </ul>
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
                <InvoicePDFPreview data={selectedBill.invoiceData} />
              </Suspense>
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-center">
                <div>
                  <p className="font-medium">Invoice preview unavailable</p>
                  <p className="mt-2 max-w-md text-sm text-muted-foreground">
                    This bill was saved before PDF invoice details were recorded.
                    New bills can be viewed here in their shared invoice format.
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
    <p className="mt-4 text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
    <p className="text-2xl md:text-3xl font-bold tabular-nums font-[Space_Grotesk] mt-1">
      {value}
    </p>
    <p className="text-xs text-muted-foreground mt-1">{hint}</p>
  </Link>
);

export default Home;
