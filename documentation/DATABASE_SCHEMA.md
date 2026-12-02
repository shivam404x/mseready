# MSEReady Database Schema (MongoDB + Mongoose)

MSEReady uses **12 Mongoose models** with strict ownership boundaries, compound indexes, and field-level protection for secrets and private storage keys.

| Model | Collection | Key Relationships & Indexes | Purpose |
| :--- | :--- | :--- | :--- |
| **User** | `users` | `email` (unique index), `role`, `status` | Authentication, hashed passwords (`select: false`), refresh token families, email verification, notification consent preferences. |
| **Business** | `businesses` | `ownerId` -> `User`, `(ownerId, isArchived)` | Supplier MSME profile, validated Indian GSTIN & Udyam numbers, address, bank metadata. |
| **Buyer** | `buyers` | `businessId` -> `Business`, `(businessId, companyName)` | B2B customer directory, validated optional GSTIN, contacts, soft-archive flag. |
| **Transaction** | `transactions` | `businessId` -> `Business`, `buyerId` -> `Buyer`, unique `(businessId, transactionCode)`, partial unique `(businessId, invoiceNumber)` | Core receivable record, invoice/due dates, auto-computed `outstandingAmount` & status. |
| **Document** | `documents` | `businessId`, `transactionId` -> `Transaction`, `(transactionId, isDeleted, category)` | 9-category document metadata, SHA-256 hash, `storageKey` (`select: false`), version & `replaceHistory`. |
| **TimelineEvent** | `timelineevents` | `transactionId` -> `Transaction`, `(transactionId, eventDate)` | Chronological events with immutable `correctionHistory` array preserving prior values. |
| **Payment** | `payments` | `transactionId` -> `Transaction`, `(transactionId, paymentDate)` | Partial/full payment receipts (`NEFT`, `RTGS`, `IMPS`, `UPI`, etc.) triggering balance recalculation. |
| **Notification** | `notifications` | `userId` -> `User`, `dedupeKey`, `(userId, isRead, createdAt)` | In-app reminders (`upcoming_due`, `overdue_invoice`, `missing_documents`) & email delivery log. |
| **Workspace** | `workspaces` | `businessId` (unique), `ownerId` -> `User` | Collaboration container created per Business profile. |
| **WorkspaceMembership** | `workspacememberships` | `workspaceId`, `businessId`, `userId`, `(userId, status)` | Explicit invitations, granular permissions (`viewTransactions`, `editTransactions`, `uploadDocuments`, `exportCasePack`, `manageBuyers`), and revocation tracking. |
| **Subscription** | `subscriptions` | `userId` (unique) | Plan assignment (`free_starter`, `pay_per_case`, `monthly_workspace`, `professional_workspace`), monthly export counters. |
| **AuditLog** | `auditlogs` | `actorId`, `businessId`, `action`, `createdAt` | Privacy-safe operational audit trail (excludes passwords, tokens, and private file keys). |
