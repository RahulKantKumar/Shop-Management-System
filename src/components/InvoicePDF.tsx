import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { BillItem } from "@/store/useStore";

const MAX_ROWS = 15;

export interface InvoicePDFData {
  invoiceId: string;
  date: string;
  customerName: string;
  phone: string;
  items: BillItem[];
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  total: number;
}

const styles = StyleSheet.create({
  page: {
    padding: 22,
    fontSize: 8.5,
    fontFamily: "Helvetica",
    color: "#000",
  },

  title: {
    textAlign: "center",
    fontSize: 13,
    fontWeight: "bold",
    marginBottom: 8,
    letterSpacing: 1,
  },

  sectionBox: {
    borderWidth: 1.2,
    borderColor: "#000",
    marginBottom: 8,
  },

  row: {
    flexDirection: "row",
  },

  half: {
    width: "50%",
    padding: 8,
  },

  rightBorder: {
    borderRightWidth: 1,
    borderRightColor: "#000",
  },

  bottomBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#000",
  },

  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },

  businessName: {
    fontSize: 14,
    fontWeight: "bold",
  },

  sectionTitle: {
    fontSize: 9,
    fontWeight: "bold",
    marginBottom: 4,
    textTransform: "uppercase",
  },

  /* TABLE */
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1.5,
    borderBottomColor: "#000",
    paddingVertical: 4,
  },

  tableRow: {
    flexDirection: "row",
    minHeight: 18,
    alignItems: "center",
  },

  cell: {
    paddingVertical: 3,
    paddingHorizontal: 4,
  },

  lastCell: {
    borderRightWidth: 0,
  },

  verticalSeparator: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: "#000",
  },

  serial: { width: "6%" },
  item: { width: "38%" },
  rate: { width: "10%", textAlign: "right" },
  qty: { width: "7%", textAlign: "right" },
  tax: { width: "13%", textAlign: "right" },
  amount: { width: "13%", textAlign: "right" },

  currencyNote: {
    fontSize: 8,
    textAlign: "right",
    marginBottom: 4,
  },

  totalsWrapper: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 8,
  },

  totalsBox: {
    width: "45%",
    borderWidth: 1,
    borderColor: "#000",
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 5,
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
  },

  grandTotal: {
    fontWeight: "bold",
    fontSize: 10,
    backgroundColor: "#f3f4f6",
  },

  footer: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
  },

  signature: {
    borderTopWidth: 1,
    borderTopColor: "#000",
    paddingTop: 20,
    width: "35%",
    textAlign: "center",
  },
});

/* HELPERS */

const formatCurrency = (val: number) =>
  `Rs. ${val.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
  })}`;

const formatNumber = (val: number) =>
  val.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
  });

const formatTax = (amount: number, rate: number) =>
  `${amount.toFixed(2)} @${rate / 2}%`;

const getFilledItems = (items: BillItem[]): Array<BillItem | null> => {
  const emptyRows = Array.from({
    length: MAX_ROWS - items.length,
  }).map(() => null);

  return [...items, ...emptyRows];
};

/* MAIN COMPONENT */

const InvoicePDF = ({ data }: { data: InvoicePDFData }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <Text style={styles.title}>TAX INVOICE</Text>

      {/* HEADER */}
      <View style={styles.sectionBox}>
        <View style={[styles.row, styles.bottomBorder]}>
          <View style={[styles.half, styles.rightBorder]}>
            <Text style={styles.businessName}>DEV ELECTRICALS</Text>
            <Text>GSTIN: XXXXXXXX</Text>
            <Text>Phone: XXXXXXXX</Text>
            <Text>Address: Your Shop Address</Text>
          </View>

          <View style={styles.half}>
            <View style={styles.labelRow}>
              <Text>Invoice No</Text>
              <Text>{data.invoiceId}</Text>
            </View>
            <View style={styles.labelRow}>
              <Text>Date</Text>
              <Text>{data.date}</Text>
            </View>
            <View style={styles.labelRow}>
              <Text>Place</Text>
              <Text>Your State</Text>
            </View>
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.half, styles.rightBorder]}>
            <Text style={styles.sectionTitle}>Bill To</Text>
            <Text>{data.customerName}</Text>
            <Text>{data.phone}</Text>
          </View>

          <View style={styles.half}>
            <Text style={styles.sectionTitle}>Summary</Text>
            <View style={styles.labelRow}>
              <Text>Taxable</Text>
              <Text>{formatCurrency(data.taxableValue)}</Text>
            </View>
            <View style={styles.labelRow}>                                             
              <Text>GST</Text>
              <Text>{formatCurrency(data.cgstAmount + data.sgstAmount)}</Text>
            </View>
            <View style={styles.labelRow}>
              <Text>Total</Text>
              <Text>{formatCurrency(data.total)}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* TABLE */}
      <View style={styles.sectionBox}>
        <View style={{ position: "relative" }}>
          <View style={styles.tableHeader}>
            <Text style={[styles.cell, styles.serial]}>Sr.</Text>
            <Text style={[styles.cell, styles.item]}>Item Description</Text>
            <Text style={[styles.cell, styles.rate]}>Rate</Text>
            <Text style={[styles.cell, styles.qty]}>Qty</Text>
            <Text style={[styles.cell, styles.tax]}>CGST</Text>
            <Text style={[styles.cell, styles.tax]}>SGST</Text>
            <Text style={[styles.cell, styles.amount, styles.lastCell]}>
              Amount (Rs.)
            </Text>
          </View>

          {getFilledItems(data.items).map((item, index) => {
            if (!item) {
              return (
                <View key={index} style={styles.tableRow}>
                  <Text style={[styles.cell, styles.serial]}>{index + 1}</Text>
                  <Text style={[styles.cell, styles.item]}></Text>
                  <Text style={[styles.cell, styles.rate]}></Text>
                  <Text style={[styles.cell, styles.qty]}></Text>
                  <Text style={[styles.cell, styles.tax]}></Text>
                  <Text style={[styles.cell, styles.tax]}></Text>
                  <Text
                    style={[styles.cell, styles.amount, styles.lastCell]}
                  ></Text>
                </View>
              );
            }

            const taxable = item.rate * item.qty;
            const cgst = (taxable * item.gstRate) / 200;
            const sgst = (taxable * item.gstRate) / 200;
            const total = taxable + cgst + sgst;

            return (
              <View key={item.id} style={styles.tableRow}>
                <Text
                  style={[styles.cell, styles.serial, { fontWeight: "bold" }]}
                >
                  {index + 1}
                </Text>
                <Text style={[styles.cell, styles.item]}>{item.name}</Text>
                <Text style={[styles.cell, styles.rate]}>
                  {formatNumber(item.rate)}
                </Text>
                <Text style={[styles.cell, styles.qty]}>{item.qty}</Text>
                <Text style={[styles.cell, styles.tax]}>
                  {formatTax(cgst, item.gstRate)}
                </Text>
                <Text style={[styles.cell, styles.tax]}>
                  {formatTax(sgst, item.gstRate)}
                </Text>
                <Text style={[styles.cell, styles.amount, styles.lastCell]}>
                  {formatNumber(total)}
                </Text>
              </View>
            );
          })}

          {/* vertical separators for continuous column borders */}
          <View style={[styles.verticalSeparator, { left: "6%" }]} />
          <View style={[styles.verticalSeparator, { left: "44%" }]} />
          <View style={[styles.verticalSeparator, { left: "54%" }]} />
          <View style={[styles.verticalSeparator, { left: "61%" }]} />
          <View style={[styles.verticalSeparator, { left: "74%" }]} />
          <View style={[styles.verticalSeparator, { left: "87%" }]} />
        </View>
      </View>

      {/* TOTALS */}
      <View style={styles.totalsWrapper}>
        <View style={styles.totalsBox}>
          <View style={styles.totalRow}>
            <Text>Subtotal</Text>
            <Text>{formatCurrency(data.subtotal)}</Text>
          </View>

          {data.discountPct > 0 && data.discountAmount > 0 && (
            <View style={styles.totalRow}>
              <Text>Discount ({data.discountPct}%)</Text>
              <Text>- {formatCurrency(data.discountAmount)}</Text>
            </View>
          )}

          <View style={styles.totalRow}>
            <Text>Tax</Text>
            <Text>{formatCurrency(data.taxableValue)}</Text>
          </View>

          <View style={[styles.totalRow, styles.grandTotal]}>
            <Text>Grand Total</Text>
            <Text>{formatCurrency(data.total)}</Text>
          </View>
        </View>
      </View>

      {/* FOOTER */}
      <View style={styles.footer}>
        <View>
          <Text>Goods once sold will not be taken back.</Text>
          <Text>This is a computer generated invoice.</Text>
        </View>

        <Text style={styles.signature}>Authorised Signatory</Text>
      </View>
    </Page>
  </Document>
);

export default InvoicePDF;
