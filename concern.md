<!-- Implementation details: Architectural and financial analysis of the GST calculation discrepancy in relation to discounts on the Invoicing page. -->

# Tax Calculation Concern: GST & Discount Reconciliation

## Overview
In `src/pages/Invoice.tsx`, there is an accounting and statutory calculation discrepancy in how GST (CGST and SGST) and discounts interact when generating invoices.

---

## Current Logic in `src/pages/Invoice.tsx`

```typescript
const grossTotal = items.reduce((sum, item) => sum + item.rate * item.qty, 0);
const discountPct = Math.max(0, Math.min(100, Number(discount) || 0));
const discountAmt = (grossTotal * discountPct) / 100;
const taxableValue = Math.max(0, grossTotal - discountAmt);

const getLineBaseAmount = (item: BillItem) =>
  (item.rate * item.qty) / (1 + item.gstRate / 100);

const getLineCgstAmount = (item: BillItem) =>
  (getLineBaseAmount(item) * (item.gstRate / 2)) / 100;

const getLineSgstAmount = (item: BillItem) =>
  (getLineBaseAmount(item) * (item.gstRate / 2)) / 100;

const cgstAmount = items.reduce((sum, item) => sum + getLineCgstAmount(item), 0);
const sgstAmount = items.reduce((sum, item) => sum + getLineSgstAmount(item), 0);

const total = taxableValue;
```

---

## Identified Discrepancies

### 1. Tax Calculated on Pre-Discount Price
* `cgstAmount` and `sgstAmount` are computed from `getLineBaseAmount(item)` using the full rate `(item.rate * item.qty)` **without subtracting the discount**.
* When a discount (e.g. 10%) is applied, the final payable total decreases, but the printed tax figures remain identical to the undiscounted price.

### 2. Taxable Value Nomenclature & Semantics
* In the current code, `taxableValue` is defined as `grossTotal - discountAmt` and assigned directly to `total`.
* Because `item.rate` is inclusive of GST, `grossTotal - discountAmt` represents the **net discounted gross total (inclusive of GST)**, rather than the statutory taxable value.
* In statutory GST accounting, "Taxable Value" is the pre-tax base amount upon which tax percentages are applied, and GST is added on top:
  $$\text{Invoice Total} = \text{Taxable Value} + \text{CGST} + \text{SGST}$$
* In `src/components/InvoicePDF.tsx`, `data.taxableValue` is rendered as the `"Subtotal (Payable)"` line item, creating confusion between the statutory tax base and the customer's net payable amount.

### 3. Statutory Compliance (Section 15 of CGST Act, 2017)
* Under Indian GST law, discounts shown on the face of the invoice before or at the time of supply must reduce the taxable value of the goods.
* Tax must be levied strictly on the discounted transaction value, not on the pre-discount MRP or billing rate.

---

## Suggested Future Resolution
When updating the invoice pricing engine:
1. Deduct the discount from line-item gross amounts first.
2. Back-calculate the post-discount base taxable value:
   $$\text{Line Taxable Value} = \frac{\text{Line Rate} \times \text{Qty} \times (1 - \text{Discount}\%)}{1 + \frac{\text{GST}\%}{100}}$$
3. Compute CGST and SGST strictly on the post-discount taxable value.
4. Ensure the printed totals cleanly reconcile:
   $$\text{Gross Total} - \text{Discount} = \text{Net Taxable Base} + \text{CGST} + \text{SGST} = \text{Grand Total Payable}$$
