# LIFEVAULT

> **One Family. One Digital Vault. A Lifetime of Records.**

All-in-one personal and family digital document management web application built with **React**, **TypeScript**, **Tailwind CSS**, **Express**, **Firebase Auth (Google Sign-In)**, and **Firestore Enterprise**.

## Live Preview
- Hosted via **GitHub Pages**: https://pavankajagar.github.io/lifevault/

## Key Features
- **17 Integrated Modules**: Dashboard, My Documents, Education (10th–PG + custom categories), Identity & Government IDs (front/back + masked reveal), Medical & Health (with timeline & non-diagnostic notice), Family (independent profiles & 12 folders each), Travel (Train/Flight/Bus/Other), Examinations, Finance (with credential safety guard), Career & Employment, Property & Vehicles, Photos & Handwriting (with **Image Studio**), Notes & Personal Records, Reminders & Unified Calendar, Favourites, Archive & Trash, Settings & Security.
- **Lossless Chunked Document Storage**: Original-quality PDF/image uploads (up to 10 MB/file) stored privately inside Firestore subcollections (`/documents/{docId}/chunks/{chunkId}`), governed directly by each parent document's ACL for instant sharing revocation.
- **Client-side OCR & Smart Classification**: Built-in `tesseract.js` OCR (English, Hindi, Kannada, Tamil, Telugu) and optional Gemini AI classification (`GEMINI_API_KEY` on `server.js`) with deterministic local fallback.
- **Security**: Google Sign-In, verified-email sharing, masked ID numbers with confirmation reveal + auto-re-mask timer, inactivity auto-lock, SHA-256 duplicate detection, and append-only server-timestamped activity logs.
- **Data Portability**: Full-vault, filtered, and metadata-only ZIP export (`fflate`) plus JSON restore.

## Local Development

```bash
bun install
bun run dev
```

For the full Express backend server (`server.js`):

```bash
bun run build
npm start
```

### Optional Environment Variables (Express Backend)
- `GEMINI_API_KEY`: Enables live Gemini document classification on `/api/ai/classify`.
- `DOWNLOAD_SIGNING_SECRET`: Secret used to sign temporary 5-minute download links.
- `PORT`: Server port (defaults to `8080`).

## Security Rules
Prototype Firestore security rules live in `firestore.rules` (audited at **4/5**) and are paired with the data schema in `firebase-blueprint.json`. Review them carefully before broadly sharing the application.
