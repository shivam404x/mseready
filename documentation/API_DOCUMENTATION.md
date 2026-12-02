# MSEReady REST API Documentation

Base URL (Local): `http://localhost:5001/api`  
Authentication: `Authorization: Bearer <accessToken>`

All responses follow a consistent JSON envelope:
```json
{
  "success": true,
  "data": { ... },
  "message": "Optional human-readable summary"
}
```
Errors return appropriate HTTP status codes (`400`, `401`, `403`, `404`, `409`, `429`, `500`) with `{ "success": false, "error": "..." }`.

---

## 1. Public & Health
- `GET /api/health` — Database & server health check (`200` healthy / `503` degraded).
- `GET /api/plans` — Public subscription tier catalog & integration status booleans.
- `POST /api/contact` — Submit landing-page contact inquiry (`name`, `email`, `company`, `message`).

## 2. Authentication & Profile (`/api/auth`)
- `POST /api/auth/register` — Register `business_owner` or `accountant` account (admin cannot self-register).
- `POST /api/auth/login` — Authenticate and issue JWT access + refresh tokens.
- `POST /api/auth/refresh` — Rotate refresh token and obtain fresh access token.
- `POST /api/auth/logout` — Revoke current refresh token.
- `POST /api/auth/forgot-password` — Generate 1-hour password reset token.
- `POST /api/auth/reset-password` — Reset password using token and revoke active sessions.
- `POST /api/auth/verify-email` / `GET /api/auth/verify-email?token=...` — Verify account email.
- `POST /api/auth/resend-verification` — Regenerate email verification token.
- `GET /api/auth/me` — Fetch authenticated user profile.
- `PATCH /api/auth/profile` — Update name, phone, jobTitle, and notification consent preferences.
- `POST /api/auth/change-password` — Change password with current password check.

## 3. Dashboard (`/api/dashboard`)
- `GET /api/dashboard` — Query params: `businessId`, `status`, `search`, `dateFrom`, `dateTo`, `sortBy`, `sortOrder`, `page`, `limit`. Returns live DB KPIs, status distribution, upcoming due dates, recent activity, and paginated transactions.

## 4. Businesses (`/api/businesses`)
- `GET /api/businesses` — List owned and explicitly shared businesses (`?includeArchived=true`).
- `POST /api/businesses` — Create business profile (validates Indian GSTIN & Udyam format).
- `PUT /api/businesses/:id` — Update business profile (owner only).
- `PATCH /api/businesses/:id/archive` — Archive or restore business (owner only).
- `DELETE /api/businesses/:id` — Permanently delete business if no transactions exist.

## 5. Buyers (`/api/buyers`)
- `GET /api/buyers` — Search, filter, and paginate buyers across authorized businesses.
- `POST /api/buyers` — Create buyer with Indian GSTIN validation.
- `GET /api/buyers/:id` — Get buyer details + linked transaction history.
- `PUT /api/buyers/:id` — Update buyer details.
- `PATCH /api/buyers/:id/archive` — Archive or restore buyer.
- `DELETE /api/buyers/:id` — Delete buyer if no linked transactions exist.

## 6. Transactions & Case Packs (`/api/transactions`)
- `GET /api/transactions` — Search, filter (`status`, `buyerId`, `dateFrom`, `dateTo`), sort, paginate.
- `POST /api/transactions` — Create transaction, auto-compute balances, seed initial timeline events.
- `GET /api/transactions/:id` — Full workspace payload (`transaction`, `business`, `buyer`, `documents`, `payments`, `timeline`, `checklist`, `access`).
- `PUT /api/transactions/:id` — Update transaction details and recalculate balances.
- `PATCH /api/transactions/:id/archive` — Archive or restore transaction.
- `DELETE /api/transactions/:id` — Permanently delete transaction and its private documents (owner only).
- `POST /api/transactions/:id/follow-up` — Log a follow-up reminder event to the timeline.
- `GET /api/transactions/:id/case-pack/pdf` — Stream generated 10-section Case Pack PDF.
- `GET /api/transactions/:id/case-pack/attachments` — Stream ZIP archive of original uploaded documents.

## 7. Private Documents (`/api/documents`)
- `GET /api/documents` — List documents across accessible businesses (`category`, `transactionId`, `search`).
- `POST /api/documents/upload` — Multipart upload (`files[]`, `transactionId`, `category`, `title`). Validates extension, MIME, and file magic bytes (`PDF`, `JPEG`, `PNG`).
- `PATCH /api/documents/:id` — Rename or re-categorize document.
- `POST /api/documents/:id/replace` — Replace file while preserving prior version metadata in `replaceHistory`.
- `DELETE /api/documents/:id` — Soft-delete metadata and purge stored objects.
- `GET /api/documents/:id/signed-url` — Issue short-lived (`SIGNED_URL_TTL_SECONDS`, default 120s) signed URL (`?disposition=inline|attachment`).
- `GET /api/documents/signed/:token` — Private local fallback streaming endpoint verifying HMAC signature & expiry.

## 8. Timeline (`/api/timeline`)
- `GET /api/timeline` — Query timeline events (`transactionId`, `businessId`, `eventType`).
- `POST /api/timeline/transaction/:transactionId` — Add chronological event or note.
- `PATCH /api/timeline/:id` — Correct event while appending previous values + reason to `correctionHistory`.

## 9. Payments (`/api/payments`)
- `GET /api/payments/transaction/:transactionId` — List payments for a transaction.
- `POST /api/payments/transaction/:transactionId` — Record partial/full payment, recalculate balances & status, log timeline event.
- `DELETE /api/payments/:id` — Remove payment entry and recalculate transaction balance.

## 10. Notifications (`/api/notifications`)
- `GET /api/notifications` — Paginated in-app notifications + `unreadCount` + `smtpConfigured`.
- `POST /api/notifications/evaluate` — Evaluate due dates, overdue invoices, and missing documents.
- `PATCH /api/notifications/:id/read` — Mark notification read.
- `PATCH /api/notifications/read-all` — Mark all notifications read.

## 11. Professional Workspaces (`/api/workspaces`)
- `GET /api/workspaces` — Owned memberships, authorized client workspaces, and pending invites.
- `POST /api/workspaces/invite` — Invite accountant/advisor by email with granular permissions.
- `POST /api/workspaces/invitations/:id/respond` — Accept or decline workspace invite.
- `PATCH /api/workspaces/memberships/:id` — Update member permissions (owner only).
- `POST /api/workspaces/memberships/:id/revoke` — Immediately revoke member access (owner only).
- `GET /api/workspaces/clients/:businessId/export-csv` — Export client transaction & readiness summary CSV.

## 12. Subscriptions (`/api/subscriptions`)
- `GET /api/subscriptions` — Active plan, catalog, real DB usage counts, and `paymentProviderConfigured`.
- `POST /api/subscriptions/request` — Switch to Free Starter or record upgrade intent (never fakes paid activation).

## 13. Administration (`/api/admin`, role: `admin` only)
- `GET /api/admin/overview` — Aggregate user, business, transaction, storage, config, and audit log telemetry.
- `GET /api/admin/users` — Paginated user list (sensitive hashes/tokens excluded).
- `PATCH /api/admin/users/:id/status` — Activate or suspend user account.
- `GET /api/admin/reports/usage-csv` — Download aggregate platform usage report CSV.
