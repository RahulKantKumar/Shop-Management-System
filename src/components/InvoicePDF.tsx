import {
  Document,
  Font,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { BillItem } from "@/store/useStore";
import logo from "@/assets/logo_dark.png";
import notoRegular from "@/assets/fonts/NotoSans-Regular.ttf";
import notoBold from "@/assets/fonts/NotoSans-Bold.ttf";

const MAX_ROWS = 15;
const CURRENCY_SYMBOL = "\u20B9";

Font.register({
  family: "NotoSans",
  fonts: [
    {
      src: notoRegular,
      fontWeight: "normal",
    },
    {
      src: notoBold,
      fontWeight: "bold",
    },
  ],
});

export interface InvoicePDFData {
  documentType?: "bill" | "invoice";
  invoiceId: string;
  date: string;
  customerName: string;
  phone: string;
  email?: string;
  address?: string;
  paymentMode: string;
  items: BillItem[];
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  total: number;
  showOriginalDigitalCopy?: boolean;
}

const styles = StyleSheet.create({
  page: {
    padding: 20,
    fontSize: 8.2,
    fontFamily: "NotoSans",
    color: "#000",
  },

  title: {
    fontSize: 14,
    fontWeight: "bold",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },

  sectionBox: {
    borderWidth: 1,
    borderColor: "#000",
    marginBottom: 7,
  },

  businessName: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 3,
    color: "#111827",
  },

  sectionTitle: {
    fontSize: 8.5,
    fontWeight: "bold",
    marginBottom: 3,
  },

  /* ---------- TABLE ---------- */

  tableHeader: {
    width: "100%",
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#000",
    backgroundColor: "#FFBF05",
    paddingVertical: 4,
    paddingHorizontal: 3,
    fontWeight: "bold",
  },

  headerCenter: {
    textAlign: "center",
  },

  tableRow: {
    width: "100%",
    flexDirection: "row",
    minHeight: 15,
    alignItems: "center",
  },

  cell: {
    paddingVertical: 3,
    paddingHorizontal: 5,
  },

  /* COLUMN WIDTHS */

  serial: {
    width: "6%",
    textAlign: "center",
  },

  item: {
    width: "56%",
  },

  rate: {
    width: "8%",
    textAlign: "center",
  },

  qty: {
    width: "8%",
    textAlign: "center",
  },

  gst: {
    width: "8%",
    textAlign: "center",
  },

  amount: {
    width: "14%",
    textAlign: "right",
    borderRightWidth: 0,
  },

  verticalSeparator: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: "#000",
  },

  /* ---------- TOTALS ---------- */

  totalsWrapper: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 6,
  },

  totalsBox: {
    width: "38%",
    borderWidth: 1,
    borderColor: "#000",
  },

  totalAmountWords: {
    width: "62%",
    flexDirection: "column",
    justifyContent: "flex-end",
  },

  amountWords: {
    marginTop: 7,
    fontWeight: "bold",
    fontSize: 8,
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
    paddingHorizontal: 6,
  },

  grandTotal: {
    borderTopWidth: 1,
    borderTopColor: "#000",
    marginTop: 2,
    paddingTop: 5,
    fontSize: 10,
    fontWeight: "bold",
  },

  /* ---------- FOOTER ---------- */

  footer: {
    marginTop: 32,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#000",
    paddingTop: 8,
  },

  declaration: {
    width: "60%",
    fontSize: 8,
    lineHeight: 1.6,
  },

  signatureWrap: {
    width: "28%",
    alignItems: "center",
    justifyContent: "flex-end",
  },

  signatureLine: {
    width: "100%",
    borderTopWidth: 1,
    borderTopColor: "#000",
    marginTop: 26,
  },

  signatureText: {
    marginTop: 4,
    fontSize: 8,
  },

  /* ---------- HEADER ADDITIONS ---------- */

  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
    fontSize: 8,
    color: "#374151",
  },

  copyLabel: {
    fontSize: 7.5,
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },

  invoiceHeader: {
    borderWidth: 1,
    borderColor: "#111827",
    marginBottom: 7,
  },

  brandRow: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#D1D5DB",
  },

  companyBlock: {
    width: "74%",
    paddingRight: 12,
  },

  companyTagline: {
    fontSize: 8,
    color: "#E6AC00",
    marginBottom: 7,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    fontWeight: "bold",
  },

  companyDetailText: {
    fontSize: 8,
    color: "#000",
    lineHeight: 1.55,
    marginBottom: 1,
  },

  boldText: {
    fontWeight: "bold",
  },

  logoBlock: {
    width: "26%",
    alignItems: "flex-end",
    justifyContent: "center",
  },

  logo: {
    width: 112,
    height: 82,
    objectFit: "contain",
  },

  invoiceBadge: {
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 7,
    color: "#111827",
    fontSize: 8,
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  transactionStrip: {
    flexDirection: "row",
    backgroundColor: "#F9FAFB",
  },

  transactionItem: {
    width: "25%",
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRightWidth: 1,
    borderRightColor: "#D1D5DB",
  },

  transactionItemLast: {
    borderRightWidth: 0,
  },

  transactionLabel: {
    fontSize: 6.8,
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },

  transactionValue: {
    fontSize: 8.5,
    color: "#111827",
    fontWeight: "bold",
  },
});

const numberToWords = (value: number) => {
  const units = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];

  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const toWord = (n: number): string => {
    if (n < 20) {
      return units[n];
    }

    if (n < 100) {
      return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${units[n % 10]}` : ""}`;
    }

    if (n < 1000) {
      return `${units[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${toWord(n % 100)}` : ""}`;
    }

    if (n < 100000) {
      return `${toWord(Math.floor(n / 1000))} Thousand${n % 1000 ? ` ${toWord(n % 1000)}` : ""}`;
    }

    if (n < 10000000) {
      return `${toWord(Math.floor(n / 100000))} Lakh${n % 100000 ? ` ${toWord(n % 100000)}` : ""}`;
    }

    return `${toWord(Math.floor(n / 10000000))} Crore${n % 10000000 ? ` ${toWord(n % 10000000)}` : ""}`;
  };

  const integerPart = Math.floor(value);
  const fractionalPart = Math.round((value - integerPart) * 100);
  const words = integerPart === 0 ? "Zero" : toWord(integerPart);
  const paise = fractionalPart ? ` and ${toWord(fractionalPart)} Paise` : "";

  return `${words}${paise} only`;
};

const formatCurrency = (amount: number) => `${amount.toFixed(2)}`;

const getLineTaxableAmount = (item: BillItem, discountFactor: number) =>
  item.rate * item.qty * discountFactor;

const getLineTax = (item: BillItem, discountFactor: number) => {
  const taxable = getLineTaxableAmount(item, discountFactor);
  return (taxable * (item.gstRate / 2)) / 100;
};

const pdfCopy = {
  bill: {
    copyLabel: "Original Bill",
    digitalCopyLabel: "Digital Bill",
    title: "Sales Bill",
    numberLabel: "Bill No",
    placeLabel: "Place of Sale",
    customerTitle: "Billed To:",
    itemDescription: "Item Description",
    rate: "Rate",
    qty: "Qty",
    gst: "GST %",
    amount: "Amount",
    subtotal: "Subtotal",
    taxableValue: "Taxable Value",
    netTotal: "Net Total",
    declarationLines: [
      "This is an original computer generated sales bill.",
      "Subject to local jurisdiction only.",
      "Easy replacement and return support available as per store policy.",
      "Warranty and service support apply as per manufacturer or store policy.",
    ],
  },
  invoice: {
    copyLabel: "Original Invoice",
    digitalCopyLabel: "Digital Invoice",
    title: "Tax Invoice",
    numberLabel: "Invoice No",
    placeLabel: "Supply Location",
    customerTitle: "Invoice To:",
    itemDescription: "Product Details",
    rate: "Unit Rate",
    qty: "Units",
    gst: "Tax %",
    amount: "Line Total",
    subtotal: "Goods Value",
    taxableValue: "Net Taxable",
    netTotal: "Invoice Total",
    declarationLines: [
      "Thank you for choosing Dev Electricals.",
      "This sales invoice has been generated digitally.",
      "Warranty and service support apply as per manufacturer or store policy.",
    ],
  },
} as const;

interface InvoicePDFProps {
  data: InvoicePDFData;
}

const InvoicePDF = ({ data }: InvoicePDFProps) => {
  const copy = pdfCopy[data.documentType ?? "bill"];
  const discountFactor =
    data.subtotal > 0 ? data.taxableValue / data.subtotal : 1;

  const rows = [
    ...data.items,
    ...Array.from(
      { length: Math.max(0, MAX_ROWS - data.items.length) },
      () => undefined as BillItem | undefined,
    ),
  ];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.topBar}>
          <Text style={styles.copyLabel}>
            {data.showOriginalDigitalCopy
              ? copy.digitalCopyLabel
              : copy.copyLabel}
          </Text>
          <Text style={[styles.title, styles.invoiceBadge]}>{copy.title}</Text>
        </View>

        <View style={styles.invoiceHeader}>
          <View style={styles.brandRow}>
            <View style={styles.companyBlock}>
              <Text style={styles.businessName}>DEV ELECTRICALS</Text>
              <Text style={styles.companyTagline}>
                Quality You Trust. Prices You Appreciate.
              </Text>
              <View>
                <Text style={styles.companyDetailText}>
                  <Text style={styles.boldText}>GSTIN:</Text> 10AANHD7181E1ZJ
                </Text>
                <Text style={styles.companyDetailText}>
                  <Text style={styles.boldText}>Phone:</Text> +91 9770285441
                </Text>
                <Text style={styles.companyDetailText}>
                  <Text style={styles.boldText}>Address:</Text> Dev Electricals,
                  Shahpur, Jaganpura Road, Patna, Bihar 800027
                </Text>
              </View>
            </View>

            <View style={styles.logoBlock}>
              <Image src={logo} style={styles.logo} />
            </View>
          </View>

          <View style={styles.transactionStrip}>
            <View style={styles.transactionItem}>
              <Text style={styles.transactionLabel}>{copy.numberLabel}</Text>
              <Text style={styles.transactionValue}>{data.invoiceId}</Text>
            </View>
            <View style={styles.transactionItem}>
              <Text style={styles.transactionLabel}>Date</Text>
              <Text style={styles.transactionValue}>{data.date}</Text>
            </View>
            <View style={styles.transactionItem}>
              <Text style={styles.transactionLabel}>{copy.placeLabel}</Text>
              <Text style={styles.transactionValue}>Jaganpura, Patna, Bihar</Text>
            </View>
            <View style={[styles.transactionItem, styles.transactionItemLast]}>
              <Text style={styles.transactionLabel}>Payment Mode</Text>
              <Text style={styles.transactionValue}>{data.paymentMode}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.sectionBox, { padding: 7 }]}>
          <Text style={styles.sectionTitle}>{copy.customerTitle}</Text>

          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            <View style={{ width: "50%", paddingRight: 6, paddingBottom: 4 }}>
              <Text>
                <Text style={styles.boldText}>Name:</Text> {data.customerName}
              </Text>
            </View>

            <View style={{ width: "50%", paddingLeft: 6, paddingBottom: 4 }}>
              <Text>
                <Text style={styles.boldText}>Phone:</Text> {data.phone}
              </Text>
            </View>

            <View style={{ width: "50%", paddingRight: 6 }}>
              {data.email ? (
                <Text>
                  <Text style={styles.boldText}>Email:</Text> {data.email}
                </Text>
              ) : (
                <Text style={{ color: "#6B7280" }}>Email: -</Text>
              )}
            </View>

            <View style={{ width: "50%", paddingLeft: 6 }}>
              {data.address ? (
                <Text>
                  <Text style={styles.boldText}>Address:</Text> {data.address}
                </Text>
              ) : (
                <Text style={{ color: "#6B7280" }}>Address: -</Text>
              )}
            </View>
          </View>
        </View>

        <View
          style={[
            styles.sectionBox,
            {
              padding: 0,
              position: "relative",
              overflow: "hidden",
            },
          ]}
        >
          {/* TABLE HEADER */}
          <View style={styles.tableHeader}>
            <Text style={[styles.cell, styles.serial]}>Sr.</Text>
            <Text style={[styles.cell, styles.item]}>
              {copy.itemDescription}
            </Text>
            <Text style={[styles.cell, styles.rate, styles.headerCenter]}>
              {copy.rate} ({CURRENCY_SYMBOL})
            </Text>
            <Text style={[styles.cell, styles.qty, styles.headerCenter]}>
              {copy.qty}
            </Text>
            <Text style={[styles.cell, styles.gst, styles.headerCenter]}>
              {copy.gst}
            </Text>
            <Text style={[styles.cell, styles.amount]}>
              {copy.amount} ({CURRENCY_SYMBOL})
            </Text>
          </View>

          <View style={[styles.verticalSeparator, { left: "6%" }]} />
          <View style={[styles.verticalSeparator, { left: "62%" }]} />
          <View style={[styles.verticalSeparator, { left: "70%" }]} />
          <View style={[styles.verticalSeparator, { left: "78%" }]} />
          <View style={[styles.verticalSeparator, { left: "86%" }]} />

          {rows.map((item, index) => {
            const lineTaxable = item
              ? getLineTaxableAmount(item, discountFactor)
              : 0;

            const cgst = item ? getLineTax(item, discountFactor) : 0;
            const sgst = item ? getLineTax(item, discountFactor) : 0;
            const lineTotal = item ? lineTaxable + cgst + sgst : undefined;

            return (
              <View style={styles.tableRow} key={`row-${index}`}>
                <Text style={[styles.cell, styles.serial]}>
                  {item ? index + 1 : ""}
                </Text>
                <Text style={[styles.cell, styles.item]}>
                  {item?.name ?? ""}
                </Text>
                <Text style={[styles.cell, styles.rate]}>
                  {item ? formatCurrency(item.rate) : ""}
                </Text>
                <Text style={[styles.cell, styles.qty]}>{item?.qty ?? ""}</Text>
                <Text style={[styles.cell, styles.gst]}>
                  {item ? item.gstRate.toString() : ""}
                </Text>
                <Text style={[styles.cell, styles.amount]}>
                  {item && lineTotal ? formatCurrency(lineTotal) : ""}
                </Text>
              </View>
            );
          })}
        </View>

        <View wrap={false}>
          <View style={styles.totalsWrapper}>
            <View style={styles.totalAmountWords}>
              <Text style={styles.amountWords}>
                {numberToWords(data.total)}
              </Text>
            </View>
            <View style={styles.totalsBox}>
              <View style={styles.totalRow}>
                <Text>{copy.subtotal}</Text>
                <Text>{formatCurrency(data.subtotal)}</Text>
              </View>

              {data.discountPct > 0 && data.discountAmount > 0 && (
                <View style={styles.totalRow}>
                  <Text>Discount ({data.discountPct}%)</Text>
                  <Text>- {formatCurrency(data.discountAmount)}</Text>
                </View>
              )}

              <View style={styles.totalRow}>
                <Text>{copy.taxableValue}</Text>
                <Text>{formatCurrency(data.taxableValue)}</Text>
              </View>

              <View style={styles.totalRow}>
                <Text>CGST</Text>
                <Text>{formatCurrency(data.cgstAmount)}</Text>
              </View>

              <View style={styles.totalRow}>
                <Text>SGST</Text>
                <Text>{formatCurrency(data.sgstAmount)}</Text>
              </View>

              <View style={[styles.totalRow, styles.grandTotal]}>
                <Text>{copy.netTotal}</Text>
                <Text>{formatCurrency(data.total)}</Text>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <View style={styles.declaration}>
              {copy.declarationLines.map((line) => (
                <Text key={line}>{line}</Text>
              ))}
            </View>

            <View style={styles.signatureWrap}>
              <Text>For DEV ELECTRICALS</Text>
              <View style={styles.signatureLine} />
              <Text style={styles.signatureText}>Authorised Signatory</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
};

export default InvoicePDF;
