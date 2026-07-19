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
          "flex h-11 w-full rounded-lg border border-input bg-background px-3.5 py-2.5",
          // Typography
          "text-sm font-medium text-foreground",
          // Placeholder
          "placeholder:text-muted-foreground/55 placeholder:font-normal",
          // File input reset
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
          // Focus & disabled
          "focus-visible:outline-none",
          "disabled:cursor-not-allowed disabled:opacity-40 disabled:bg-muted/40",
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
