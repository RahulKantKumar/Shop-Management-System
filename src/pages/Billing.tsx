import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ResponsiveCheckoutSummary } from "@/components/layout/ResponsiveCheckoutSummary";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { InvoicePDFData } from "@/components/InvoicePDF";
import { useStore, type BillItem } from "@/store/useStore";
import { useQuery } from "@tanstack/react-query";
import type { InventoryItem } from "@/database/types";
import { getInventory, getInventoryAvailabilityIssues, inventoryQueryKey } from "@/services/inventory";
import { billsQueryKey, getBills, saveBill } from "@/services/billing";
import {
  Plus,
  Printer,
  Trash2,
  ReceiptIndianRupee,
  User,
  Phone,
  Mail,
  MapPin,
  Package2,
  Hash,
  Package,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const Billing = () => {
  const { data: inventoryData = [] } = useQuery({
    queryKey: inventoryQueryKey,
    queryFn: getInventory,
  });
  const inventory = useMemo(() => inventoryData, [inventoryData]);
  const { data: billsData = [] } = useQuery({
    queryKey: billsQueryKey,
    queryFn: getBills,
  });
  const bills = useMemo(() => billsData, [billsData]);

  const billingDraft = useStore((state) => state.billingDraft);
  const setBillingDraft = useStore((state) => state.setBillingDraft);
  const resetBillingDraft = useStore((state) => state.resetBillingDraft);
  const lastSavedBillFingerprint = useStore(
    (state) => state.lastSavedBillFingerprint
  );
  const lastSavedBillData = useStore((state) => state.lastSavedBillData);
  const setLastSavedBill = useStore((state) => state.setLastSavedBill);
  const [isPrintingBill, setIsPrintingBill] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showIndexDropdown, setShowIndexDropdown] = useState(false);
  const [errors, setErrors] = useState<{
    customer?: boolean;
    mobile?: boolean;
    product?: boolean;
    qty?: boolean;
  }>({});
  const {
    customer,
    mobile,
    email,
    address,
    productIndex,
    qty,
    discount,
    paymentMode,
    items,
    query,
    selectedId,
  } = billingDraft;

  const selectedItem = inventory.find((i) => i.id === selectedId);

  const matched = useMemo(() => {
    if (productIndex.trim()) {
      return inventory.find(
        (i) => i.id.toLowerCase() === productIndex.trim().toLowerCase()
      );
    }

    if (query.trim()) {
      return inventory.find((i) =>
        i.name.toLowerCase().includes(query.trim().toLowerCase())
      );
    }

    return undefined;
  }, [inventory, query, productIndex]);

  const getLineBaseAmount = (item: BillItem) =>
    (item.rate * item.qty) / (1 + item.gstRate / 100);

  const grossTotal = items.reduce((sum, item) => sum + item.rate * item.qty, 0);
  const discountPct = Math.max(0, Math.min(100, Number(discount) || 0));
  const discountAmt = (grossTotal * discountPct) / 100;
  const taxableValue = Math.max(0, grossTotal - discountAmt);

  const getLineCgstAmount = (item: BillItem) =>
    (getLineBaseAmount(item) * (item.gstRate / 2)) / 100;

  const getLineSgstAmount = (item: BillItem) =>
    (getLineBaseAmount(item) * (item.gstRate / 2)) / 100;

  const cgstAmount = items.reduce(
    (sum, item) => sum + getLineCgstAmount(item),
    0
  );
  const sgstAmount = items.reduce(
    (sum, item) => sum + getLineSgstAmount(item),
    0
  );

  const total = taxableValue;

  const billFingerprint = JSON.stringify({
    customer: customer.trim(),
    mobile: mobile.trim(),
    email: email.trim(),
    address: address.trim(),
    paymentMode,
    discount,
    items,
  });
  const isReprint =
    lastSavedBillFingerprint === billFingerprint && lastSavedBillData !== null;
  const mobileInputRegex = /^[5-9]\d{0,9}$/;
  const mobileRegex = /^[5-9]\d{9}$/;
  const isExactSelected = selectedItem && query === selectedItem.name;
  const filtered = isExactSelected
    ? inventory
    : inventory.filter((item) =>
        item.name.toLowerCase().includes(query.toLowerCase())
      );
  const isExactIndexSelected = selectedItem && productIndex === selectedItem.id;
  const filteredByIndex = isExactIndexSelected
    ? inventory
    : inventory.filter((item) =>
        item.id.toLowerCase().includes(productIndex.trim().toLowerCase())
      );

  const resetForm = () => {
    resetBillingDraft();
    setErrors({});
  };

  const addItem = () => {
    let hasError = false;
    const newErrors: typeof errors = {};

    if (!matched) {
      toast.error("No matching product. Try the Product Index.");
      newErrors.product = true;
      hasError = true;
    }

    const q = Number(qty);

    if (!q || q <= 0) {
      toast.error("Enter a valid quantity.");
      newErrors.qty = true;
      hasError = true;
    } else {
      const existingQty = items.find((p) => p.id === matched?.id)?.qty ?? 0;
      if (matched && q + existingQty > matched.quantity) {
        toast.error(`Only ${matched.quantity} in stock.`);
        newErrors.qty = true;
        hasError = true;
      }
    }

    if (hasError) {
      setErrors((prev) => ({ ...prev, ...newErrors }));
      return;
    }

    setErrors((prev) => ({ ...prev, product: false, qty: false }));

    const existing = items.find((p) => p.id === matched!.id);

    const nextItems: BillItem[] = existing
      ? items.map((p) =>
          p.id === matched!.id
            ? {
                ...p,
                qty: p.qty + q,
              }
            : p
        )
      : [
          ...items,
          {
            id: matched!.id,
            name: matched!.name,
            rate: matched!.billingRate,
            gstRate: matched!.gstRate,
            qty: q,
          },
        ];

    setBillingDraft({
      items: nextItems,
      query: "",
      productIndex: "",
      qty: "",
      selectedId: null,
    });
  };

  const removeItem = (id: string) =>
    setBillingDraft({
      items: items.filter((i) => i.id !== id),
    });

  const printBill = async () => {
    let hasError = false;
    const newErrors: typeof errors = {};

    if (!items.length) {
      toast.error("Add items to the bill first.");
      return;
    }

    if (!customer.trim()) {
      toast.error("Enter customer name.");
      newErrors.customer = true;
      hasError = true;
    }

    if (!mobileRegex.test(mobile.trim())) {
      toast.error("Enter a valid 10-digit mobile number.");
      newErrors.mobile = true;
      hasError = true;
    }

    if (hasError) {
      setErrors((prev) => ({ ...prev, ...newErrors }));
      return;
    }

    setErrors((prev) => ({ ...prev, customer: false, mobile: false }));

    let invoiceData: InvoicePDFData;

    if (isReprint && lastSavedBillData) {
      invoiceData = lastSavedBillData;
    } else {
      const invoiceId = `BIL-${String(bills.length + 1).padStart(7, "0")}`;
      const invoiceDate = new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      const invoiceTime = new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      const invoiceDateWithTime = `${invoiceDate} ${invoiceTime}`;

      invoiceData = {
        invoiceId,
        date: invoiceDateWithTime,
        customerName: customer.trim(),
        phone: mobile.trim(),
        email: email.trim(),
        address: address.trim(),
        paymentMode,
        items,
        subtotal: grossTotal,
        discountPct,
        discountAmount: discountAmt,
        taxableValue,
        cgstAmount,
        sgstAmount,
        total,
      };
    }

    let pendingPrintUrl: string | null = null;

    try {
      setIsPrintingBill(true);

      if (!isReprint) {
        const latestInventory = await getInventory();
        const inventoryIssues = getInventoryAvailabilityIssues(
          items.map((item) => ({ id: item.id, name: item.name, qty: item.qty })),
          latestInventory
        );

        if (inventoryIssues.length > 0) {
          const issueDescriptions = inventoryIssues.map((issue) =>
            issue.availableQty === null
              ? `${issue.name} (not found)`
              : `${issue.name} (need ${issue.requestedQty}, available ${issue.availableQty})`
          ).join(", ");
          toast.error(
            `Cannot print bill. Check inventory for: ${issueDescriptions}.`
          );
          return;
        }
      }

      const [{ pdf }, { default: InvoicePDF }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("@/components/InvoicePDF"),
      ]);

      const blob = await pdf(<InvoicePDF data={invoiceData} />).toBlob();
      const url = URL.createObjectURL(blob);
      pendingPrintUrl = url;

      if (!isReprint) {
        await saveBill(
          {
            id: invoiceData.invoiceId,
            customer: customer.trim(),
            email: email.trim(),
            address: address.trim(),
            total,
            date: new Date().toISOString(),
            invoiceData,
          },
          items.map((item) => ({ id: item.id, qty: item.qty }))
        );
        setLastSavedBill(billFingerprint, invoiceData);
      }

      const printFrame = document.createElement("iframe");
      printFrame.setAttribute("title", `Print bill ${invoiceData.invoiceId}`);
      printFrame.style.position = "fixed";
      printFrame.style.top = "0";
      printFrame.style.left = "0";
      printFrame.style.width = "0";
      printFrame.style.height = "0";
      printFrame.style.border = "0";
      printFrame.style.opacity = "0";
      printFrame.style.pointerEvents = "none";
      printFrame.src = url;

      printFrame.onload = () => {
        window.setTimeout(() => {
          printFrame.contentWindow?.focus();
          printFrame.contentWindow?.print();
        }, 250);
      };

      document.body.appendChild(printFrame);
      pendingPrintUrl = null;

      window.setTimeout(() => {
        printFrame.remove();
        URL.revokeObjectURL(url);
      }, 5 * 60 * 1000);

      toast.success(
        isReprint ? "Print dialog opened." : "Bill saved. Print dialog opened."
      );
    } catch (error) {
      if (pendingPrintUrl) {
        URL.revokeObjectURL(pendingPrintUrl);
      }

      console.error(error);
      if (error instanceof Error && error.message.startsWith("INVENTORY_ITEM_NOT_FOUND:")) {
        toast.error("Cannot print bill because a product was removed from inventory.");
        return;
      }
      if (error instanceof Error && error.message.startsWith("INSUFFICIENT_STOCK:")) {
        toast.error("Cannot print bill because one or more products no longer have enough stock.");
        return;
      }
      toast.error(
        isReprint
          ? "Could not print the bill."
          : "Could not print and save the bill."
      );
    } finally {
      setIsPrintingBill(false);
    }
  };

  const rows: Array<BillItem | undefined> = [
    ...items,
    ...Array.from({ length: Math.max(0, 12 - items.length) }, () => undefined),
  ];

  return (
    <AppShell
      title="Billing"
      subtitle="Generate a customer bill - pull items straight from inventory."
      actions={
        <Button variant="outline" className="rounded-full" onClick={resetForm}>
          <Trash2 className="w-4 h-4 mr-2" /> Clear
        </Button>
      }
    >
      <section className="grid lg:grid-cols-2 gap-5 items-start">
        <div className="rounded-xl bg-card border border-border shadow-card p-3 md:p-4 gradient-surface flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-100 to-primary/20 text-amber-700 ring-1 ring-primary/10 flex items-center justify-center">
              <User className="w-4 h-4" />
            </span>
            <h3 className="font-semibold">Customer Details</h3>
          </div>

          <div className="grid gap-2 sm:gap-2.5 min-[380px]:grid-cols-2">
            <Field label="Customer Name" icon={<User className="w-4 h-4" />}>
              <Input
                value={customer}
                onChange={(e) => {
                  setBillingDraft({ customer: e.target.value });
                  if (errors.customer) {
                    setErrors((prev) => ({ ...prev, customer: false }));
                  }
                }}
                placeholder="e.g. Rohan Sharma"
                error={errors.customer}
              />
            </Field>

            <Field label="Mobile Number" icon={<Phone className="w-4 h-4" />}>
              <Input
                value={mobile}
                onChange={(e) => {
                  const value = e.target.value;

                  if (mobileInputRegex.test(value) || value === "") {
                    setBillingDraft({ mobile: value });
                    if (errors.mobile) {
                      setErrors((prev) => ({ ...prev, mobile: false }));
                    }
                  }
                }}
                placeholder="10-digit mobile number"
                inputMode="numeric"
                maxLength={10}
                error={errors.mobile}
              />
            </Field>
          </div>

          <div className="mt-2.5">
            {matched ? (
              <Field
                label="Matched Product"
                icon={<Package2 className="w-4 h-4" />}
              >
                <MatchedProductStrip item={matched} />
              </Field>
            ) : (
              <div className="grid gap-2 sm:gap-2.5 min-[380px]:grid-cols-2">
                <Field label="Email" icon={<Mail className="w-4 h-4" />}>
                  <Input
                    value={email}
                    onChange={(e) => setBillingDraft({ email: e.target.value })}
                    placeholder="Optional email"
                    type="email"
                  />
                </Field>

                <Field label="Address" icon={<MapPin className="w-4 h-4" />}>
                  <Input
                    value={address}
                    onChange={(e) =>
                      setBillingDraft({ address: e.target.value })
                    }
                    placeholder="Optional address"
                  />
                </Field>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-card border border-border shadow-card p-3 md:p-4 gradient-surface flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-100 to-primary/20 text-amber-700 ring-1 ring-primary/10 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </span>
            <h3 className="font-semibold">Add Product</h3>
          </div>

          <div className="grid gap-2.5">
            <div className="grid gap-2 sm:gap-2.5 min-[380px]:grid-cols-2">
              <Field
                label="Product Name"
                icon={<Package2 className="w-4 h-4" />}
              >
                <div className="relative w-full">
                  <Input
                    className="w-full"
                    value={query}
                    onChange={(e) => {
                      const value = e.target.value;

                      setBillingDraft({
                        query: value,
                        selectedId: null,
                        productIndex: "",
                      });
                      setShowDropdown(true);
                      if (errors.product) {
                        setErrors((prev) => ({ ...prev, product: false }));
                      }
                    }}
                    onFocus={() => setShowDropdown(true)}
                    onClick={() => setShowDropdown(true)}
                    onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                    placeholder="Search by name"
                    error={errors.product}
                  />

                  {showDropdown && filtered.length > 0 && (
                    <div className="absolute top-full left-0 w-full z-50 bg-card border border-border border-t-0 rounded-t-sm rounded-b-lg shadow-lg max-h-48 overflow-auto scrollbar-hide">
                      {filtered.map((item) => {
                        const isSelected = item.id === selectedId;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setBillingDraft({
                                query: item.name,
                                productIndex: item.id,
                                selectedId: item.id,
                              });
                              setShowDropdown(false);
                              if (errors.product) {
                                setErrors((prev) => ({
                                  ...prev,
                                  product: false,
                                }));
                              }
                            }}
                            className={`w-full text-left px-3 py-2 text-sm cursor-pointer ${
                              isSelected
                                ? "bg-primary text-primary-foreground font-medium"
                                : "hover:bg-primary/10"
                            }`}
                          >
                            {item.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Field>

              <Field label="Product Index" icon={<Hash className="w-4 h-4" />}>
                <div className="relative w-full">
                  <Input
                    value={productIndex}
                    onChange={(e) => {
                      setBillingDraft({
                        productIndex: e.target.value,
                        selectedId: null,
                      });
                      setShowIndexDropdown(true);
                      if (errors.product) {
                        setErrors((prev) => ({ ...prev, product: false }));
                      }
                    }}
                    onFocus={() => setShowIndexDropdown(true)}
                    onClick={() => setShowIndexDropdown(true)}
                    onBlur={() =>
                      setTimeout(() => setShowIndexDropdown(false), 150)
                    }
                    placeholder="e.g. DE-001"
                    error={errors.product}
                  />

                  {showIndexDropdown && filteredByIndex.length > 0 && (
                    <div className="absolute top-full left-0 w-full z-50 bg-card border border-border border-t-0 rounded-t-sm rounded-b-lg shadow-lg max-h-48 overflow-auto scrollbar-hide">
                      {filteredByIndex.map((item) => {
                        const isSelected = item.id === selectedId;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setBillingDraft({
                                query: item.name,
                                productIndex: item.id,
                                selectedId: item.id,
                              });
                              setShowIndexDropdown(false);
                              if (errors.product) {
                                setErrors((prev) => ({
                                  ...prev,
                                  product: false,
                                }));
                              }
                            }}
                            className={`w-full text-left px-3 py-2 text-sm cursor-pointer ${
                              isSelected
                                ? "bg-primary text-primary-foreground font-medium"
                                : "hover:bg-primary/10"
                            }`}
                          >
                            {item.id}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Field>
            </div>

            <div className="grid min-[380px]:grid-cols-2 gap-2 sm:gap-2.5 items-end">
              <Field label="Quantity">
                <Input
                  className="w-full"
                  value={qty}
                  onChange={(e) => {
                    const value = e.target.value;

                    if (/^\d*$/.test(value)) {
                      setBillingDraft({ qty: value });
                      if (errors.qty) {
                        setErrors((prev) => ({ ...prev, qty: false }));
                      }
                    }
                  }}
                  placeholder="0"
                  inputMode="numeric"
                  error={errors.qty}
                />
              </Field>

              <Button
                onClick={addItem}
                style={{ zoom: 0.8 }}
                className="w-full md:w-auto md:ml-auto h-11 rounded-full px-8 gradient-primary text-primary-foreground hover:opacity-95 shadow-glow font-semibold"
              >
                <Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-2xl bg-card border border-border shadow-card overflow-hidden">
        <div className="flex items-center justify-between px-5 md:px-6 py-4 border-b border-border bg-secondary/[0.02]">
          <div className="flex items-center gap-2">
            <ReceiptIndianRupee className="w-6 h-6 text-amber-500" />
            <h3 className="font-semibold">Bill Items</h3>
          </div>
          <span className="text-xs text-muted-foreground">
            {items.length} item{items.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="shop-table-container overflow-x-auto max-h-[60vh] md:max-h-[36vh] overflow-y-auto">
          <table className="w-full text-xs leading-none whitespace-nowrap">
            <thead>
              <tr className="bg-primary text-primary-foreground">
                <th className="text-left font-semibold px-4 py-1.5 w-24">
                  Sr.
                </th>
                <th className="text-left font-semibold px-4 py-1.5">Item</th>
                <th className="text-right font-semibold px-4 py-1.5 w-28">
                  Rate (₹)
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-20">
                  Qty
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-28">
                  CGST (₹)
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-28">
                  SGST (₹)
                </th>
                <th className="text-right font-semibold px-4 py-1.5 w-32">
                  Amount (₹)
                </th>
                <th className="w-12"></th>
              </tr>
            </thead>
            <tbody className="[&_tr]:h-7 [&_td]:py-1">
              {rows.map((row, idx) => {
                const item = row;
                const lineCgst = item ? getLineCgstAmount(item) : 0;
                const lineSgst = item ? getLineSgstAmount(item) : 0;
                const lineTotal = item ? item.rate * item.qty : 0;

                return (
                  <tr
                    key={item?.id ?? `empty-${idx}`}
                    className="border-b border-border last:border-0 hover:bg-accent/30 transition-smooth"
                  >
                    <td className="px-4 py-1.5 text-muted-foreground tabular-nums">
                      {item ? idx + 1 : ""}
                    </td>
                    <td className="px-4 py-1.5 font-medium">
                      {item?.name ?? (
                        <span className="text-muted-foreground/40">-</span>
                      )}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums">
                      {item ? item.rate.toFixed(2) : ""}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums">
                      {item ? item.qty : ""}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums">
                      {item ? lineCgst.toFixed(2) : ""}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums">
                      {item ? lineSgst.toFixed(2) : ""}
                    </td>
                    <td className="px-4 py-1.5 text-right font-semibold tabular-nums">
                      {item ? lineTotal.toFixed(2) : ""}
                    </td>
                    <td className="px-2 py-1.5">
                      {item && (
                        <button
                          aria-label="Remove"
                          onClick={() => removeItem(item.id)}
                          className="w-5 h-5 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-smooth flex items-center justify-center"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-4 flex flex-col gap-2.5 md:mt-6 xl:flex-row xl:items-stretch xl:justify-between">
        <div className="md:hidden">
          <ResponsiveCheckoutSummary
            discount={discount}
            discountAmount={discountAmt}
            onDiscountChange={(value) => setBillingDraft({ discount: value })}
            paymentMode={paymentMode}
            onPaymentModeChange={(value) => setBillingDraft({ paymentMode: value })}
            grossTotal={grossTotal}
            total={total}
            actionLabel={isPrintingBill ? "Preparing..." : isReprint ? "Reprint Bill" : "Print Bill"}
            isBusy={isPrintingBill}
            onAction={printBill}
          />
        </div>

        <div className="hidden w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-3 py-2 shadow-card sm:gap-3 sm:px-4 sm:py-2.5 md:flex xl:w-auto">
          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            Discount (%)
          </Label>

          <Input
            value={discount}
            onChange={(e) => setBillingDraft({ discount: e.target.value })}
            placeholder="0"
            inputMode="numeric"
            className="h-7 w-16 px-2.5 text-xs"
          />

          <span className="text-xs text-muted-foreground whitespace-nowrap">
            − ₹{discountAmt.toFixed(2)}
          </span>

          <div className="h-8 w-px bg-border hidden sm:block" />

          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            Payment Mode
          </Label>

          <Select
            value={paymentMode}
            onValueChange={(value) => setBillingDraft({ paymentMode: value })}
          >
            <SelectTrigger className="h-7 w-24 text-xs">
              <SelectValue placeholder="UPI" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UPI">UPI</SelectItem>
              <SelectItem value="Card">Card</SelectItem>
              <SelectItem value="Cash">Cash</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="relative hidden w-full overflow-hidden rounded-xl bg-secondary px-3 py-2.5 text-secondary-foreground shadow-elegant sm:px-4 sm:py-3 md:block xl:w-auto">
          <div className="absolute -top-6 -right-6 w-24 h-24 bg-primary/20 blur-2xl rounded-full" />

          <div className="relative grid grid-cols-2 items-center gap-x-3 gap-y-2.5 sm:flex sm:gap-5 xl:gap-6">
              <div className="min-w-0 sm:min-w-[110px]">
                <p className="text-[10px] uppercase opacity-70">Total (incl. GST)</p>
                <p className="text-sm font-semibold tabular-nums whitespace-nowrap sm:text-base">
                  ₹{grossTotal.toFixed(2)}
                </p>
              </div>

              <div className="min-w-0 sm:min-w-[120px]">
                <p className="text-[10px] uppercase opacity-70">Payable</p>
                <p className="text-lg font-bold text-primary tabular-nums font-[Space_Grotesk] whitespace-nowrap leading-none sm:text-xl">
                  ₹{total.toFixed(2)}
                </p>
              </div>
            <Button
              onClick={printBill}
              disabled={isPrintingBill}
              className="h-9 w-full rounded-full gradient-primary px-4 text-sm font-semibold text-primary-foreground shadow-glow hover:opacity-95 sm:ml-auto sm:w-auto sm:shrink-0 sm:px-5 sm:text-base"
            >
              <Printer className="w-4 h-4 mr-2" />
              {isPrintingBill
                ? "Preparing..."
                : isReprint
                  ? "Reprint Bill"
                  : "Print Bill"}
            </Button>
          </div>
        </div>
      </section>
    </AppShell>
  );
};

const MatchedProductStrip = ({ item }: { item: InventoryItem }) => {
  const low = item.quantity <= item.restockQuantity;

  return (
    <div
      className={cn(
        "min-h-[var(--control-height)] text-xs flex items-center justify-between gap-3 rounded-lg px-3 py-1.5",
        low
          ? "bg-destructive/10 text-destructive"
          : "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400"
      )}
    >
      <span className="font-medium truncate">{item.name}</span>
      <span className="shrink-0">
        ₹{item.billingRate} (incl. {item.gstRate}% GST) - {item.quantity} in
        stock
      </span>
    </div>
  );
};

const Field = ({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div>
    <Label className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
      {icon}
      {label}
    </Label>
    <div className="mt-1.5">{children}</div>
  </div>
);

export default Billing;
