import * as React from "react";

import { cn } from "@/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  error?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          // Layout & shape
          "flex h-[var(--control-height)] w-full rounded-lg border border-input bg-background px-3.5 py-1",
          // Typography
          "text-sm font-medium text-foreground",
          // Placeholder
          "placeholder:text-muted-foreground/70 placeholder:font-normal",
          // File input reset
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
          // Focus & disabled
          "outline-none ring-0 ring-primary/0 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:border-primary transition-[border-color,box-shadow] duration-300",
          "disabled:cursor-not-allowed disabled:opacity-40 disabled:bg-muted/40",
          error && "border-destructive focus-visible:ring-destructive/40 focus-visible:border-destructive",
          className,
        )}
        ref={ref}
        aria-invalid={error ? "true" : props["aria-invalid"]}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
