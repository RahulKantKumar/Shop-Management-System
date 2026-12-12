import { NavLink } from "react-router-dom";
import { Home, ReceiptIndianRupee, ReceiptText, Package } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/billing", label: "Billing", icon: ReceiptIndianRupee },
  { to: "/invoice", label: "Invoicing", icon: ReceiptText },
  { to: "/inventory", label: "Inventory", icon: Package },
];

export const MobileNav = () => {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 gradient-sidebar border-t border-primary/30 px-1 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_-4px_hsl(220_20%_12%/0.3)]">
      <div className="grid grid-cols-4 gap-0.5">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center gap-0 py-1 rounded-lg text-[9px] sm:text-[10px] font-medium transition-all duration-300",
                isActive
                  ? "text-primary font-semibold"
                  : "text-sidebar-foreground/70 hover:text-primary"
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    "w-[18px] h-[18px] transition-all duration-300",
                    isActive && "scale-110 drop-shadow-[0_0_6px_hsl(var(--primary)/0.4)]"
                  )}
                  strokeWidth={isActive ? 2.4 : 2}
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};
