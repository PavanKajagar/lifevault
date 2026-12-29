# MY DIGITAL LIFE VAULT

> **Everything Important in Your Life. One Secure Place.**

A comprehensive, secure personal and family digital document management web application (PWA) for organizing lifetime educational, identity, family, medical, financial, travel, examination, career, media, handwritten note, property, legal, and certificate records.

## Live Preview
- **GitHub Pages (HTTPS, Chrome & Mobile ready):** https://pavankajagar.github.io/lifevault/

## What Was Fixed & Upgraded
1. **Upload Permissions & Raw Error Leak Fixed**
   - Removed raw JSON error dumping (`operationType: write`) from the UI. Every failure now displays clear, actionable messages (e.g., permission check, session expiry, storage capacity, or network interruption).
   - Fixed edge-case security-rule rejections caused by UTF-8 byte lengths on Indian-language titles/filenames, MIME parameters (`text/plain;charset=utf-8`), dangling folder/family-member references, and unnormalized email lists.
   - Added chunk upload retry with exponential backoff, abort/cancel controls, and automatic orphan-record cleanup on interrupted uploads.
2. **Removed Arbitrary 500 MB Storage Limit**
   - Replaced the hardcoded 500 MB limit with a **multi-provider scalable storage architecture**:
     - **Private Vault Storage**: Lossless chunked storage raised to **25 MB per file** (55 chunks × 500 KB) inside private ACL-governed subcollections (1 GiB free-tier database capacity on Starter Tier).
     - **Google Drive Cloud Storage (Resumable)**: Least-privilege (`drive.file` scope only) integration storing large PDFs, scans, high-res photos, and **videos up to 100 GB per file** inside a dedicated **LifeVault Documents** folder in your own Google Drive (uses your real Google account quota: 15 GB free, 100 GB – 5 TB / 5,000 GB+ with Google One).
     - **Configurable Storage Budget**: Adjustable display capacity presets in **Settings** (`1 GB`, `10 GB`, `15 GB`, `50 GB`, `100 GB`, `200 GB`, `500 GB`, `1 TB`, `2 TB`, `5 TB`).
   - *Honesty note:* Storage capacity is never falsely claimed as unlimited; real capacity depends on your linked cloud provider, account plan, and billing tier.
3. **16 Integrated Vault Sections**
   1. Dashboard (KPIs for Total Docs, Used & Available Storage, Recent Uploads, Recently Viewed, Favourites, Upcoming Exams, Travel, Expiries, Family Overview)
   2. My Education (School, Pre-University, UG, PG, Additional Qualifications + custom categories)
   3. Identity & Personal Documents (masked ID numbers, front/back scans, reveal timer, expiry alerts)
   4. Family Documents (independent profiles with per-document View Only / Can Edit sharing)
   5. Medical Records (patient filter, hospital/doctor metadata, chronological timeline, non-diagnostic notice)
   6. Financial & Banking Documents (credential safety blocker for PINs/CVVs/OTPs/passwords)
   7. Travel & Bookings (Train/Bus/Flight/Other, PNR, booking status & refund details)
   8. Examination Centre (hall tickets, schedules, fees, results, rank cards, interview letters)
   9. Professional & Career
   10. Photos, Signatures & Media (thumbnails without modifying originals, video playback, full-screen view, zoom, rotate, Image Studio editor)
   11. Handwritten Notes (dedicated section with subject/topic folders, OCR, tags & personal text notes)
   12. Property & Legal Documents
   13. Important Certificates
   14. Other Documents
   15. Archive (Archive & Trash recovery)
   16. Settings (Storage capacity, Google Drive connect/disconnect, auto-lock, backups, audit logs)
4. **Installable Progressive Web App (PWA)**
   - Works on Chrome, Android, iPhone, Windows, Mac, and tablets with a privacy-safe app-shell service worker (never caches private documents, API responses, or auth tokens).

## Local Development

```bash
bun install
bun run typecheck
bun run build
bun run dev
```

To run the Express backend server (`server.js`):

```bash
bun run build
npm start
```

## Environment Variables
Copy `.env.example` to `.env` (never commit `.env` or any secrets to GitHub):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | Frontend (public build-time) | Enables Google Drive resumable storage (`drive.file` scope only) for large PDFs, photos & videos up to 100 GB/file. |
| `GEMINI_API_KEY` | Backend (`server.js`) | Optional — enables AI document classification on `/api/ai/classify` (falls back to offline classifier if unset). |
| `DOWNLOAD_SIGNING_SECRET` | Backend (`server.js`) | Secret for signing short-lived 5-minute single-document download tokens. |
| `PORT` | Backend (`server.js`) | Server port (defaults to `8080`). |

### How to Increase Storage Capacity
1. **Option A — Connect Google Drive (Free 15 GB → 5 TB / 5,000 GB+ via Google One)**
   - Create an **OAuth 2.0 Web Client ID** in Google Cloud Console (`APIs & Services > Credentials`) with your live origin (`https://pavankajagar.github.io` and `http://localhost:5173`) under **Authorized JavaScript origins**.
   - Set `VITE_GOOGLE_CLIENT_ID` in your build environment (or GitHub Actions repository secret/variable) and rebuild.
   - Open **Settings → Google Drive Cloud Storage → Connect Google Drive Storage**.
   - The app requests **only** `https://www.googleapis.com/auth/drive.file`, so it never accesses your emails or unrelated Drive files.
2. **Option B — Upgrade Google Cloud Project for Private Bucket Storage**
   - Starter Tier projects cap Firestore at 1 GiB free tier and do not enable Firebase Storage / Cloud Storage buckets by default. Upgrading to standard billing enables Firebase Storage / Cloud Storage buckets for terabyte-scale private storage and removes single-region Cloud Run limits.

## Security Rules & Architecture
- Firestore security rules live in [`firestore.rules`](./firestore.rules) with strict owner-only access on personal collections, verified-email sharing (`sharedWithEmails` read-only, `sharedWithEditorEmails` metadata-only edits), strict schema/type/size validation, no public reads, and default deny on unmatched paths.
- Remember to review and verify rules before broadly sharing the application with untrusted users.
- Never commit API keys, service-account JSON files, `.env` files, or private documents to Git.
