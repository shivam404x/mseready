import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'true';

const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
import bcrypt from 'bcryptjs';

let app;
let ownerToken;
let ownerRefreshToken;
let accountantToken;
let adminToken;
let outsiderToken;
let businessId;
let buyerId;
let transactionId;
let documentId;
let timelineEventId;
let membershipId;

function makePdfBuffer(label = 'Test Document') {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >> endobj\n%% ${label}\n%%EOF\n`,
    'utf8'
  );
}

test.before(async () => {
  await connectDatabase();
  app = createApp();

  // Seed a platform admin directly (admin cannot be self-registered publicly)
  const adminHash = await bcrypt.hash('Admin@1234', 10);
  await User.create({
    name: 'Test Admin',
    email: 'admin@test.mseready.in',
    passwordHash: adminHash,
    role: 'admin',
    isEmailVerified: true,
  });
});

test.after(async () => {
  await disconnectDatabase();
});

test('1. Health check endpoint returns healthy status', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.database, 'connected');
});

test('2. Registration, Email Verification, Login, Refresh Rotation & Protected Route', async () => {
  // Unauthenticated access blocked
  const unauth = await request(app).get('/api/dashboard');
  assert.equal(unauth.status, 401);

  // Register Business Owner
  const regOwner = await request(app).post('/api/auth/register').send({
    name: 'Aarav Mehta',
    email: 'owner@test.mseready.in',
    password: 'Password123',
    role: 'business_owner',
  });
  assert.equal(regOwner.status, 201);
  assert.ok(regOwner.body.data.accessToken);
  assert.ok(regOwner.body.data.refreshToken);
  assert.ok(regOwner.body.data.devVerificationToken);
  ownerToken = regOwner.body.data.accessToken;
  ownerRefreshToken = regOwner.body.data.refreshToken;

  // Verify Email
  const verifyRes = await request(app)
    .post('/api/auth/verify-email')
    .send({ token: regOwner.body.data.devVerificationToken });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.body.data.user.isEmailVerified, true);

  // Register Accountant & Outsider
  const regAcct = await request(app).post('/api/auth/register').send({
    name: 'CA Neha Joshi',
    email: 'ca@test.mseready.in',
    password: 'Password123',
    role: 'accountant',
  });
  assert.equal(regAcct.status, 201);
  accountantToken = regAcct.body.data.accessToken;

  const regOut = await request(app).post('/api/auth/register').send({
    name: 'Outsider Owner',
    email: 'outsider@test.mseready.in',
    password: 'Password123',
    role: 'business_owner',
  });
  assert.equal(regOut.status, 201);
  outsiderToken = regOut.body.data.accessToken;

  // Refresh session rotates token
  const refreshRes = await request(app)
    .post('/api/auth/refresh')
    .send({ refreshToken: ownerRefreshToken });
  assert.equal(refreshRes.status, 200);
  assert.notEqual(refreshRes.body.data.refreshToken, ownerRefreshToken);
  ownerToken = refreshRes.body.data.accessToken;
  ownerRefreshToken = refreshRes.body.data.refreshToken;

  // Admin login
  const adminLogin = await request(app).post('/api/auth/login').send({
    email: 'admin@test.mseready.in',
    password: 'Admin@1234',
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.data.accessToken;
});

test('3. Business and Buyer Creation + Indian GSTIN Validation', async () => {
  // Invalid GSTIN rejected
  const badGst = await request(app)
    .post('/api/businesses')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      legalName: 'Mehta Fasteners LLP',
      gstin: 'INVALID123',
    });
  assert.equal(badGst.status, 400);

  // Valid Business created
  const bizRes = await request(app)
    .post('/api/businesses')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      legalName: 'Mehta Fasteners LLP',
      tradeName: 'Mehta Fasteners',
      gstin: '27AABCM1234A1Z5',
      udyamNumber: 'UDYAM-MH-19-0012345',
      enterpriseCategory: 'Micro',
      email: 'billing@mehtafasteners.in',
      address: { city: 'Pune', state: 'Maharashtra', pincode: '411001' },
    });
  assert.equal(bizRes.status, 201);
  businessId = bizRes.body.data.business._id;

  // Invalid Buyer GSTIN rejected
  const badBuyer = await request(app)
    .post('/api/buyers')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      businessId,
      companyName: 'Kaveri Infra Ltd',
      gstin: '27BAD',
    });
  assert.equal(badBuyer.status, 400);

  // Valid Buyer created
  const buyerRes = await request(app)
    .post('/api/buyers')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      businessId,
      companyName: 'Kaveri Infra Ltd',
      gstin: '27AAACK9988L1Z1',
      contactPerson: 'Sandeep Rao',
      email: 'accounts@kaveriinfra.in',
      phone: '+91 98200 11223',
    });
  assert.equal(buyerRes.status, 201);
  buyerId = buyerRes.body.data.buyer._id;
});

test('4. Transaction Creation, Duplicate Prevention & Partial Payment Calculations', async () => {
  // Create Transaction
  const txRes = await request(app)
    .post('/api/transactions')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      businessId,
      buyerId,
      poNumber: 'PO-KAV-2026-09',
      invoiceNumber: 'MF/2026/001',
      invoiceAmount: 100000,
      paymentReceivedAmount: 0,
      invoiceDate: '2026-10-01',
      paymentDueDate: '2026-11-15',
      description: 'Supply of industrial fasteners',
    });
  assert.equal(txRes.status, 201);
  transactionId = txRes.body.data.transaction._id;
  assert.equal(txRes.body.data.transaction.outstandingAmount, 100000);

  // Duplicate invoice number within same business rejected
  const dupTx = await request(app)
    .post('/api/transactions')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      businessId,
      buyerId,
      invoiceNumber: 'MF/2026/001',
      invoiceAmount: 50000,
      invoiceDate: '2026-10-05',
      paymentDueDate: '2026-11-20',
    });
  assert.equal(dupTx.status, 409);

  // Invalid excessive payment rejected
  const badPay = await request(app)
    .post(`/api/payments/transaction/${transactionId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      amount: 150000,
      paymentDate: '2026-11-18',
      method: 'NEFT',
    });
  assert.equal(badPay.status, 400);

  // Record two partial payments
  const pay1 = await request(app)
    .post(`/api/payments/transaction/${transactionId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      amount: 40000,
      paymentDate: '2026-11-18',
      method: 'NEFT',
      referenceNumber: 'UTR001',
    });
  assert.equal(pay1.status, 201);
  assert.equal(pay1.body.data.transaction.outstandingAmount, 60000);
  assert.equal(pay1.body.data.transaction.status, 'Partially Paid');

  const pay2 = await request(app)
    .post(`/api/payments/transaction/${transactionId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      amount: 25000,
      paymentDate: '2026-11-22',
      method: 'RTGS',
      referenceNumber: 'UTR002',
    });
  assert.equal(pay2.status, 201);
  assert.equal(pay2.body.data.transaction.paymentReceivedAmount, 65000);
  assert.equal(pay2.body.data.transaction.outstandingAmount, 35000);
});

test('5. Private Document Upload, Validation, Signed URL Access, Replace & Checklist', async () => {
  // Reject spoofed file with invalid magic bytes
  const spoofed = await request(app)
    .post('/api/documents/upload')
    .set('Authorization', `Bearer ${ownerToken}`)
    .field('transactionId', transactionId)
    .field('category', 'Invoice')
    .attach('files', Buffer.from('not a real pdf'), {
      filename: 'fake.pdf',
      contentType: 'application/pdf',
    });
  assert.equal(spoofed.status, 400);

  // Upload real PDF Invoice & PO
  const upRes = await request(app)
    .post('/api/documents/upload')
    .set('Authorization', `Bearer ${ownerToken}`)
    .field('transactionId', transactionId)
    .field('category', 'Invoice')
    .attach('files', makePdfBuffer('Invoice MF/2026/001'), {
      filename: 'Invoice_001.pdf',
      contentType: 'application/pdf',
    });
  assert.equal(upRes.status, 201);
  documentId = upRes.body.data.documents[0]._id;

  // Replace document preserves version bump
  const repRes = await request(app)
    .post(`/api/documents/${documentId}/replace`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .attach('file', makePdfBuffer('Invoice MF/2026/001 v2'), {
      filename: 'Invoice_001_v2.pdf',
      contentType: 'application/pdf',
    });
  assert.equal(repRes.status, 200);
  assert.equal(repRes.body.data.document.version, 2);

  // Outsider cannot obtain signed URL
  const outsiderDoc = await request(app)
    .get(`/api/documents/${documentId}/signed-url`)
    .set('Authorization', `Bearer ${outsiderToken}`);
  assert.equal(outsiderDoc.status, 403);

  // Owner gets short-lived signed URL and downloads PDF bytes
  const signedRes = await request(app)
    .get(`/api/documents/${documentId}/signed-url`)
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(signedRes.status, 200);
  const urlPath = new URL(signedRes.body.data.signedUrl).pathname;
  const fileDownload = await request(app).get(urlPath);
  assert.equal(fileDownload.status, 200);
  assert.match(fileDownload.headers['content-type'], /application\/pdf/);

  // Checklist shows Invoice available and missing docs clearly
  const detailRes = await request(app)
    .get(`/api/transactions/${transactionId}`)
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(detailRes.status, 200);
  assert.ok(detailRes.body.data.checklist.completeDocuments.includes('Tax Invoice'));
  assert.ok(detailRes.body.data.checklist.missingDocuments.includes('Delivery Proof / POD'));
  assert.match(detailRes.body.data.checklist.disclaimer, /does not constitute legal advice/i);
});

test('6. Timeline Events, Audit Trail Correction & Case Pack PDF/ZIP Export', async () => {
  const evRes = await request(app)
    .post(`/api/timeline/transaction/${transactionId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      eventType: 'Goods dispatched',
      title: 'Dispatched via VRL Logistics',
      description: 'LR No. 77812',
      eventDate: '2026-10-02',
    });
  assert.equal(evRes.status, 201);
  timelineEventId = evRes.body.data.event._id;

  const corrRes = await request(app)
    .patch(`/api/timeline/${timelineEventId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      title: 'Dispatched via VRL Logistics (LR #77819)',
      reason: 'Corrected LR number typo',
    });
  assert.equal(corrRes.status, 200);
  assert.equal(corrRes.body.data.event.isCorrected, true);
  assert.equal(corrRes.body.data.event.correctionHistory.length, 1);

  // Export Case Pack PDF
  const pdfRes = await request(app)
    .get(`/api/transactions/${transactionId}/case-pack/pdf`)
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(pdfRes.status, 200);
  assert.match(pdfRes.headers['content-type'], /application\/pdf/);
  assert.equal(pdfRes.body.slice(0, 4).toString(), '%PDF');

  // Export Attachments ZIP
  const zipRes = await request(app)
    .get(`/api/transactions/${transactionId}/case-pack/attachments`)
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(zipRes.status, 200);
  assert.match(zipRes.headers['content-type'], /application\/zip/);
});

test('7. Professional Workspace Sharing & Immediate Revocation', async () => {
  // Accountant has NO access before explicit invite & accept
  const preAccess = await request(app)
    .get(`/api/transactions/${transactionId}`)
    .set('Authorization', `Bearer ${accountantToken}`);
  assert.equal(preAccess.status, 403);

  // Owner invites accountant
  const invRes = await request(app)
    .post('/api/workspaces/invite')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      businessId,
      invitedEmail: 'ca@test.mseready.in',
      role: 'accountant',
      permissions: {
        viewTransactions: true,
        editTransactions: false,
        uploadDocuments: true,
        exportCasePack: true,
        manageBuyers: false,
      },
    });
  assert.equal(invRes.status, 201);
  membershipId = invRes.body.data.membership._id;

  // Accountant accepts invite
  const accRes = await request(app)
    .post(`/api/workspaces/invitations/${membershipId}/respond`)
    .set('Authorization', `Bearer ${accountantToken}`)
    .send({ action: 'accept' });
  assert.equal(accRes.status, 200);

  // Accountant can now view transaction & export CSV summary, but CANNOT edit transaction
  const canView = await request(app)
    .get(`/api/transactions/${transactionId}`)
    .set('Authorization', `Bearer ${accountantToken}`);
  assert.equal(canView.status, 200);

  const cannotEdit = await request(app)
    .put(`/api/transactions/${transactionId}`)
    .set('Authorization', `Bearer ${accountantToken}`)
    .send({ notes: 'Unauthorized edit' });
  assert.equal(cannotEdit.status, 403);

  const csvSummary = await request(app)
    .get(`/api/workspaces/clients/${businessId}/export-csv`)
    .set('Authorization', `Bearer ${accountantToken}`);
  assert.equal(csvSummary.status, 200);

  // Owner revokes access -> immediately blocked
  const revRes = await request(app)
    .post(`/api/workspaces/memberships/${membershipId}/revoke`)
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(revRes.status, 200);

  const postRevoke = await request(app)
    .get(`/api/transactions/${transactionId}`)
    .set('Authorization', `Bearer ${accountantToken}`);
  assert.equal(postRevoke.status, 403);
});

test('8. Dashboard Real DB Aggregation, Reminders & Admin Console RBAC', async () => {
  // Dashboard reflects real transaction totals
  const dashRes = await request(app)
    .get('/api/dashboard')
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.data.kpis.totalTransactions, 1);
  assert.equal(dashRes.body.data.kpis.totalInvoiceValue, 100000);
  assert.equal(dashRes.body.data.kpis.pendingPaymentsAmount, 35000);
  assert.equal(dashRes.body.data.kpis.documentsUploaded, 1);

  // Evaluate notifications
  const evalNotif = await request(app)
    .post('/api/notifications/evaluate')
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(evalNotif.status, 200);
  assert.ok(evalNotif.body.data.created >= 1);

  // Non-admin blocked from /api/admin
  const nonAdmin = await request(app)
    .get('/api/admin/overview')
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(nonAdmin.status, 403);

  // Admin overview exposes stats without passwords or private storage keys
  const adminRes = await request(app)
    .get('/api/admin/overview')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminRes.status, 200);
  assert.ok(adminRes.body.data.usageStats.totalUsers >= 4);
  assert.equal(adminRes.body.data.usageStats.totalTransactions, 1);

  const adminUsers = await request(app)
    .get('/api/admin/users')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminUsers.status, 200);
  for (const u of adminUsers.body.data.users) {
    assert.equal(u.passwordHash, undefined);
    assert.equal(u.refreshTokens, undefined);
  }
});

test('9. One-click Demo Login auto-seeds & signs in for all 3 profiles', async () => {
  for (const role of ['business_owner', 'accountant', 'admin']) {
    const res = await request(app).post('/api/auth/demo-login').send({ role });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.role, role);
    assert.ok(res.body.data.accessToken);
    assert.ok(res.body.data.refreshToken);
  }

  const invalidRole = await request(app)
    .post('/api/auth/demo-login')
    .send({ role: 'superuser' });
  assert.equal(invalidRole.status, 400);
});
