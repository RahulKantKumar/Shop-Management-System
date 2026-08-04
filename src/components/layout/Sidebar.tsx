import { NavLink } from "react-router-dom";
import { Home, ReceiptIndianRupee, ReceiptText, Package, Store } from "lucide-react";
import logo from "@/assets/logo.png";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/billing", label: "Billing", icon: ReceiptIndianRupee },
  { to: "/inventory", label: "Inventory", icon: Package },
  { to: "/invoice", label: "Invoicing", icon: ReceiptText },
];

export const Sidebar = () => {
  return (
    <aside className="hidden md:flex h-full flex-col w-[88px] lg:w-[240px] gradient-sidebar border-r border-sidebar-border shrink-0">

      <nav className="flex-1 p-4 lg:p-5 space-y-2">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 px-3 lg:px-4 py-3 rounded-2xl text-sm font-medium relative overflow-hidden transition-all duration-300",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[0_0_16px_2px_hsl(var(--primary)/0.2)]"
                  : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground hover:translate-x-1"
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-8 w-1.5 rounded-r-full bg-primary shadow-[0_0_12px_2px_hsl(var(--primary)/0.5)]" />
                )}
                <Icon
                  className={cn(
                    "w-5 h-5 shrink-0 transition-all duration-300",
                    isActive && "scale-110 text-primary drop-shadow-[0_0_8px_hsl(var(--primary)/0.5)]"
                  )}
                  strokeWidth={isActive ? 2.4 : 2}
                />
                <span className="hidden lg:inline">{label}</span>
                <span className="lg:hidden absolute inset-x-0 -bottom-0.5 text-[10px] text-center font-medium">
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="hidden lg:block p-4 border-t border-sidebar-border">
        <div className="rounded-2xl p-3.5 bg-sidebar-accent/40 border border-sidebar-border/50 border-t-primary/30 flex items-center gap-3 hover:bg-sidebar-accent/60 transition-all duration-300">
          <span className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0 shadow-[0_0_12px_hsl(var(--primary)/0.15)]">
            <Store className="w-4.5 h-4.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-sidebar-foreground/60">
              Shop
            </p>
            <p className="text-sm font-semibold text-sidebar-foreground mt-0.5 truncate">
              Jaganpura Branch
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
