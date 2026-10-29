import { NavLink } from "react-router-dom";
import { Home, ReceiptIndianRupee, ReceiptText, Package, Store } from "lucide-react";
import logo from "@/assets/logo.png";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/billing", label: "Billing", icon: ReceiptIndianRupee },
  { to: "/invoice", label: "Invoicing", icon: ReceiptText },
  { to: "/inventory", label: "Inventory", icon: Package },
];

export const Sidebar = () => {
  return (
    <aside className="hidden md:flex h-full flex-col w-[88px] lg:w-[252px] gradient-sidebar border-r border-sidebar-border shrink-0">
      <div className="hidden lg:flex items-center gap-3 px-5 pt-6 mb-2">
        <img src={logo} alt="Dev Electricals" className="h-12 w-12 object-contain" />
        <div className="min-w-0">
          <p className="text-sm font-bold tracking-wide text-primary">DEV <span className="text-white">ELECTRICALS</span></p>
          <p className="mt-0.5 text-xs text-sidebar-foreground/60">Powering your space</p>
        </div>
      </div>

      <nav className="flex-1 p-4 lg:px-4 lg:py-3 space-y-2">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 px-3 lg:px-4 py-3.5 rounded-xl text-sm font-medium relative overflow-hidden transition-all duration-300",
                isActive
                  ? "bg-primary/15 text-primary shadow-sm before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-primary"
                  : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground hover:translate-x-1"
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute bottom-0 left-1 right-1 h-[1px] rounded-t-full bg-primary shadow-[0_0_12px_2px_hsl(var(--primary)/0.5)]" />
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
        <div className="rounded-xl p-3 bg-sidebar-accent/40 border border-sidebar-border flex items-center gap-3 hover:bg-sidebar-accent/60 transition-all duration-300">
          <span className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0 shadow-[0_0_12px_hsl(var(--primary)/0.15)]">
            <Store className="w-4.5 h-4.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-sidebar-foreground/60">
              Branch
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
