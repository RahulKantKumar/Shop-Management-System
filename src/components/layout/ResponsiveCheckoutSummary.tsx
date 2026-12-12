import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type PaymentMode = "UPI" | "Cash" | "Card";

interface ResponsiveCheckoutSummaryProps {
  discount: string;
  discountAmount: number;
  onDiscountChange: (value: string) => void;
  paymentMode: string;
  onPaymentModeChange: (value: PaymentMode) => void;
  grossTotal: number;
  total: number;
  actionLabel: string;
  isBusy: boolean;
  onAction: () => void;
}

const formatRupees = (value: number) =>
  `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const ResponsiveCheckoutSummary = ({
  discount,
  discountAmount,
  onDiscountChange,
  paymentMode,
  onPaymentModeChange,
  grossTotal,
  total,
  actionLabel,
  isBusy,
  onAction,
}: ResponsiveCheckoutSummaryProps) => (
  <div className="rounded-[1.35rem] bg-[#1b1c20] p-4 text-white shadow-elegant sm:p-5">
    <div className="grid grid-cols-2 gap-3">
      <div className="min-w-0">
        <label
          htmlFor="checkout-discount-mobile"
          className="mb-2 block text-[10px] font-medium uppercase tracking-wider text-white/65"
        >
          Discount (%)
        </label>
        <div className="flex items-center gap-1.5">
          <Input
            id="checkout-discount-mobile"
            value={discount}
            onChange={(event) => onDiscountChange(event.target.value)}
            placeholder="0"
            inputMode="numeric"
            className="h-9 w-[4.25rem] shrink-0 rounded-full border-white/20 bg-white/[0.08] px-3 text-sm text-white placeholder:text-white/50 focus-visible:border-primary"
          />
          <span className="truncate text-xs font-medium tabular-nums text-emerald-300">
            − {formatRupees(discountAmount)}
          </span>
        </div>
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-[10px] font-medium uppercase tracking-wider text-white/65">
          Payment mode
        </legend>
        <div className="flex h-9 items-center rounded-full bg-white/[0.08] p-0.5">
          {(["UPI", "Cash", "Card"] as const).map((mode) => {
            const selected = paymentMode === mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={selected}
                onClick={() => onPaymentModeChange(mode)}
                className={
                  "min-w-0 flex-1 rounded-full px-1 py-2 text-[11px] font-medium transition-colors " +
                  (selected
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-white/65 hover:text-white")
                }
              >
                {mode}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>

    <div className="my-4 border-t border-white/10" />

    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-white/65">Total (incl. GST)</span>
        <span className="font-medium tabular-nums">{formatRupees(grossTotal)}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-base font-semibold">Payable</span>
        <span className="text-xl font-bold tabular-nums text-primary">
          {formatRupees(total)}
        </span>
      </div>
    </div>

    <Button
      type="button"
      onClick={onAction}
      disabled={isBusy}
      className="mt-4 h-11 w-full rounded-xl gradient-primary text-sm font-semibold text-primary-foreground shadow-glow hover:opacity-95"
    >
      <Printer className="mr-1.5 h-4 w-4" />
      {actionLabel}
    </Button>
  </div>
);
