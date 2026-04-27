import { Bell, Search, Zap } from "lucide-react";
import logo from "@/assets/logo.png";

export const TopBar = () => {
  return (
    <header className="h-20 gradient-header border-b border-primary/30 shadow-elegant relative">
      <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent" />
      <div className="h-full px-4 md:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src={logo}
            alt="Dev Electricals"
            width={44}
            height={44}
            className="w-11 h-11 object-contain md:hidden"
          />
          <div className="hidden md:flex flex-col">
            <h1 className="text-xl md:text-2xl font-bold text-primary tracking-tight font-[Space_Grotesk]">
              DEV ELECTRICALS
            </h1>
            <p className="text-[11px] uppercase tracking-[0.22em] text-primary-foreground/60 -mt-0.5">
              Billing & Inventory Suite
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-full bg-white/5 border border-white/10 text-primary-foreground/80">
            <Search className="w-4 h-4" />
            <input
              placeholder="Search products, bills…"
              className="bg-transparent outline-none text-sm placeholder:text-primary-foreground/40 w-56"
            />
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 border border-white/10">
              ⌘K
            </kbd>
          </div>

          <button className="relative w-10 h-10 rounded-full bg-white/5 border border-white/10 text-primary-foreground/80 hover:text-primary hover:border-primary/40 transition-smooth flex items-center justify-center">
            <Bell className="w-4 h-4" />
            <span className="absolute top-2 right-2.5 w-1.5 h-1.5 rounded-full bg-primary" />
          </button>

          <div className="flex items-center gap-2 pl-2 md:pl-3 md:border-l border-white/10">
            <div className="w-9 h-9 rounded-full gradient-primary flex items-center justify-center font-bold text-primary-foreground shadow-glow">
              <Zap className="w-4 h-4" strokeWidth={2.5} />
            </div>
            <div className="hidden md:block">
              <p className="text-xs text-primary-foreground/60 leading-none">Operator</p>
              <p className="text-sm font-semibold text-primary-foreground leading-tight mt-0.5">
                Admin
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
