'use client';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { Payment } from '@/types/models';

export function exportRowsToPDF(
  title: string,
  subtitle: string,
  rows: Array<Record<string, string | number>>,
  filename: string
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFillColor(20, 43, 74); // #142B4A
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(`BiblioTech — ${title}`, 36, 30);
  doc.setFontSize(10);
  doc.text(`${subtitle} | Generado: ${new Date().toLocaleString('es-EC')}`, 36, 48);

  if (rows.length === 0) {
    doc.setTextColor(23, 32, 51);
    doc.setFontSize(12);
    doc.text('No existen registros para el rango de fechas seleccionado.', 36, 100);
    doc.save(`${filename}.pdf`);
    return;
  }

  const headers = Object.keys(rows[0]!);
  const body = rows.map((row) => headers.map((h) => String(row[h] ?? '')));

  autoTable(doc, {
    startY: 80,
    head: [headers],
    body,
    theme: 'striped',
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontSize: 9 },
    bodyStyles: { textColor: [23, 32, 51], fontSize: 8.5 },
    alternateRowStyles: { fillColor: [245, 247, 251] },
    margin: { left: 32, right: 32 },
  });

  doc.save(`${filename}.pdf`);
}

export function exportRowsToExcel(
  sheetName: string,
  rows: Array<Record<string, string | number>>,
  filename: string
): void {
  const worksheet = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Mensaje: 'Sin registros' }]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function downloadPaymentReceiptPDF(payment: Payment, libraryName = 'BiblioTech — Biblioteca Central'): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a5' });

  doc.setFillColor(20, 43, 74);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 72, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(libraryName, 28, 32);
  doc.setFontSize(10);
  doc.text('COMPROBANTE OFICIAL DE PAGO ADMINISTRATIVO', 28, 52);

  doc.setTextColor(23, 32, 51);
  doc.setFontSize(11);

  const lines: Array<[string, string]> = [
    ['N.º Comprobante:', payment.receiptNumber],
    ['Fecha de Pago:', new Date(payment.paidAt).toLocaleString('es-EC')],
    ['Lector:', payment.readerName ?? payment.readerId],
    ['Documento:', payment.readerDocumentId ?? '-'],
    ['Método de Pago:', payment.paymentMethod],
    ['Monto Recibido:', `$${payment.amount.toFixed(2)} USD`],
    ['Registrado por:', payment.recordedByName ?? 'Personal autorizado'],
    ['Referencia:', payment.referenceNote || 'Sin observaciones'],
  ];

  let y = 104;
  for (const [label, value] of lines) {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 28, y);
    doc.setFont('helvetica', 'normal');
    doc.text(value, 150, y);
    y += 24;
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(28, y + 12, 390, y + 12);
  doc.setFontSize(8.5);
  doc.setTextColor(91, 103, 125);
  doc.text(
    'Documento emitido por BiblioTech tras confirmación administrativa presencial.',
    28,
    y + 32
  );

  doc.save(`comprobante-${payment.receiptNumber}.pdf`);
}
