import PDFDocument from 'pdfkit';
import { CHECKLIST_DISCLAIMER } from './checklistService.js';

function formatInr(amount) {
  const num = Number(amount || 0);
  return `INR ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(d) {
  if (!d) return 'Not provided';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return 'Not provided';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function val(str) {
  return str && String(str).trim() ? String(str).trim() : 'Not provided';
}

function formatAddress(addr) {
  if (!addr) return 'Not provided';
  const parts = [addr.line1, addr.line2, addr.city, addr.state, addr.pincode].filter(
    (p) => p && String(p).trim()
  );
  return parts.length ? parts.join(', ') : 'Not provided';
}

function drawSectionHeader(doc, number, title) {
  if (doc.y > 690) doc.addPage();
  doc.moveDown(0.7);
  const startY = doc.y;
  doc.rect(45, startY, 505, 22).fill('#0F2942');
  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .text(`${number}. ${title.toUpperCase()}`, 54, startY + 6);
  doc.y = startY + 30;
  doc.fillColor('#1E293B').font('Helvetica').fontSize(9.5);
}

function drawKeyValueRow(doc, label, value) {
  if (doc.y > 740) doc.addPage();
  const y = doc.y;
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor('#475569')
    .text(label, 50, y, { width: 165 });
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor('#0F172A')
    .text(val(value), 220, y, { width: 325 });
  doc.moveDown(0.35);
}

export function buildCasePackPdfBuffer({
  business,
  buyer,
  transaction,
  payments = [],
  documents = [],
  timeline = [],
  checklist,
  generatedBy,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 45,
      bufferPages: true,
      info: {
        Title: `MSEReady Case Pack - ${transaction.transactionCode}`,
        Author: 'MSEReady Document-Readiness Workspace',
        Subject: `Transaction Record for ${transaction.invoiceNumber || transaction.transactionCode}`,
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header Banner
    doc.rect(0, 0, 595.28, 92).fill('#0F2942');
    doc.rect(0, 92, 595.28, 5).fill('#0D9488');

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(20)
      .text('MSEReady', 45, 22);
    doc
      .fillColor('#99F6E4')
      .font('Helvetica')
      .fontSize(9.5)
      .text('Prepare the proof. Move the claim forward.', 45, 46);
    doc
      .fillColor('#CBD5E1')
      .fontSize(8.5)
      .text('TRANSACTION DOCUMENT-READINESS CASE PACK', 45, 65);

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(`Ref: ${transaction.transactionCode}`, 350, 26, { width: 200, align: 'right' });
    doc
      .fillColor('#CBD5E1')
      .font('Helvetica')
      .fontSize(8.5)
      .text(`Generated: ${formatDate(new Date())}`, 350, 44, { width: 200, align: 'right' })
      .text(`Prepared by: ${val(generatedBy?.name)}`, 350, 58, { width: 200, align: 'right' });

    doc.y = 112;

    // Top Disclaimer Box
    const discY = doc.y;
    doc.roundedRect(45, discY, 505, 42, 4).fillAndStroke('#F0FDFA', '#99F6E4');
    doc
      .fillColor('#115E59')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('IMPORTANT SCOPE NOTICE', 55, discY + 7);
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#134E4A')
      .text(
        'This Case Pack compiles business-uploaded transaction records for organization purposes. MSEReady does not provide legal advice, does not claim integration with MSME Samadhaan, and does not verify legal eligibility or guarantee recovery.',
        55,
        discY + 18,
        { width: 485 }
      );
    doc.y = discY + 52;

    // 1. Business Information
    drawSectionHeader(doc, 1, 'Business Information');
    drawKeyValueRow(doc, 'Legal Name', business?.legalName);
    drawKeyValueRow(doc, 'Trade Name', business?.tradeName);
    drawKeyValueRow(doc, 'Enterprise Category', business?.enterpriseCategory);
    drawKeyValueRow(doc, 'GSTIN', business?.gstin);
    drawKeyValueRow(doc, 'Udyam Registration No.', business?.udyamNumber);
    drawKeyValueRow(doc, 'Contact Email / Phone', `${val(business?.email)} | ${val(business?.phone)}`);
    drawKeyValueRow(doc, 'Registered Address', formatAddress(business?.address));

    // 2. Buyer Information
    drawSectionHeader(doc, 2, 'Buyer Information');
    drawKeyValueRow(doc, 'Company Name', buyer?.companyName);
    drawKeyValueRow(doc, 'Buyer GSTIN', buyer?.gstin);
    drawKeyValueRow(doc, 'Contact Person', buyer?.contactPerson);
    drawKeyValueRow(doc, 'Buyer Email / Phone', `${val(buyer?.email)} | ${val(buyer?.phone)}`);
    drawKeyValueRow(doc, 'Buyer Address', formatAddress(buyer?.address));

    // 3. Transaction Details
    drawSectionHeader(doc, 3, 'Transaction Details');
    drawKeyValueRow(doc, 'Transaction ID', transaction.transactionCode);
    drawKeyValueRow(doc, 'Purchase Order Number', transaction.poNumber);
    drawKeyValueRow(doc, 'Current Status', transaction.status);
    drawKeyValueRow(doc, 'Description', transaction.description);
    drawKeyValueRow(doc, 'Record Created On', formatDate(transaction.createdAt));
    drawKeyValueRow(doc, 'Last Updated On', formatDate(transaction.updatedAt));

    // 4. Invoice Details
    drawSectionHeader(doc, 4, 'Invoice Details');
    drawKeyValueRow(doc, 'Invoice Number', transaction.invoiceNumber);
    drawKeyValueRow(doc, 'Invoice Date', formatDate(transaction.invoiceDate));
    drawKeyValueRow(doc, 'Payment Due Date', formatDate(transaction.paymentDueDate));
    drawKeyValueRow(doc, 'Invoice Amount', formatInr(transaction.invoiceAmount));

    // 5. Payment Status & 6. Outstanding Amount
    drawSectionHeader(doc, 5, 'Payment Status & Outstanding Balance');
    drawKeyValueRow(doc, 'Payment Status', transaction.status);
    drawKeyValueRow(doc, 'Total Payment Received', formatInr(transaction.paymentReceivedAmount));
    drawKeyValueRow(doc, 'Outstanding Balance', formatInr(transaction.outstandingAmount));

    if (payments.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor('#64748B')
        .text('No payment receipts recorded for this transaction yet.', 50);
    } else {
      doc.moveDown(0.3);
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor('#0F2942')
        .text('Recorded Payment History:', 50);
      doc.moveDown(0.2);
      for (const p of payments) {
        if (doc.y > 730) doc.addPage();
        doc
          .font('Helvetica')
          .fontSize(8.8)
          .fillColor('#1E293B')
          .text(
            `• ${formatDate(p.paymentDate)} — ${formatInr(p.amount)} via ${p.method} (Ref: ${val(
              p.referenceNumber
            )})${p.notes ? ` — ${p.notes}` : ''}`,
            56,
            doc.y,
            { width: 490 }
          );
      }
    }

    // 7. Chronological Transaction Timeline
    drawSectionHeader(doc, 6, 'Chronological Transaction Timeline');
    if (timeline.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor('#64748B')
        .text('No timeline events recorded.', 50);
    } else {
      for (const ev of timeline) {
        if (doc.y > 720) doc.addPage();
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor('#0F2942')
          .text(`${formatDate(ev.eventDate)}  |  [${ev.eventType}] ${ev.title}`, 50, doc.y, {
            width: 495,
          });
        if (ev.description) {
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor('#475569')
            .text(ev.description, 62, doc.y, { width: 480 });
        }
        if (ev.isCorrected) {
          doc
            .font('Helvetica-Oblique')
            .fontSize(8)
            .fillColor('#B45309')
            .text(
              `(Event corrected ${ev.correctionHistory?.length || 1} time(s); prior values preserved in audit trail)`,
              62
            );
        }
        doc.moveDown(0.35);
      }
    }

    // 8. Document Index
    drawSectionHeader(doc, 7, 'Uploaded Document Index');
    if (documents.length === 0) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .fillColor('#64748B')
        .text('No supporting documents have been uploaded yet.', 50);
    } else {
      documents.forEach((d, idx) => {
        if (doc.y > 725) doc.addPage();
        const kb = Math.max(1, Math.round((d.sizeBytes || 0) / 1024));
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor('#0F2942')
          .text(`${idx + 1}. [${d.category}] ${d.title}`, 50, doc.y, { width: 495 });
        doc
          .font('Helvetica')
          .fontSize(8.2)
          .fillColor('#475569')
          .text(
            `File: ${d.originalFilename} | Size: ${kb} KB | Version: v${d.version || 1} | Uploaded: ${formatDate(
              d.createdAt
            )} | SHA-256: ${val(d.sha256).slice(0, 16)}...`,
            62,
            doc.y,
            { width: 482 }
          );
        doc.moveDown(0.3);
      });
    }

    // 9. Missing Document Checklist
    drawSectionHeader(doc, 8, 'Document Completeness Checklist');
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#0D9488')
      .text(
        `Overall Record Completeness: ${checklist?.completenessPercentage ?? 0}% (${
          checklist?.completedCount ?? 0
        } of ${checklist?.totalApplicableCount ?? 0} applicable categories uploaded)`,
        50
      );
    doc.moveDown(0.35);

    for (const item of checklist?.items || []) {
      if (doc.y > 730) doc.addPage();
      const statusColor =
        item.status === 'Available'
          ? '#0F766E'
          : item.status === 'Missing'
          ? '#B91C1C'
          : '#64748B';
      doc
        .font('Helvetica-Bold')
        .fontSize(8.8)
        .fillColor(statusColor)
        .text(`[${item.status.toUpperCase()}]`, 50, doc.y, { continued: true })
        .fillColor('#0F172A')
        .text(` ${item.label}`, { width: 495 });
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#64748B')
        .text(`    ${item.guidance}`, 50, doc.y, { width: 495 });
      doc.moveDown(0.2);
    }

    doc.moveDown(0.3);
    doc
      .font('Helvetica-Oblique')
      .fontSize(8)
      .fillColor('#475569')
      .text(CHECKLIST_DISCLAIMER, 50, doc.y, { width: 495 });

    // 10. Notes & Supporting Information
    drawSectionHeader(doc, 9, 'Notes & Supporting Information');
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#1E293B')
      .text(val(transaction.notes), 50, doc.y, { width: 495 });

    doc.moveDown(0.5);
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#475569')
      .text(
        'Note on Original Attachments: Original uploaded documents remain stored privately in MSEReady and can be downloaded separately via short-lived signed URLs from the Transaction Workspace.',
        50,
        doc.y,
        { width: 495 }
      );

    // Page footers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor('#64748B')
        .text(
          `MSEReady Case Pack • ${transaction.transactionCode} • Not Legal Advice • Page ${
            i + 1
          } of ${range.count}`,
          45,
          795,
          { width: 505, align: 'center' }
        );
    }

    doc.end();
  });
}
