import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(configPath)
  ? JSON.parse(fs.readFileSync(configPath, 'utf8'))
  : {};

// Runtime HMAC signing secret for short-lived single-document download tokens
const SIGNING_SECRET =
  process.env.DOWNLOAD_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

let adminDb = null;
let adminAuth = null;

function initAdmin() {
  if (!firebaseConfig.projectId) return false;
  try {
    const app = getApps().length
      ? getApps()[0]
      : initializeApp({
          credential: applicationDefault(),
          projectId: firebaseConfig.projectId,
        });
    adminAuth = getAuth(app);
    adminDb = firebaseConfig.firestoreDatabaseId
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);
    return true;
  } catch (err) {
    console.warn('Firebase Admin SDK not initialized with ADC:', err?.message || err);
    return false;
  }
}

const adminReady = initAdmin();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=()');
  next();
});

// Verify Firebase ID Token middleware for protected backend endpoints
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Missing bearer token.' });
  }
  if (!adminAuth) {
    return res.status(503).json({ error: 'Backend token verification is unavailable.' });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function signDownloadToken(payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyDownloadToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', SIGNING_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Deterministic smart classifier fallback (works offline and without API keys)
function localClassifyDocument({ fileName = '', ocrText = '' }) {
  const text = `${fileName} ${ocrText}`.toLowerCase();
  const rules = [
    { match: /aadhaar|aadhar|uidai|unique identification/, department: 'identity', category: 'Aadhaar Card', isSensitive: true, title: 'Aadhaar Card' },
    { match: /permanent account|income tax department|\bpan\b/, department: 'identity', category: 'PAN Card', isSensitive: true, title: 'PAN Card' },
    { match: /voter|election commission|epic/, department: 'identity', category: 'Voter ID', isSensitive: true, title: 'Voter ID Card' },
    { match: /driving licen|transport department|\bdl\b/, department: 'identity', category: 'Driving Licence', isSensitive: true, title: 'Driving Licence' },
    { match: /passport|republic of india/, department: 'identity', category: 'Passport', isSensitive: true, title: 'Passport' },
    { match: /ration card/, department: 'identity', category: 'Ration Card', isSensitive: true, title: 'Ration Card' },
    { match: /birth certificate/, department: 'identity', category: 'Birth Certificate', isSensitive: false, title: 'Birth Certificate' },
    { match: /caste certificate|income certificate|domicile|ews|residence certificate/, department: 'identity', category: 'Government Certificate', isSensitive: false, title: 'Government Certificate' },
    { match: /sslc|10th|tenth|secondary school/, department: 'education', category: 'School Education', subCategory: '10th Marks Card', isSensitive: false, title: '10th / SSLC Marks Card' },
    { match: /\bpuc\b|12th|pre-university|11th|migration/, department: 'education', category: 'Pre-University Education', subCategory: '12th / PUC Certificate', isSensitive: false, title: 'PUC / 12th Certificate' },
    { match: /b\.?e\.?|b\.?tech|b\.?sc|b\.?com|undergraduate|semester|consolidated|provisional degree/, department: 'education', category: 'Undergraduate Education', subCategory: 'Degree / Semester Record', isSensitive: false, title: 'Undergraduate Record' },
    { match: /m\.?tech|m\.?sc|m\.?com|mba|mca|postgraduate|research paper|dissertation/, department: 'education', category: 'Postgraduate Education', subCategory: 'PG Record', isSensitive: false, title: 'Postgraduate Record' },
    { match: /rbi|nabard|upsc|kpsc|ibps|ssc|gate|coursera|udemy|workshop|webinar/, department: 'education', category: 'Additional Education', subCategory: 'Certificate / Competitive Exam', isSensitive: false, title: 'Course / Competitive Exam Certificate' },
    { match: /irctc|pnr|train ticket|indian railways/, department: 'travel', category: 'Train Travel', isSensitive: false, title: 'Train Ticket (IRCTC)' },
    { match: /boarding pass|flight|airline|indigo|air india|spicejet|vistara|akasa/, department: 'travel', category: 'Flight Travel', isSensitive: false, title: 'Flight Ticket / Boarding Pass' },
    { match: /ksrtc|redbus|bus ticket|sleeper|volvo/, department: 'travel', category: 'Bus Travel', isSensitive: false, title: 'Bus Ticket' },
    { match: /hotel|resort|booking\.com|makemytrip|visa|itinerary/, department: 'travel', category: 'Other Travel', isSensitive: false, title: 'Travel / Hotel Booking' },
    { match: /hall ticket|admit card|rank card|answer key|syllabus|previous question|interview call|selection letter/, department: 'exams', category: 'Competitive Examinations', isSensitive: false, title: 'Examination Document' },
    { match: /blood|cbc|thyroid|hba1c|diabetes|lipid|liver function|kidney|x-ray|mri|ct scan|ultrasound|ecg|cardiac|prescription|discharge|vaccin|dental|eye exam|lab report|pathology/, department: 'medical', category: 'Medical Report', isSensitive: false, title: 'Medical / Lab Report' },
    { match: /form\s*16|itr|income tax return|bank statement|passbook|fixed deposit|fd receipt|recurring deposit|loan|emi|mutual fund|demat|credit card|insurance policy|lic|premium receipt/, department: 'finance', category: 'Financial Record', isSensitive: false, title: 'Financial Record' },
    { match: /resume|\bcv\b|offer letter|appointment|relieving|salary slip|payslip|experience cert|promotion|internship/, department: 'career', category: 'Employment Record', isSensitive: false, title: 'Career / Employment Document' },
    { match: /sale deed|rental agreement|khata|land record|property tax|building plan|electricity bill|water bill/, department: 'property', category: 'Property', isSensitive: false, title: 'Property Document' },
    { match: /registration cert|\brc book\b|pollution|puc cert|vehicle insurance|road tax|service record/, department: 'property', category: 'Vehicles', isSensitive: false, title: 'Vehicle Document' },
    { match: /signature|sign\b/, department: 'photos', category: 'Scanned Signatures', isSensitive: false, title: 'Signature Image' },
    { match: /passport.?photo|photo|portrait/, department: 'photos', category: 'Passport-size Photographs', isSensitive: false, title: 'Photograph' },
    { match: /handwritten|diary|notebook|notes/, department: 'photos', category: 'Handwritten Notes', isSensitive: false, title: 'Handwritten Note' },
    { match: /warranty|invoice|receipt|subscription|gas bill|marriage cert/, department: 'notes', category: 'Bills & Receipts', isSensitive: false, title: 'Personal Record / Receipt' },
  ];

  const found = rules.find((r) => r.match.test(text));
  const yearMatch = text.match(/\b(19|20)\d{2}\b/);
  const dateMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  return {
    provider: 'local-heuristics',
    department: found?.department || 'documents',
    category: found?.category || 'General Document',
    subCategory: found?.subCategory || '',
    title: found?.title || fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Document',
    isSensitive: Boolean(found?.isSensitive),
    documentDate: dateMatch?.[1] || (yearMatch ? `${yearMatch[0]}-01-01` : ''),
    expiryDate: '',
    issuingAuthority: '',
    confidence: found ? 0.78 : 0.35,
  };
}

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'lifevault',
    adminSdkReady: adminReady,
    geminiConfigured: Boolean(GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/capabilities', (req, res) => {
  res.json({
    ocr: 'client-tesseract',
    aiClassifier: GEMINI_API_KEY ? 'gemini' : 'local-heuristics',
    geminiConfigured: Boolean(GEMINI_API_KEY),
    scheduledCloudBackupConfigured: false,
    livePnrApiConfigured: false,
    signedDownloadLinksReady: adminReady,
    storageEngine: 'hybrid-firestore-and-gdrive',
    maxFileSizeBytes: 25 * 1024 * 1024,
    driveMaxFileSizeBytes: 100 * 1024 * 1024 * 1024,
  });
});

app.post('/api/ai/classify', requireAuth, async (req, res) => {
  const { fileName = '', mimeType = '', ocrText = '' } = req.body || {};
  const trimmedText = String(ocrText).slice(0, 4000);
  const safeName = String(fileName).slice(0, 200);

  if (GEMINI_API_KEY) {
    try {
      const prompt = `Classify this personal/family vault document for an Indian user. Return ONLY valid JSON with keys: department (one of: education, identity, medical, travel, exams, finance, career, property, photos, handwritten, certificates, notes, documents), category (short string), subCategory (short string), title (clean human title), isSensitive (boolean), documentDate (YYYY-MM-DD or empty), expiryDate (YYYY-MM-DD or empty), issuingAuthority (string or empty), confidence (0..1). Do NOT diagnose diseases or store passwords/PINs/CVVs/OTPs.
Filename: ${safeName}
MIME: ${String(mimeType).slice(0, 80)}
Extracted text:
${trimmedText}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
          }),
        }
      );
      if (response.ok) {
        const data = await response.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = JSON.parse(raw);
        const validDepts = new Set(['documents', 'education', 'identity', 'medical', 'family', 'travel', 'exams', 'finance', 'career', 'property', 'photos', 'handwritten', 'certificates', 'notes']);
        return res.json({
          department: typeof parsed.department === 'string' && validDepts.has(parsed.department) ? parsed.department : 'documents',
          category: typeof parsed.category === 'string' ? parsed.category.slice(0, 120) : 'General Document',
          subCategory: typeof parsed.subCategory === 'string' ? parsed.subCategory.slice(0, 120) : '',
          title: typeof parsed.title === 'string' ? parsed.title.slice(0, 200) : safeName,
          isSensitive: Boolean(parsed.isSensitive),
          documentDate: typeof parsed.documentDate === 'string' ? parsed.documentDate.slice(0, 20) : '',
          expiryDate: typeof parsed.expiryDate === 'string' ? parsed.expiryDate.slice(0, 20) : '',
          issuingAuthority: typeof parsed.issuingAuthority === 'string' ? parsed.issuingAuthority.slice(0, 200) : '',
          confidence: typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.7,
          provider: 'gemini',
        });
      }
    } catch (err) {
      console.warn('Gemini classification failed, using local classifier:', err?.message);
    }
  }

  return res.json(localClassifyDocument({ fileName: safeName, ocrText: trimmedText }));
});

// Mint short-lived (5 min) single-document download link after verifying ID token & ownership/sharing
app.post('/api/documents/:docId/download-link', requireAuth, async (req, res) => {
  if (!adminDb) {
    return res.status(503).json({ error: 'Signed link service unavailable in this environment.' });
  }
  const { docId } = req.params;
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(docId)) {
    return res.status(400).json({ error: 'Invalid document ID.' });
  }
  const side = req.body?.side === 'back' ? 'back' : 'front';
  const disposition = req.body?.disposition === 'inline' ? 'inline' : 'attachment';
  try {
    const snap = await adminDb.collection('documents').doc(docId).get();
    if (!snap.exists) return res.status(404).json({ error: 'Document not found.' });
    const docData = snap.data();
    const uid = req.user.uid;
    const email = (req.user.email || '').toLowerCase();
    const emailVerified = req.user.email_verified === true;
    const sharedEmails = [
      ...(Array.isArray(docData.sharedWithEmails) ? docData.sharedWithEmails : []),
      ...(Array.isArray(docData.sharedWithEditorEmails) ? docData.sharedWithEditorEmails : []),
    ].map((e) => String(e).toLowerCase());
    const allowed =
      docData.ownerId === uid ||
      (emailVerified &&
        docData.visibility === 'shared' &&
        email &&
        sharedEmails.includes(email));
    if (!allowed) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    const expiresAt = Date.now() + 5 * 60 * 1000;
    const token = signDownloadToken({ docId, side, disposition, uid, email, emailVerified, exp: expiresAt });
    return res.json({
      url: `/api/documents/${encodeURIComponent(docId)}/file?token=${encodeURIComponent(token)}`,
      expiresAt: new Date(expiresAt).toISOString(),
    });
  } catch (err) {
    console.error('download-link error:', err);
    return res.status(500).json({ error: 'Could not generate download link.' });
  }
});

// Stream raw document bytes using short-lived signed token (no public URLs, no caching)
app.get('/api/documents/:docId/file', async (req, res) => {
  if (!adminDb) {
    return res.status(503).json({ error: 'File delivery unavailable.' });
  }
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(req.params.docId)) {
    return res.status(400).json({ error: 'Invalid document ID.' });
  }
  const payload = verifyDownloadToken(String(req.query.token || ''));
  if (!payload || payload.docId !== req.params.docId) {
    return res.status(403).json({ error: 'Invalid or expired download link.' });
  }
  try {
    const snap = await adminDb.collection('documents').doc(payload.docId).get();
    if (!snap.exists) return res.status(404).json({ error: 'Document not found.' });
    const docData = snap.data();

    // Re-verify access at download time so revocation takes effect immediately
    const sharedEmails = [
      ...(Array.isArray(docData.sharedWithEmails) ? docData.sharedWithEmails : []),
      ...(Array.isArray(docData.sharedWithEditorEmails) ? docData.sharedWithEditorEmails : []),
    ].map((e) => String(e).toLowerCase());
    const stillAllowed =
      docData.ownerId === payload.uid ||
      (payload.emailVerified === true &&
        docData.visibility === 'shared' &&
        payload.email &&
        sharedEmails.includes(String(payload.email).toLowerCase()));
    if (!stillAllowed) {
      return res.status(403).json({ error: 'Access revoked.' });
    }

    const isBack = payload.side === 'back';
    const fileName = String(isBack ? docData.backFileName || 'back-file' : docData.fileName || 'document')
      .replace(/["\\;\r\n\x00-\x1f]/g, '_');
    const rawMime = String(isBack ? docData.backMimeType || 'application/octet-stream' : docData.mimeType || 'application/octet-stream');
    const mimeType = /^[a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+$/.test(rawMime)
      ? rawMime
      : 'application/octet-stream';

    const chunkSnap = await adminDb
      .collection('documents')
      .doc(payload.docId)
      .collection('chunks')
      .where('side', '==', payload.side)
      .get();

    const chunks = chunkSnap.docs
      .map((d) => d.data())
      .sort((a, b) => (a.index || 0) - (b.index || 0));

    if (!chunks.length) {
      return res.status(404).json({ error: 'Document content not found.' });
    }
    const buffers = chunks.map((c) => Buffer.from(c.data, 'base64'));
    const fullBuffer = Buffer.concat(buffers);

    const safeInlineTypes = new Set([
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
    ]);
    const finalDisposition =
      payload.disposition === 'inline' && safeInlineTypes.has(mimeType.toLowerCase())
        ? 'inline'
        : 'attachment';

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Length', String(fullBuffer.length));
    res.setHeader('Content-Disposition', `${finalDisposition}; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', 'sandbox');
    return res.send(fullBuffer);
  } catch (err) {
    console.error('file delivery error:', err);
    return res.status(500).json({ error: 'Failed to retrieve file.' });
  }
});

// Serve built SPA static assets
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false }));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API route not found.' });
    }
    return res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.status(200).send('LifeVault server is running. Build frontend with npm run build.');
  });
}

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`LifeVault running at http://localhost:${PORT}`);
});
