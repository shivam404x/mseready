# MSEReady

**Prepare the proof. Move the claim forward.**

MSEReady is a document-readiness SaaS workspace built for Indian micro and small businesses facing delayed B2B payments. It helps businesses organize purchase orders, tax invoices, delivery challans, e-way bills, delivery proofs, buyer acknowledgements, correspondence, payment records, and chronological transaction timelines in one secure workspace.

> **Important Scope Disclaimer:** MSEReady organizes business transaction records and checks whether expected supporting documents have been uploaded. It **does not** provide legal advice, **does not** guarantee payment recovery, **does not** automatically file legal claims, and **is not** officially integrated with MSME Samadhaan.

---

## Key Capabilities

- **Authentication & RBAC**: JWT access + rotating refresh tokens, bcrypt password hashing, email verification, forgot/reset password, and role-based access (`business_owner`, `accountant`, `admin`).
- **Business & Buyer Directory**: Indian GSTIN and Udyam number validation, buyer transaction history, safe archiving & deletion guards.
- **Transaction Management**: Full CRUD, duplicate invoice/code prevention within business scope, automatic outstanding balance & status calculation (`Draft`, `Active`, `Partially Paid`, `Paid`, `Overdue`, `Archived`).
- **Private Document Vault**: Drag-and-drop multi-file upload across 9 categories (`PDF`, `JPG`, `JPEG`, `PNG`), magic-byte signature validation, version-preserving replacement, S3 / Cloudflare R2 private storage or local private disk fallback, and short-lived signed access URLs.
- **Rule-Based Completeness Checklist**: Evaluates uploaded document coverage and highlights missing records without making legal eligibility claims.
- **Chronological Timeline**: 10 structured event types with correction history audit trails.
- **Partial Payment Tracking**: Multiple payments per invoice with UTR/method tracking and automatic balance recalculation.
- **Case Pack PDF & Attachments ZIP**: 10-section branded PDF export labeling unavailable fields explicitly, plus downloadable ZIP of original attachments.
- **Reminders & Notifications**: Upcoming due dates, overdue invoices, and missing-document alerts (in-app + optional SMTP email only when configured and user-consented).
- **Professional Workspace**: Explicit invitation, granular permissions, and immediate access revocation for Chartered Accountants and advisors.
- **Admin Console**: Usage metrics, storage telemetry, user lifecycle controls, and privacy-safe audit logs.

---

## Project Structure

```text
mseready/
├── .env.example
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── render.yaml
│   ├── src/
│   │   ├── config/          # Environment & MongoDB connection
│   │   ├── controllers/     # REST controllers
│   │   ├── middleware/      # JWT auth, RBAC, Zod validate, upload, rate limiting
│   │   ├── models/          # 12 Mongoose schemas
│   │   ├── routes/          # Express routers
│   │   ├── services/        # Storage (S3/local signed URLs), PDFKit, checklist, email, plans
│   │   ├── utils/           # Seed script
│   │   └── validators/      # Zod validation schemas
│   └── tests/               # Automated API test suite
├── documentation/
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_SCHEMA.md
│   ├── DEPLOYMENT_GUIDE.md
│   └── TESTING_REPORT.md
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vercel.json
    └── src/
        ├── api/             # Axios client + refresh interceptor
        ├── components/      # AppShell, modals, status badges, disclaimers
        ├── context/         # Auth, Business scope, Toast notifications
        └── pages/           # Landing, Auth, Dashboard, Transactions, Vault, Admin, etc.
```

---

## Local Development Setup

### 1. Prerequisites
- Node.js 20+
- MongoDB (local MongoDB Community Server or MongoDB Atlas cluster)

### 2. Configure Environment Variables
```bash
cp mseready/backend/.env.example mseready/backend/.env
cp mseready/frontend/.env.example mseready/frontend/.env
```
Edit `mseready/backend/.env` to set `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `SIGNED_URL_SECRET`.

### 3. Install Dependencies
```bash
npm --prefix mseready/backend install
npm --prefix mseready/frontend install
```

### 4. Seed Sample Data (Optional)
```bash
npm --prefix mseready/backend run seed
```
Seeded sample accounts (for local evaluation only):
- Business Owner: `owner@mseready.in` / `Demo@1234`
- Accountant: `ca@mseready.in` / `Demo@1234`
- Platform Admin: `admin@mseready.in` / `Demo@1234`

### 5. Run Backend & Frontend
```bash
# Terminal 1 - API Server (port 5001)
npm --prefix mseready/backend run dev

# Terminal 2 - Vite Frontend (port 5173)
npm --prefix mseready/frontend run dev
```

### 6. Run Automated Backend Tests :-
```bash
npm --prefix mseready/backend test
```
*(Uses `mongodb-memory-server` strictly for isolated automated tests.)*
