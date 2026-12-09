import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

export interface ReportExportPayload {
  businessName: string;
  reportTitle: string;
  periodLabel: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  totalsLine: string;
}

export function exportReportToPdf(payload: ReportExportPayload): void {
  const doc = new jsPDF({ orientation: "landscape" });
  const generatedAt = new Date().toLocaleString("en-IN");

  doc.setFontSize(16);
  doc.text(payload.businessName, 14, 15);

  doc.setFontSize(12);
  doc.text(payload.reportTitle, 14, 23);

  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(
    `Period: ${payload.periodLabel}   |   Generated: ${generatedAt}`,
    14,
    29
  );
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 34,
    head: [payload.headers],
    body: payload.rows.map((r) => r.map((cell) => String(cell))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [91, 33, 182] },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 45;
  doc.setFontSize(10);
  doc.text(payload.totalsLine, 14, finalY + 9);

  const safeSlug = payload.reportTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  doc.save(`${safeSlug}-${Date.now()}.pdf`);
}

export function exportReportToExcel(payload: ReportExportPayload): void {
  const generatedAt = new Date().toLocaleString("en-IN");
  const sheetData: Array<Array<string | number>> = [
    [payload.businessName],
    [payload.reportTitle],
    [`Period: ${payload.periodLabel}`, `Generated: ${generatedAt}`],
    [],
    payload.headers,
    ...payload.rows,
    [],
    [payload.totalsLine],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Report");

  const safeSlug = payload.reportTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  XLSX.writeFile(workbook, `${safeSlug}-${Date.now()}.xlsx`);
}
