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
    <div className="h-screen overflow-hidden flex flex-col bg-background">
      <TopBar />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar />
        <main className="shop-table-container flex-1 min-w-0 overflow-y-auto">
          <div className="px-4 md:px-8 lg:px-10 pt-6 md:pt-8 pb-0 max-w-[1600px] mx-auto animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-5 mb-6 border-b border-border relative">
              <div>
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-sm text-muted-foreground mt-1.5 max-w-xl">
                    {subtitle}
                  </p>
                )}
              </div>
              {actions && <div className="flex gap-2">{actions}</div>}
              <span className="absolute -bottom-px left-0 w-28 h-[3px] bg-primary rounded-full shadow-[0_0_12px_2px_hsl(var(--primary)/0.4)]" />
            </div>
            {children}
          </div>
        </main>
      </div>
      <MobileNav />
    </div>
  );
};
