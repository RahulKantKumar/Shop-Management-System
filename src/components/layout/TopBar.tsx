import { Bell, Search, Zap } from "lucide-react";
import logo from "@/assets/logo.png";

export const TopBar = () => {
  return (
    <header className="h-20 shrink-0 gradient-header border-b border-primary/30 shadow-elegant relative z-30">
      <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent" />
      <div className="h-full px-4 md:px-8 flex items-center justify-between gap-4 relative">
        <div className="flex items-center gap-3">
          <img
            src={logo}
            alt="Dev Electricals"
            width={44}
            height={44}
            className="w-12 h-12 md:w-16 md:h-16 object-contain drop-shadow-[0_0_12px_hsl(var(--primary)/0.35)]"
          />
        </div>

        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center pointer-events-none">
          <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-primary tracking-tight font-[Space_Grotesk] drop-shadow-[0_0_12px_hsl(var(--primary)/0.25)] whitespace-nowrap">
            DEV ELECTRICALS
          </h1>
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.16em] sm:tracking-[0.22em] text-white/70 -mt-0.5 whitespace-nowrap">
            Billing & Inventory Suite
          </p>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          {/* <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-full bg-white/10 border border-white/15 text-white/85 shadow-[inset_0_1px_0_hsl(0_0%_100%/0.08)]">
            <Search className="w-4 h-4" />
            <input
              placeholder="Search products, bills..."
              className="bg-transparent outline-none text-sm text-white placeholder:text-white/45 w-56"
            />
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-primary/15 border border-primary/25 text-primary">
              Ctrl K
            </kbd>
          </div> */}

          <button className="relative w-10 h-10 rounded-full bg-white/10 border border-white/15 text-white/85 hover:text-primary hover:border-primary/45 hover:bg-primary/10 transition-smooth flex items-center justify-center">
            <Bell className="w-4 h-4" />
            <span className="absolute top-2 right-2.5 w-1.5 h-1.5 rounded-full bg-primary" />
          </button>

          <div className="flex items-center gap-2 pl-2 md:pl-3 md:border-l border-white/10">
            <div className="w-9 h-9 rounded-full gradient-primary flex items-center justify-center font-bold text-primary-foreground shadow-glow">
              <Zap className="w-4 h-4" strokeWidth={2.5} />
            </div>
            <div className="hidden md:block">
              <p className="text-xs text-white/65 leading-none">Operator</p>
              <p className="text-sm font-semibold text-white leading-tight mt-0.5">
                Admin
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
