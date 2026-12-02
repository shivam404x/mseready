# MSEReady Production Deployment Guide

This guide covers deploying **MSEReady** using **Vercel** (Frontend), **Render** (Backend API), **MongoDB Atlas** (Database), and **Cloudflare R2 / AWS S3** (Private Document Storage).

---

## 1. Database Setup — MongoDB Atlas

1. Create a free or dedicated cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with `readWrite` permissions on the `mseready` database.
3. Configure Network Access (IP allowlist for your Render egress IPs or `0.0.0.0/0` with strong TLS & credentials).
4. Copy the SRV connection string:
   ```
   mongodb+srv://<username>:<password>@<cluster-url>/mseready?retryWrites=true&w=majority
   ```
5. Ensure `USE_IN_MEMORY_DB=false` in production (the server explicitly rejects `USE_IN_MEMORY_DB=true` outside `NODE_ENV=test`).

---

## 2. Private Object Storage — AWS S3 or Cloudflare R2

> **Security Rule:** Never mark the bucket public. Keep Block Public Access enabled. Documents are accessed strictly via short-lived presigned URLs (`SIGNED_URL_TTL_SECONDS=120`).

1. Create a private bucket (e.g., `mseready-private-docs`).
2. Create an IAM user / R2 API token with `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` scoped to that bucket.
3. Configure bucket CORS to allow `GET` from your Vercel frontend origin if using inline previews.
4. Set backend environment variables:
   - `STORAGE_DRIVER=s3`
   - `S3_BUCKET=mseready-private-docs`
   - `S3_REGION=auto` (or `ap-south-1` for AWS Mumbai)
   - `S3_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com` (omit for standard AWS S3)
   - `S3_ACCESS_KEY_ID=...`
   - `S3_SECRET_ACCESS_KEY=...`
   - `S3_FORCE_PATH_STYLE=true`

---

## 3. Backend Deployment — Render

A ready-to-use blueprint is included at `mseready/backend/render.yaml`.

1. Connect your GitHub repository to Render and create a **Web Service**:
   - **Root Directory**: `mseready/backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
2. Set required environment variables in Render Dashboard:
   - `NODE_ENV=production`
   - `PORT=5001`
   - `MONGODB_URI=<MongoDB Atlas URI>`
   - `CLIENT_ORIGIN=https://your-mseready-app.vercel.app`
   - `APP_BASE_URL=https://your-mseready-api.onrender.com`
   - `JWT_ACCESS_SECRET` (64+ char random secret)
   - `JWT_REFRESH_SECRET` (64+ char random secret)
   - `SIGNED_URL_SECRET` (64+ char random secret)
   - S3/R2 variables from Step 2
   - Optional SMTP variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`)
3. Verify deployment by visiting `https://your-mseready-api.onrender.com/api/health`. Expect HTTP `200` with `"database": "connected"`.

---

## 4. Frontend Deployment — Vercel

1. Import the repository in Vercel:
   - **Root Directory**: `mseready/frontend`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
2. `mseready/frontend/vercel.json` is preconfigured with SPA rewrites so React Router routes (`/dashboard`, `/transactions/:id`, etc.) work on direct refresh.
3. Set Environment Variable in Vercel:
   - `VITE_API_BASE_URL=https://your-mseready-api.onrender.com/api`
4. Deploy and update `CLIENT_ORIGIN` on Render to match your live Vercel domain.

---

## 5. Post-Deployment Verification Checklist

- [ ] `GET /api/health` returns `200` and `"database": "connected"`.
- [ ] Register a test user, verify login & refresh token rotation.
- [ ] Create a business profile & buyer with valid GSTIN.
- [ ] Create a transaction, upload a PDF document, and confirm the signed URL downloads privately.
- [ ] Export a Case Pack PDF and confirm it downloads cleanly.
- [ ] Confirm CORS headers only allow your Vercel origin.
- [ ] Seed or promote an Admin user directly in MongoDB (`role: "admin"`).
