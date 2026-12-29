// Human-readable error translation — NEVER leak raw JSON, tokens, paths, or backend traces to UI.

export type ErrorContext = 'upload' | 'download' | 'preview' | 'delete' | 'update' | 'auth' | 'drive' | 'general';

function extractCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const obj = err as { code?: unknown; status?: unknown; message?: unknown };
  if (typeof obj.code === 'string') return obj.code.toLowerCase();
  if (typeof obj.status === 'number') return String(obj.status);
  if (typeof obj.message === 'string') {
    const msg = obj.message.toLowerCase();
    if (msg.includes('permission') || msg.includes('insufficient')) return 'permission-denied';
    if (msg.includes('unauthenticated') || msg.includes('401') || msg.includes('token expired')) return 'unauthenticated';
    if (msg.includes('quota') || msg.includes('resource-exhausted') || msg.includes('storage')) return 'resource-exhausted';
    if (msg.includes('not-found') || msg.includes('404')) return 'not-found';
    if (msg.includes('network') || msg.includes('unavailable') || msg.includes('failed to fetch')) return 'unavailable';
    if (msg.includes('exceeds') || msg.includes('too large')) return 'file-too-large';
    if (msg.includes('cancel') || msg.includes('abort')) return 'cancelled';
    if (msg.includes('popup')) return 'popup-blocked';
  }
  return '';
}

export function toUserFriendlyMessage(err: unknown, context: ErrorContext = 'general'): string {
  // Log internally for developer debugging without showing raw details to users
  if (typeof console !== 'undefined') {
    const rawMsg = err instanceof Error ? err.message : String(err);
    console.warn(`[LifeVault:${context}]`, rawMsg.slice(0, 400));
  }

  const code = extractCode(err);

  if (code === 'cancelled') {
    return context === 'upload' ? 'Upload cancelled.' : 'Operation cancelled.';
  }

  if (code === 'file-too-large') {
    return 'File size exceeds the supported limit for the selected storage provider.';
  }

  if (code === 'permission-denied' || code.includes('permission')) {
    switch (context) {
      case 'upload':
        return 'Upload failed. Please check your permissions and make sure you are signed in to your vault.';
      case 'download':
      case 'preview':
        return 'Access denied. You do not have permission to view this document.';
      case 'delete':
        return 'Delete failed. Only the document owner can remove this record.';
      case 'update':
        return 'Could not save changes. Please verify your permissions and try again.';
      case 'drive':
        return 'Google Drive access needs attention. Please reconnect your Google Drive account in Settings.';
      default:
        return 'Action could not be completed due to insufficient permissions. Please sign in and try again.';
    }
  }

  if (code === 'unauthenticated' || code === '401' || code.includes('auth/')) {
    if (code === 'popup-blocked' || code.includes('popup')) {
      return 'Sign-in window was blocked or closed. Please allow popups and try again.';
    }
    if (context === 'drive') {
      return 'Your Google Drive connection expired. Please reconnect in Settings.';
    }
    return 'Your session has expired. Please sign in with Google again to continue.';
  }

  if (code === 'resource-exhausted' || code.includes('quota')) {
    return 'Storage limit or daily quota reached. Free up space, switch to Google Drive storage, or increase capacity in Settings.';
  }

  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return context === 'upload'
      ? 'Connection interrupted during upload. Your file was not lost — please tap Retry.'
      : 'Connection needs attention. Please check your internet and try again.';
  }

  if (code === 'not-found' || code === '404') {
    return context === 'download' || context === 'preview'
      ? 'Document file could not be found. It may have been moved or deleted.'
      : 'The requested item could not be found.';
  }

  // If the error was already a clean, short, non-JSON user-authored message, allow it
  if (err instanceof Error) {
    const m = err.message.trim();
    const looksTechnical =
      m.startsWith('{') ||
      m.includes('operationType') ||
      m.includes('authInfo') ||
      m.includes('firestore') ||
      m.includes('firebase') ||
      m.includes('googleapis') ||
      m.includes('FirebaseError') ||
      m.includes('PERMISSION_DENIED') ||
      m.includes('stack') ||
      m.length > 180;
    if (m && !looksTechnical) return m;
  }

  switch (context) {
    case 'upload':
      return 'Upload failed. Please verify the file and try again.';
    case 'download':
      return 'Download failed. Please try again.';
    case 'preview':
      return 'Preview could not be loaded. Try downloading the original file instead.';
    case 'delete':
      return 'Could not delete this item. Please try again.';
    case 'update':
      return 'Could not save your changes. Please try again.';
    case 'drive':
      return 'Storage connection needs attention. Please check Google Drive in Settings.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

/**
 * Truncate a string so its UTF-8 byte length does not exceed maxBytes.
 * Prevents silent security-rule rejection on Kannada, Hindi, Tamil, Telugu, emoji, or em-dash text.
 */
export function truncateUtf8Bytes(input: string, maxBytes: number): string {
  const str = String(input || '');
  if (!str || maxBytes <= 0) return '';
  const encoder = new TextEncoder();
  if (encoder.encode(str).length <= maxBytes) return str;
  let bytes = 0;
  let result = '';
  for (const ch of str) {
    const len = encoder.encode(ch).length;
    if (bytes + len > maxBytes) break;
    result += ch;
    bytes += len;
  }
  return result;
}

/**
 * Normalize a browser MIME type into a clean `type/subtype` token accepted by storage and security rules.
 */
export function normalizeMimeType(raw?: string, fileName?: string): string {
  const cleaned = String(raw || '').split(';')[0].trim().toLowerCase();
  if (/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(cleaned) && cleaned.length <= 120) {
    return cleaned;
  }
  const ext = (fileName || '').split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    heic: 'image/heic',
    heif: 'image/heif',
    bmp: 'image/bmp',
    svg: 'image/svg+xml',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    txt: 'text/plain',
    csv: 'text/csv',
    zip: 'application/zip',
  };
  return map[ext] || 'application/octet-stream';
}

export function sanitizeEmailList(raw: string[] | string): string[] {
  const arr = Array.isArray(raw) ? raw : String(raw || '').split(',');
  const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
  const out = new Set<string>();
  for (const item of arr) {
    const clean = String(item || '').trim().toLowerCase();
    if (clean && clean.length <= 200 && emailRe.test(clean)) {
      out.add(clean);
    }
    if (out.size >= 10) break;
  }
  return Array.from(out);
}
