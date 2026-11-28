import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { GymSettings, PaymentRecord } from '../types/gym';
import { formatCurrency } from './utils';

export function downloadPaymentReceiptPdf(payment: PaymentRecord, settings: GymSettings) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const symbol = settings.currencySymbol || '₹';

  // Header band
  doc.setFillColor(12, 14, 18);
  doc.rect(0, 0, 595, 118, 'F');

  doc.setFillColor(34, 197, 94);
  doc.rect(0, 114, 595, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(settings.gymName || 'IronGrid Gym Management', 44, 52);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(180, 190, 200);
  doc.text(settings.address || 'Performance & Conditioning Club', 44, 72);
  doc.text(`${settings.phone || ''}  |  ${settings.email || ''}`, 44, 88);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(34, 197, 94);
  doc.text('PAYMENT RECEIPT', 550, 52, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(220, 225, 230);
  doc.text(`Invoice: ${payment.invoiceNumber}`, 550, 72, { align: 'right' });
  doc.text(`Date: ${payment.paymentDate}`, 550, 88, { align: 'right' });

  // Billed to block
  doc.setTextColor(25, 28, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('BILLED TO', 44, 156);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(payment.memberName, 44, 174);
  doc.setFontSize(10);
  doc.setTextColor(90, 98, 110);
  doc.text(`Member ID: ${payment.memberCode}`, 44, 190);
  if (payment.memberEmail) {
    doc.text(`Email: ${payment.memberEmail}`, 44, 206);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(25, 28, 34);
  doc.text('PAYMENT DETAILS', 360, 156);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 98, 110);
  doc.text(`Method: ${payment.paymentMethod.toUpperCase()}`, 360, 174);
  doc.text(`Status: ${payment.status.toUpperCase()}`, 360, 190);

  // Table
  autoTable(doc, {
    startY: 234,
    head: [['Description', 'Plan Amount', 'Discount', 'Net Payable', 'Paid Amount', 'Balance Due']],
    body: [
      [
        payment.planName,
        formatCurrency(payment.amount, symbol),
        formatCurrency(payment.discountAmount, symbol),
        formatCurrency(payment.finalAmount, symbol),
        formatCurrency(payment.paidAmount, symbol),
        formatCurrency(payment.pendingAmount, symbol),
      ],
    ],
    headStyles: {
      fillColor: [18, 20, 24],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 10,
      textColor: [25, 28, 34],
    },
    theme: 'grid',
    margin: { left: 44, right: 44 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 330;

  if (payment.notes) {
    doc.setFontSize(9);
    doc.setTextColor(90, 98, 110);
    doc.text(`Notes: ${payment.notes}`, 44, finalY + 28);
  }

  doc.setDrawColor(220, 224, 230);
  doc.line(44, finalY + 56, 551, finalY + 56);
  doc.setFontSize(9);
  doc.setTextColor(110, 118, 130);
  doc.text('Thank you for training with us. This is a system-generated official payment receipt.', 44, finalY + 76);

  doc.save(`${payment.invoiceNumber}_${payment.memberCode}.pdf`);
}

export function exportTableToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string,
  gymName = 'IronGrid Gym Management'
) {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const width = doc.internal.pageSize.getWidth();

  doc.setFillColor(12, 14, 18);
  doc.rect(0, 0, width, 74, 'F');
  doc.setFillColor(34, 197, 94);
  doc.rect(0, 71, width, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`${gymName} — ${title}`, 36, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(180, 190, 200);
  doc.text(`${subtitle}  |  Generated: ${new Date().toLocaleString()}`, 36, 54);

  autoTable(doc, {
    startY: 94,
    head: [headers],
    body: rows.map((r) => r.map((c) => String(c ?? ''))),
    headStyles: {
      fillColor: [24, 27, 32],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 34, 40],
    },
    alternateRowStyles: {
      fillColor: [246, 248, 250],
    },
    margin: { left: 36, right: 36 },
  });

  doc.save(`${filename}.pdf`);
}

export function exportDataToExcel(
  sheetName: string,
  rows: Record<string, string | number | boolean>[],
  filename: string
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 30));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}
