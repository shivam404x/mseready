import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { Business } from '../models/Business.js';
import { Workspace } from '../models/Workspace.js';
import { WorkspaceMembership } from '../models/WorkspaceMembership.js';
import { Buyer } from '../models/Buyer.js';
import { Transaction } from '../models/Transaction.js';
import { Payment } from '../models/Payment.js';
import { Document } from '../models/Document.js';
import { TimelineEvent } from '../models/TimelineEvent.js';
import { Subscription } from '../models/Subscription.js';
import { uploadPrivateObject } from '../services/storageService.js';

function createMinimalPdfBytes(title) {
  const safe = title.replace(/[()\\]/g, '');
  const content = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n4 0 obj << /Length ${44 + safe.length} >> stream\nBT /F1 14 Tf 72 740 Td (${safe}) Tj ET\nendstream endobj\n5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000338 00000 n \ntrailer << /Size 6 /Root 1 0 R >>\nstartxref\n408\n%%EOF\n`;
  return Buffer.from(content, 'utf8');
}

export async function runSeed({ silent = false } = {}) {
  const log = (...args) => {
    if (!silent) console.log(...args);
  };

  await connectDatabase();

  const existingOwner = await User.findOne({ email: 'owner@mseready.in' });
  if (existingOwner) {
    log('[Seed] Sample MSEReady users already exist. Skipping duplicate seed.');
    return;
  }

  const passwordHash = await bcrypt.hash('Demo@1234', 12);

  const [owner, accountant, admin] = await User.create([
    {
      name: 'Rajesh Sharma',
      email: 'owner@mseready.in',
      passwordHash,
      role: 'business_owner',
      isEmailVerified: true,
      phone: '+91 98201 44510',
      jobTitle: 'Managing Partner',
    },
    {
      name: 'CA Priya Deshmukh',
      email: 'ca@mseready.in',
      passwordHash,
      role: 'accountant',
      isEmailVerified: true,
      phone: '+91 98211 77890',
      jobTitle: 'Chartered Accountant',
    },
    {
      name: 'Platform Admin',
      email: 'admin@mseready.in',
      passwordHash,
      role: 'admin',
      isEmailVerified: true,
      jobTitle: 'Platform Operations',
    },
  ]);

  await Subscription.create([
    { userId: owner._id, planCode: 'free_starter', status: 'active' },
    { userId: accountant._id, planCode: 'free_starter', status: 'active' },
    { userId: admin._id, planCode: 'free_starter', status: 'active' },
  ]);

  const business = await Business.create({
    ownerId: owner._id,
    legalName: 'Shree Precision Components Pvt. Ltd.',
    tradeName: 'Shree Precision',
    gstin: '27AABCS1429B1Z5',
    udyamNumber: 'UDYAM-MH-19-0045218',
    enterpriseCategory: 'Small',
    industry: 'Industrial Manufacturing',
    email: 'accounts@shreeprecision.in',
    phone: '+91 20 2745 8810',
    address: {
      line1: 'Plot B-14, MIDC Chakan Industrial Area',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '410501',
    },
  });

  const workspace = await Workspace.create({
    name: 'Shree Precision Workspace',
    ownerId: owner._id,
    businessId: business._id,
    description: 'Primary B2B receivable readiness workspace',
  });

  await WorkspaceMembership.create({
    workspaceId: workspace._id,
    businessId: business._id,
    userId: accountant._id,
    invitedEmail: accountant.email,
    invitedBy: owner._id,
    role: 'accountant',
    permissions: {
      viewTransactions: true,
      editTransactions: false,
      uploadDocuments: true,
      exportCasePack: true,
      manageBuyers: false,
    },
    status: 'active',
    acceptedAt: new Date(),
  });

  const [buyer1, buyer2, buyer3] = await Buyer.create([
    {
      businessId: business._id,
      createdBy: owner._id,
      companyName: 'Apex Heavy Engineering Ltd.',
      gstin: '27AAACA8891K1Z2',
      contactPerson: 'Vikram Kulkarni',
      email: 'ap@apexheavy.in',
      phone: '+91 22 4091 2200',
      address: {
        line1: 'Unit 9, Andheri Industrial Estate',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400053',
      },
    },
    {
      businessId: business._id,
      createdBy: owner._id,
      companyName: 'Bharat Auto Assemblies Pvt. Ltd.',
      gstin: '29AABCB4410M1Z9',
      contactPerson: 'Suresh Rao',
      email: 'finance@bharatauto.in',
      phone: '+91 80 4120 7780',
      address: {
        line1: 'Peenya Industrial Phase II',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560058',
      },
    },
    {
      businessId: business._id,
      createdBy: owner._id,
      companyName: 'Narmada Infra Logistics LLP',
      gstin: '24AAACN3109P1Z4',
      contactPerson: 'Meera Patel',
      email: 'payables@narmadainfra.in',
      phone: '+91 79 2658 1190',
      address: {
        line1: 'Sanand GIDC Gate 2',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '382110',
      },
    },
  ]);

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const tx1 = await Transaction.create({
    businessId: business._id,
    buyerId: buyer1._id,
    createdBy: owner._id,
    transactionCode: 'MSE-2026-0001',
    poNumber: 'PO/APEX/2026/118',
    invoiceNumber: 'SPC/25-26/0412',
    invoiceAmount: 485000,
    paymentReceivedAmount: 150000,
    outstandingAmount: 335000,
    invoiceDate: new Date(now - 68 * day),
    paymentDueDate: new Date(now - 23 * day),
    status: 'Partially Paid',
    description: 'Supply of 240 CNC machined gear housings per PO/APEX/2026/118',
    notes: 'Buyer acknowledged delivery on LR #4491; part payment received via NEFT.',
  });

  const tx2 = await Transaction.create({
    businessId: business._id,
    buyerId: buyer2._id,
    createdBy: owner._id,
    transactionCode: 'MSE-2026-0002',
    poNumber: 'BAA/PO/8921',
    invoiceNumber: 'SPC/25-26/0439',
    invoiceAmount: 274500,
    paymentReceivedAmount: 0,
    outstandingAmount: 274500,
    invoiceDate: new Date(now - 52 * day),
    paymentDueDate: new Date(now - 7 * day),
    status: 'Overdue',
    description: 'Precision shaft batch #14 and surface treatment job work',
    notes: 'Follow-up email sent; buyer requested 10 additional days.',
  });

  const tx3 = await Transaction.create({
    businessId: business._id,
    buyerId: buyer3._id,
    createdBy: owner._id,
    transactionCode: 'MSE-2026-0003',
    poNumber: 'NIL/2026/077',
    invoiceNumber: 'SPC/25-26/0461',
    invoiceAmount: 192000,
    paymentReceivedAmount: 0,
    outstandingAmount: 192000,
    invoiceDate: new Date(now - 10 * day),
    paymentDueDate: new Date(now + 4 * day),
    status: 'Active',
    description: 'Custom steel mounting brackets (Lot B)',
    notes: 'Within 45-day payment window; delivery challan pending upload.',
  });

  const pay1 = await Payment.create({
    businessId: business._id,
    transactionId: tx1._id,
    recordedBy: owner._id,
    amount: 150000,
    paymentDate: new Date(now - 19 * day),
    method: 'NEFT',
    referenceNumber: 'HDFCR520261113004192',
    notes: 'First partial remittance against SPC/25-26/0412',
  });

  // Upload actual private sample PDFs for tx1 so download/preview/zip work out-of-the-box
  const sampleDocs = [
    { tx: tx1, cat: 'Purchase Order', title: 'Apex PO 2026-118', file: 'PO_APEX_118.pdf' },
    { tx: tx1, cat: 'Invoice', title: 'Tax Invoice SPC-0412', file: 'Invoice_SPC_0412.pdf' },
    { tx: tx1, cat: 'Delivery Challan', title: 'Challan DC-991', file: 'Challan_991.pdf' },
    { tx: tx1, cat: 'Delivery Proof', title: 'Signed Transport POD', file: 'POD_4491.pdf' },
    { tx: tx1, cat: 'Payment Proof', title: 'NEFT Receipt 1.5L', file: 'NEFT_150000.pdf' },
    { tx: tx2, cat: 'Invoice', title: 'Tax Invoice SPC-0439', file: 'Invoice_SPC_0439.pdf' },
    { tx: tx3, cat: 'Purchase Order', title: 'Narmada PO 077', file: 'PO_Narmada_077.pdf' },
  ];

  for (const item of sampleDocs) {
    const buf = createMinimalPdfBytes(`MSEReady Sample Document - ${item.title}`);
    const stored = await uploadPrivateObject({
      businessId: business._id,
      transactionId: item.tx._id,
      originalFilename: item.file,
      mimeType: 'application/pdf',
      buffer: buf,
    });
    await Document.create({
      businessId: business._id,
      transactionId: item.tx._id,
      uploadedBy: owner._id,
      category: item.cat,
      title: item.title,
      originalFilename: item.file,
      mimeType: 'application/pdf',
      sizeBytes: buf.length,
      storageDriver: stored.storageDriver,
      storageKey: stored.storageKey,
      sha256: stored.sha256,
    });
  }

  await TimelineEvent.insertMany([
    {
      businessId: business._id,
      transactionId: tx1._id,
      createdBy: owner._id,
      eventType: 'Purchase order created',
      title: 'Received Purchase Order PO/APEX/2026/118',
      description: 'Confirmed delivery schedule and 45-day credit terms.',
      eventDate: new Date(now - 72 * day),
    },
    {
      businessId: business._id,
      transactionId: tx1._id,
      createdBy: owner._id,
      eventType: 'Invoice generated',
      title: 'Tax Invoice SPC/25-26/0412 issued',
      description: 'Total invoice amount INR 4,85,000.',
      eventDate: new Date(now - 68 * day),
    },
    {
      businessId: business._id,
      transactionId: tx1._id,
      createdBy: owner._id,
      eventType: 'Delivery completed',
      title: 'Goods delivered to Mumbai unit',
      description: 'POD stamped by receiving store.',
      eventDate: new Date(now - 64 * day),
    },
    {
      businessId: business._id,
      transactionId: tx1._id,
      createdBy: owner._id,
      eventType: 'Payment due date',
      title: '45-day payment due date',
      description: 'Scheduled due date reached.',
      eventDate: new Date(now - 23 * day),
    },
    {
      businessId: business._id,
      transactionId: tx1._id,
      createdBy: owner._id,
      eventType: 'Payment received',
      title: 'Partial payment INR 1,50,000 received via NEFT',
      description: 'Balance INR 3,35,000 remains outstanding.',
      eventDate: new Date(now - 19 * day),
      relatedPaymentId: pay1._id,
    },
    {
      businessId: business._id,
      transactionId: tx2._id,
      createdBy: owner._id,
      eventType: 'Invoice generated',
      title: 'Tax Invoice SPC/25-26/0439 issued',
      description: 'Invoice value INR 2,74,500.',
      eventDate: new Date(now - 52 * day),
    },
    {
      businessId: business._id,
      transactionId: tx2._id,
      createdBy: owner._id,
      eventType: 'Follow-up reminder sent',
      title: 'First overdue reminder emailed to buyer finance team',
      description: 'Requested confirmed NEFT release date.',
      eventDate: new Date(now - 3 * day),
    },
  ]);

  log('[Seed] MSEReady sample workspace created successfully.');
}

// Run when executed directly as `node src/utils/seed.js`
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  runSeed()
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}
