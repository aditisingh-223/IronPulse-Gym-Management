import PDFDocument from 'pdfkit';
import { formatISTDate } from './time.js';

function inrText(val) {
  const num = Number(val) || 0;
  return `INR ${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function generateReceiptPDF({ payment, member, invoice, settings }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const gymName = settings?.gymName || 'IronPulse Fitness Studio';
    const address = settings?.address || '';
    const phone = settings?.phone || '';
    const email = settings?.email || '';
    const gstin = settings?.gstin || '';

    // Header Banner
    doc.rect(45, 40, 505, 76).fill('#1e1b4b');
    doc.fillColor('#ffffff').fontSize(20).font('Helvetica-Bold').text(gymName, 62, 54);
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#c7d2fe')
      .text(`${address}${phone ? ` | ${phone}` : ''}${email ? ` | ${email}` : ''}`, 62, 80, {
        width: 340,
      });
    if (gstin) {
      doc.text(`GSTIN: ${gstin}`, 62, 95);
    }

    doc
      .fillColor('#ffffff')
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('PAYMENT RECEIPT', 405, 56, { width: 130, align: 'right' });
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#e0e7ff')
      .text(payment.receiptNumber, 405, 75, { width: 130, align: 'right' });

    if (payment.isTestMode) {
      doc.fontSize(8).fillColor('#fde68a').text('TEST MODE RECEIPT', 405, 92, { width: 130, align: 'right' });
    }

    let y = 136;

    if (payment.status === 'cancelled') {
      doc.rect(45, y, 505, 36).fill('#fee2e2');
      doc
        .fillColor('#b91c1c')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`CANCELLED RECEIPT — Reason: ${payment.cancelReason || 'Cancelled'}`, 55, y + 12);
      y += 50;
    }

    // Member & Receipt Info
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(11).text('Billed To', 45, y);
    doc.text('Receipt Details', 320, y);
    y += 18;

    doc.font('Helvetica').fontSize(10).fillColor('#374151');
    doc.text(`Member: ${member?.name || 'N/A'}`, 45, y);
    doc.text(`Member ID: ${member?.memberCode || 'N/A'}`, 45, y + 15);
    doc.text(`Phone: ${member?.phone || 'N/A'}`, 45, y + 30);
    if (member?.email) doc.text(`Email: ${member.email}`, 45, y + 45);

    doc.text(`Receipt Date: ${formatISTDate(payment.paymentDate, true)}`, 320, y);
    doc.text(`Payment Method: ${String(payment.method || '').toUpperCase()}`, 320, y + 15);
    if (payment.referenceId) doc.text(`Ref ID: ${payment.referenceId}`, 320, y + 30);
    if (invoice?.invoiceNumber) doc.text(`Invoice: ${invoice.invoiceNumber}`, 320, y + 45);

    y += 78;

    // Table Header
    doc.rect(45, y, 505, 24).fill('#f3f4f6');
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(10);
    doc.text('Description', 55, y + 7);
    doc.text('Amount', 440, y + 7, { width: 100, align: 'right' });
    y += 30;

    doc.font('Helvetica').fillColor('#1f2937').fontSize(10);
    if (invoice) {
      doc.text(`Membership Plan: ${invoice.planName} (${invoice.type === 'renewal' ? 'Renewal' : 'New'})`, 55, y);
      doc.text(inrText(invoice.basePrice), 440, y, { width: 100, align: 'right' });
      y += 20;

      if (invoice.joiningFee > 0) {
        doc.text('Joining Fee', 55, y);
        doc.text(inrText(invoice.joiningFee), 440, y, { width: 100, align: 'right' });
        y += 20;
      }
      if (invoice.discountAmount > 0) {
        doc.text('Discount Applied', 55, y);
        doc.text(`- ${inrText(invoice.discountAmount)}`, 440, y, { width: 100, align: 'right' });
        y += 20;
      }
      doc.text(
        `Validity: ${formatISTDate(invoice.startDate)} to ${formatISTDate(invoice.expiryDate)}`,
        55,
        y
      );
      y += 22;
    } else {
      doc.text(payment.notes || 'Membership / Dues Payment', 55, y);
      doc.text(inrText(payment.amountPaid), 440, y, { width: 100, align: 'right' });
      y += 22;
    }

    doc.moveTo(45, y).lineTo(550, y).strokeColor('#d1d5db').stroke();
    y += 14;

    if (invoice) {
      doc.font('Helvetica').text('Invoice Total:', 320, y);
      doc.text(inrText(invoice.totalPayable), 440, y, { width: 100, align: 'right' });
      y += 18;
    }

    doc.font('Helvetica-Bold').fontSize(12).fillColor('#1e1b4b').text('Amount Paid (This Receipt):', 260, y);
    doc.text(inrText(payment.amountPaid), 440, y, { width: 100, align: 'right' });
    y += 22;

    if (invoice) {
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(invoice.dueAmount > 0 ? '#dc2626' : '#059669')
        .text('Remaining Due on Invoice:', 260, y);
      doc.text(inrText(invoice.dueAmount), 440, y, { width: 100, align: 'right' });
      y += 24;
    }

    y += 20;
    doc.moveTo(45, y).lineTo(550, y).strokeColor('#e5e7eb').stroke();
    y += 14;

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#6b7280')
      .text(settings?.receiptFooter || 'Thank you for your payment!', 45, y, { width: 505 });
    y += 28;
    if (settings?.termsAndConditions) {
      doc.fontSize(8).text(`Terms: ${settings.termsAndConditions}`, 45, y, { width: 505 });
    }

    doc.end();
  });
}

export function generateReportPDF({ title, subtitle, columns, rows, summary = [], settings }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(16).fillColor('#1e1b4b').text(settings?.gymName || 'IronPulse Fitness Studio');
    doc.font('Helvetica-Bold').fontSize(13).fillColor('#111827').text(title, { continued: false });
    if (subtitle) doc.font('Helvetica').fontSize(9).fillColor('#4b5563').text(subtitle);
    doc.moveDown(0.6);

    if (summary.length > 0) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#1e1b4b').text(summary.join('   |   '));
      doc.moveDown(0.8);
    }

    const pageWidth = doc.page.width - 72;
    const colWidth = pageWidth / Math.max(1, columns.length);
    let y = doc.y;

    const drawHeader = () => {
      doc.rect(36, y, pageWidth, 22).fill('#e0e7ff');
      doc.fillColor('#1e1b4b').font('Helvetica-Bold').fontSize(8.5);
      columns.forEach((col, idx) => {
        doc.text(col.label, 40 + idx * colWidth, y + 6, { width: colWidth - 8, ellipsis: true });
      });
      y += 24;
    };

    drawHeader();
    doc.font('Helvetica').fontSize(8).fillColor('#1f2937');

    rows.forEach((row, rIdx) => {
      if (y > doc.page.height - 55) {
        doc.addPage();
        y = 36;
        drawHeader();
        doc.font('Helvetica').fontSize(8).fillColor('#1f2937');
      }
      if (rIdx % 2 === 1) {
        doc.rect(36, y - 2, pageWidth, 18).fill('#f9fafb');
        doc.fillColor('#1f2937');
      }
      columns.forEach((col, idx) => {
        const val = row[col.key] ?? '';
        doc.text(String(val), 40 + idx * colWidth, y + 2, { width: colWidth - 8, ellipsis: true });
      });
      y += 18;
    });

    doc.end();
  });
}
