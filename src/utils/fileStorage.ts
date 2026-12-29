import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { zipSync, strToU8 } from 'fflate';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CHUNK_RAW_BYTES } from '../constants';
import type { DocumentRecord, FamilyMember } from '../types';
import { deleteFileFromDrive, downloadFileFromDrive } from '../services/googleDrive';
import { toUserFriendlyMessage } from './errors';

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function computeSha256(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generates a small JPEG thumbnail data URL (< 35 KB) purely for gallery previews.
 * The original file bytes are NEVER modified or compressed.
 */
export async function generateImageThumbnailDataUrl(file: Blob, maxEdge = 320): Promise<string> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return '';
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });
      const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
      return dataUrl.length <= 45000 ? dataUrl : '';
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return '';
  }
}

async function retryWithBackoff<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      // Do not retry deterministic permission or validation errors
      if (msg.includes('permission') || msg.includes('insufficient') || msg.includes('abort')) {
        throw err;
      }
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, i)));
      }
    }
  }
  throw lastErr;
}

export async function uploadFileChunks(params: {
  ownerId: string;
  docId: string;
  side: 'front' | 'back';
  file: Blob;
  isReplacement?: boolean;
  startChunkIndex?: number;
  signal?: AbortSignal;
  onProgress?: (pct: number, chunkIndex: number) => void;
}): Promise<number> {
  const {
    ownerId,
    docId,
    side,
    file,
    isReplacement = false,
    startChunkIndex = 0,
    signal,
    onProgress,
  } = params;
  const raw = new Uint8Array(await file.arrayBuffer());
  const totalChunks = Math.max(1, Math.ceil(raw.length / CHUNK_RAW_BYTES));
  const now = new Date().toISOString();
  const chunksCol = collection(db, 'documents', docId, 'chunks');

  const existingIds = new Set<string>();
  if (isReplacement || startChunkIndex > 0) {
    try {
      const snap = await getDocs(query(chunksCol, where('side', '==', side)));
      snap.docs.forEach((d) => existingIds.add(d.id));
    } catch {
      // Proceed cleanly with setDoc for missing chunks
    }
  }

  for (let i = startChunkIndex; i < totalChunks; i++) {
    if (signal?.aborted) {
      const abortErr = new Error('Upload cancelled.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    const start = i * CHUNK_RAW_BYTES;
    const end = Math.min(raw.length, start + CHUNK_RAW_BYTES);
    const slice = raw.subarray(start, end);
    const chunkId = `${side}_${i}`;
    const ref = doc(db, 'documents', docId, 'chunks', chunkId);
    const b64 = bytesToBase64(slice);

    try {
      await retryWithBackoff(async () => {
        if (existingIds.has(chunkId)) {
          await updateDoc(ref, {
            data: b64,
            sizeBytes: slice.length,
          });
        } else {
          await setDoc(ref, {
            ownerId,
            docId,
            side,
            index: i,
            data: b64,
            sizeBytes: slice.length,
            createdAt: now,
          });
        }
      }, 3);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `documents/${docId}/chunks/${chunkId}`);
    }
    onProgress?.(Math.round(((i + 1) / totalChunks) * 100), i + 1);
  }

  return totalChunks;
}

export async function deleteTrailingChunks(
  docId: string,
  side: 'front' | 'back',
  keepCount: number
): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'documents', docId, 'chunks'), where('side', '==', side))
    );
    const batch = writeBatch(db);
    let count = 0;
    snap.docs.forEach((d) => {
      const idx = (d.data() as { index?: number }).index ?? 0;
      if (idx >= keepCount) {
        batch.delete(d.ref);
        count++;
      }
    });
    if (count > 0) await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `documents/${docId}/chunks`);
  }
}

export async function deleteFileChunks(
  docId: string,
  side?: 'front' | 'back'
): Promise<void> {
  try {
    const chunksCol = collection(db, 'documents', docId, 'chunks');
    const q = side ? query(chunksCol, where('side', '==', side)) : query(chunksCol);
    const snap = await getDocs(q);
    if (snap.empty) return;
    // Commit in batches of 400 to stay safely below Firestore's 500-op batch cap
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `documents/${docId}/chunks`);
  }
}

export async function fetchDocumentBytes(
  docId: string,
  side: 'front' | 'back' = 'front',
  docRec?: Pick<DocumentRecord, 'storageProvider' | 'driveFileId' | 'driveBackFileId'>
): Promise<Uint8Array> {
  if (docRec?.storageProvider === 'gdrive') {
    const driveId = side === 'back' ? docRec.driveBackFileId : docRec.driveFileId;
    if (!driveId) throw new Error('File link is missing for this Google Drive document.');
    try {
      const blob = await downloadFileFromDrive(driveId);
      return new Uint8Array(await blob.arrayBuffer());
    } catch (err) {
      throw new Error(toUserFriendlyMessage(err, 'drive'));
    }
  }

  try {
    const snap = await getDocs(
      query(collection(db, 'documents', docId, 'chunks'), where('side', '==', side))
    );
    if (snap.empty) throw new Error('Document file could not be found in storage.');
    const parts = snap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index)
      .map((c) => base64ToBytes(c.data));
    const totalLen = parts.reduce((acc, p) => acc + p.length, 0);
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const p of parts) {
      merged.set(p, offset);
      offset += p.length;
    }
    return merged;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `documents/${docId}/chunks`);
  }
}

export async function fetchDocumentBlobUrl(
  docId: string,
  mimeType: string,
  side: 'front' | 'back' = 'front',
  docRec?: Pick<DocumentRecord, 'storageProvider' | 'driveFileId' | 'driveBackFileId'>
): Promise<string> {
  const bytes = await fetchDocumentBytes(docId, side, docRec);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType || 'application/octet-stream' });
  return URL.createObjectURL(blob);
}

export async function downloadDocumentOriginal(
  docRec: DocumentRecord,
  side: 'front' | 'back' = 'front'
): Promise<void> {
  const isBack = side === 'back';
  const url = await fetchDocumentBlobUrl(
    docRec.id,
    isBack ? docRec.backMimeType || 'application/octet-stream' : docRec.mimeType,
    side,
    docRec
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = isBack ? docRec.backFileName || `${docRec.title}-back` : docRec.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function runClientOcr(
  fileOrBlob: Blob,
  language: string = 'eng',
  onProgress?: (pct: number) => void
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(language, undefined, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });
  try {
    const result = await worker.recognize(fileOrBlob);
    return (result.data.text || '').trim().slice(0, 32000);
  } finally {
    await worker.terminate();
  }
}

export async function exportVaultAsZip(params: {
  documents: DocumentRecord[];
  familyMembers: FamilyMember[];
  extraMetadata: Record<string, unknown>;
  zipName: string;
  includeFiles?: boolean;
  onProgress?: (msg: string) => void;
}): Promise<void> {
  const { documents, familyMembers, extraMetadata, zipName, includeFiles = true, onProgress } = params;
  const memberMap = new Map(familyMembers.map((m) => [m.id, m.name]));
  const files: Record<string, Uint8Array> = {};

  files['metadata.json'] = strToU8(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'My Digital Life Vault',
        version: '2.0.0',
        documentCount: documents.length,
        documents: documents.map((d) => ({
          ...d,
          sensitiveNumber: d.sensitiveNumber ? maskSensitiveNumber(d.sensitiveNumber) : undefined,
        })),
        familyMembers,
        ...extraMetadata,
      },
      null,
      2
    )
  );

  if (includeFiles) {
    for (let i = 0; i < documents.length; i++) {
      const d = documents[i];
      onProgress?.(`Packing ${i + 1}/${documents.length}: ${d.title}`);
      const safeMember = (memberMap.get(d.familyMemberId || '') || 'Unassigned').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeDept = (d.department || 'documents').replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeName = (d.fileName || `${d.id}.bin`).replace(/[/\\:*?"<>|]/g, '_');
      try {
        const bytes = await fetchDocumentBytes(d.id, 'front', d);
        files[`files/${safeMember}/${safeDept}/${d.id.slice(0, 6)}_${safeName}`] = bytes;
        if ((d.backChunkCount && d.backChunkCount > 0) || d.driveBackFileId) {
          const backBytes = await fetchDocumentBytes(d.id, 'back', d);
          const backName = (d.backFileName || `${d.id}_back.bin`).replace(/[/\\:*?"<>|]/g, '_');
          files[`files/${safeMember}/${safeDept}/${d.id.slice(0, 6)}_back_${backName}`] = backBytes;
        }
      } catch (err) {
        console.warn(`Skipping unavailable bytes for ${d.title}:`, err);
      }
    }
  }

  onProgress?.('Compressing archive...');
  const zipped = zipSync(files, { level: 0 });
  const blob = new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipName.endsWith('.zip') ? zipName : `${zipName}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val >= 100 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
}

export function maskSensitiveNumber(raw?: string): string {
  if (!raw) return '';
  const clean = raw.trim();
  if (clean.length <= 4) return '•'.repeat(clean.length);
  const tail = clean.slice(-4);
  const head = clean.slice(0, clean.length - 4).replace(/[a-zA-Z0-9]/g, 'X');
  return `${head}${tail}`;
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function getExpiryBadge(expiryDate?: string): { label: string; className: string } | null {
  const days = daysUntil(expiryDate);
  if (days === null) return null;
  if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, className: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' };
  if (days === 0) return { label: 'Expires today', className: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' };
  if (days <= 30) return { label: `Expires in ${days}d`, className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' };
  if (days <= 90) return { label: `Due in ${days}d`, className: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300' };
  return null;
}

export async function removeDocumentRecord(docRec: DocumentRecord): Promise<void> {
  if (docRec.storageProvider === 'gdrive') {
    if (docRec.driveFileId) {
      try {
        await deleteFileFromDrive(docRec.driveFileId);
      } catch (err) {
        console.warn('Could not delete Drive primary file:', err);
      }
    }
    if (docRec.driveBackFileId) {
      try {
        await deleteFileFromDrive(docRec.driveBackFileId);
      } catch (err) {
        console.warn('Could not delete Drive back file:', err);
      }
    }
  } else {
    await deleteFileChunks(docRec.id);
  }

  const verSnap = await getDocs(
    query(
      collection(db, 'documentVersions'),
      where('ownerId', '==', docRec.ownerId),
      where('docId', '==', docRec.id)
    )
  );
  const batch = writeBatch(db);
  verSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'documents', docRec.id));
  await batch.commit();
}

export async function deleteSingleDocSafe(path: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, path, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${path}/${id}`);
  }
}
