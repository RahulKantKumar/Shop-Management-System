import { PDFViewer } from "@react-pdf/renderer";
import InvoicePDF, { type InvoicePDFData } from "@/components/InvoicePDF";

const ROWS_PER_PAGE = 15;

const InvoicePDFPreview = ({ data }: { data: InvoicePDFData }) => {
  const pageCount = Math.max(1, Math.ceil(data.items.length / ROWS_PER_PAGE));

  return (
    <div className="shop-table-container h-full overflow-y-auto p-2 sm:p-4">
      <PDFViewer
        className="mx-auto block w-full max-w-[56rem] border-0 shadow-card"
        showToolbar
        style={{
          height: `calc((clamp(34rem, 142vw, 82rem) * ${pageCount}) + 3rem)`,
        }}
      >
        <InvoicePDF data={data} />
      </PDFViewer>
    </div>
  );
};

export default InvoicePDFPreview;
