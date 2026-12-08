import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatDateDDMMAAAA, formatDateTimeGuayaquil, formatUSD } from './formatters';

interface ExportColumn {
  header: string;
  key: string;
}

/**
 * Exporta datos tabulares a Excel (.xlsx) o CSV (.csv) usando SheetJS.
 */
export function exportToSpreadsheet(
  rows: Record<string, unknown>[],
  columns: ExportColumn[],
  fileName: string,
  format: 'xlsx' | 'csv' = 'xlsx'
) {
  const formattedRows = rows.map((row) => {
    const mapped: Record<string, unknown> = {};
    for (const col of columns) {
      mapped[col.header] = row[col.key] ?? '';
    }
    return mapped;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'BiblioGest');

  if (format === 'csv') {
    XLSX.writeFile(workbook, `${fileName}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(workbook, `${fileName}.xlsx`, { bookType: 'xlsx' });
  }
}

/**
 * Exporta un reporte tabular profesional en PDF con encabezado institucional BiblioGest.
 */
export function exportReportToPDF(
  title: string,
  subtitle: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
  fileName: string,
  libraryName = 'BiblioGest — Biblioteca Central'
) {
  const doc = new jsPDF({ orientation: columns.length > 5 ? 'landscape' : 'portrait' });

  doc.setFillColor(15, 41, 66); // Azul oscuro BiblioGest
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(libraryName, 14, 12);
  doc.setFontSize(10);
  doc.text(title, 14, 20);

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(`${subtitle} • Emitido: ${formatDateTimeGuayaquil(new Date())}`, 14, 36);

  autoTable(doc, {
    startY: 42,
    head: [columns.map((c) => c.header)],
    body: rows.map((r) => columns.map((c) => String(r[c.key] ?? '-'))),
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(`${fileName}.pdf`);
}

/**
 * Genera comprobante oficial de devolución en PDF.
 */
export function generateReturnReceiptPDF(params: {
  libraryName: string;
  receiptCode: string;
  loanCode: string;
  readerName: string;
  readerId: string;
  bookTitle: string;
  copyCode: string;
  returnDate: string;
  daysOverdue: number;
  fineAmount: number;
  condition: string;
  observations?: string | null;
  librarianName: string;
}) {
  const doc = new jsPDF();
  doc.setFillColor(15, 41, 66);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(params.libraryName, 14, 13);
  doc.setFontSize(11);
  doc.text(`COMPROBANTE DE DEVOLUCIÓN N.° ${params.receiptCode}`, 14, 22);

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  const lines = [
    ['Fecha de devolución', formatDateTimeGuayaquil(params.returnDate)],
    ['Código de préstamo', params.loanCode],
    ['Lector', `${params.readerName} (ID: ${params.readerId})`],
    ['Libro', params.bookTitle],
    ['Ejemplar físico', params.copyCode],
    ['Estado físico al retorno', params.condition],
    ['Días de retraso', `${params.daysOverdue} día(s)`],
    ['Multa generada (USD)', formatUSD(params.fineAmount)],
    ['Bibliotecario responsable', params.librarianName],
    ['Observaciones', params.observations || 'Sin observaciones'],
  ];

  autoTable(doc, {
    startY: 38,
    head: [['Campo', 'Detalle']],
    body: lines,
    styles: { fontSize: 10, cellPadding: 4 },
    headStyles: { fillColor: [2, 132, 199], textColor: 255 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 65 } },
  });

  doc.save(`Comprobante_Devolucion_${params.receiptCode}.pdf`);
}

/**
 * Genera comprobante interno de pago administrativo de multa en PDF.
 */
export function generateFinePaymentReceiptPDF(params: {
  libraryName: string;
  receiptCode: string;
  readerName: string;
  readerId: string;
  fineDescription: string;
  amountPaid: number;
  remainingBalance: number;
  paymentMethod: string;
  paidAt: string;
  registeredBy: string;
  notes?: string | null;
}) {
  const doc = new jsPDF();
  doc.setFillColor(15, 41, 66);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(params.libraryName, 14, 13);
  doc.setFontSize(11);
  doc.text(`COMPROBANTE INTERNO DE PAGO N.° ${params.receiptCode}`, 14, 22);

  autoTable(doc, {
    startY: 38,
    head: [['Concepto', 'Detalle']],
    body: [
      ['Fecha y hora (Ecuador)', formatDateTimeGuayaquil(params.paidAt)],
      ['Lector', `${params.readerName} (ID: ${params.readerId})`],
      ['Detalle de multa', params.fineDescription],
      ['Modalidad de registro', params.paymentMethod],
      ['Importe abonado (USD)', formatUSD(params.amountPaid)],
      ['Saldo pendiente (USD)', formatUSD(params.remainingBalance)],
      ['Registrado por', params.registeredBy],
      ['Notas', params.notes || 'Pago administrativo registrado en biblioteca'],
    ],
    styles: { fontSize: 10, cellPadding: 4 },
    headStyles: { fillColor: [2, 132, 199], textColor: 255 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 65 } },
  });

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Documento interno emitido el ${formatDateDDMMAAAA(new Date())} por BiblioGest.`,
    14,
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY
      ? ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12)
      : 160
  );

  doc.save(`Comprobante_Pago_${params.receiptCode}.pdf`);
}
