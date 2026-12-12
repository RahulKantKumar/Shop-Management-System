import { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { MobileNav } from "./MobileNav";

interface AppShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export const AppShell = ({ title, subtitle, actions, children }: AppShellProps) => {
  return (
    <div className="h-screen supports-[height:100dvh]:h-dvh overflow-hidden flex bg-background">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopBar />
          <main className="shop-table-container flex-1 min-h-0 min-w-0 overflow-y-auto">
          <div className="px-3 sm:px-4 md:px-7 lg:px-8 pt-3 sm:pt-4 md:pt-7 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-6 max-w-[1600px] mx-auto animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 md:gap-4 pb-3 md:pb-5 mb-3 md:mb-5">
              <div>
                <h2 className="text-[1.35rem] sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs sm:text-sm text-muted-foreground mt-1 md:mt-1.5 max-w-xl">
                    {subtitle}
                  </p>
                )}
              </div>
              {actions && <div className="flex gap-2">{actions}</div>}
            </div>
            {children}
          </div>
          </main>
        </div>
      <MobileNav />
    </div>
  );
};
