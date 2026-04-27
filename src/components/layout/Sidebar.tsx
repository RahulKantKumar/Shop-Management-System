import { NavLink } from "react-router-dom";
import { Home, Receipt, Package } from "lucide-react";
import logo from "@/assets/logo.png";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/billing", label: "Billing", icon: Receipt },
  { to: "/inventory", label: "Inventory", icon: Package },
];

export const Sidebar = () => {
  return (
    <aside className="hidden md:flex flex-col w-[88px] lg:w-[240px] gradient-sidebar border-r border-sidebar-border shrink-0">
      <div className="h-20 flex items-center justify-center lg:justify-start lg:px-6 gap-3 border-b border-sidebar-border">
        <img
          src={logo}
          alt="Dev Electricals"
          width={36}
          height={36}
          className="w-9 h-9 object-contain drop-shadow-[0_0_12px_hsl(var(--primary)/0.45)]"
        />
        <div className="hidden lg:block">
          <p className="text-[11px] uppercase tracking-[0.18em] text-sidebar-foreground/60 font-medium">
            Powered by
          </p>
          <p className="text-sm font-bold text-sidebar-foreground -mt-0.5">
            Dev Electricals
          </p>
        </div>
      </div>

      <nav className="flex-1 p-3 lg:p-4 space-y-1.5">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 px-3 lg:px-4 py-3 rounded-xl text-sm font-medium transition-smooth relative overflow-hidden",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-glow"
                  : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-7 w-1 rounded-r-full bg-primary" />
                )}
                <Icon
                  className={cn(
                    "w-5 h-5 shrink-0 transition-smooth",
                    isActive && "scale-110"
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
        <div className="rounded-xl p-3 bg-sidebar-accent/40">
          <p className="text-[11px] uppercase tracking-wider text-sidebar-foreground/60">
            Shop
          </p>
          <p className="text-sm font-semibold text-sidebar-foreground mt-0.5">
            Main Branch
          </p>
        </div>
      </div>
    </aside>
  );
};
