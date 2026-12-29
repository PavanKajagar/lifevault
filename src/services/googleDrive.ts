// Scalable Google Drive storage engine using least-privilege `drive.file` scope.
// Supports resumable multipart uploads (large PDFs, images, scans, videos),
// pause/resume/retry via byte-range Content-Range headers, and real storage quota reporting.

import { fetchWorkspaceApi, getAccessToken, hasValidAccessToken } from './googleAuth';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const VAULT_FOLDER_NAME = 'LifeVault Documents';
const DRIVE_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MB multiples (256 KiB * 8) per Drive resumable spec

export interface DriveStorageQuota {
  limitBytes: number;
  usedBytes: number;
  usedInDriveBytes: number;
  remainingBytes: number;
}

export interface DriveUploadResult {
  fileId: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  webViewLink?: string;
}

let cachedFolderId: string | null = null;

export function clearDriveCache(): void {
  cachedFolderId = null;
}

export async function getDriveQuota(interactive = false): Promise<DriveStorageQuota | null> {
  if (!interactive && !hasValidAccessToken()) return null;
  const data = await fetchWorkspaceApi<{
    storageQuota?: { limit?: string; usage?: string; usageInDrive?: string };
  }>(`${DRIVE_API}/about?fields=storageQuota(limit,usage,usageInDrive)`, {}, { interactive });
  const q = data.storageQuota;
  if (!q) return null;
  const limitBytes = Number(q.limit || 0);
  const usedBytes = Number(q.usage || 0);
  const usedInDriveBytes = Number(q.usageInDrive || 0);
  return {
    limitBytes,
    usedBytes,
    usedInDriveBytes,
    remainingBytes: limitBytes > 0 ? Math.max(0, limitBytes - usedBytes) : 0,
  };
}

export async function ensureLifeVaultFolder(interactive = true): Promise<string> {
  if (cachedFolderId) {
    try {
      await fetchWorkspaceApi(`${DRIVE_API}/files/${encodeURIComponent(cachedFolderId)}?fields=id,trashed`, {}, { interactive });
      return cachedFolderId;
    } catch {
      cachedFolderId = null;
    }
  }

  const q = encodeURIComponent(
    `name='${VAULT_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const list = await fetchWorkspaceApi<{ files?: Array<{ id: string }> }>(
    `${DRIVE_API}/files?q=${q}&fields=files(id,name)&pageSize=5`,
    {},
    { interactive }
  );
  if (list.files && list.files.length > 0) {
    cachedFolderId = list.files[0].id;
    return cachedFolderId;
  }

  const created = await fetchWorkspaceApi<{ id: string }>(
    `${DRIVE_API}/files?fields=id`,
    {
      method: 'POST',
      body: JSON.stringify({
        name: VAULT_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    },
    { interactive }
  );
  cachedFolderId = created.id;
  return created.id;
}

/**
 * Resumable chunked upload to Google Drive with cancel support and retry from last committed byte.
 */
export async function uploadFileResumableToDrive(params: {
  file: Blob;
  fileName: string;
  mimeType: string;
  existingSessionUri?: string;
  startOffset?: number;
  signal?: AbortSignal;
  onProgress?: (pct: number, uploadedBytes: number, sessionUri: string) => void;
}): Promise<DriveUploadResult> {
  const { file, fileName, mimeType, signal, onProgress } = params;
  const token = await getAccessToken({ interactive: true });
  const totalBytes = file.size;

  let sessionUri = params.existingSessionUri || '';
  let offset = params.startOffset || 0;

  if (!sessionUri) {
    const folderId = await ensureLifeVaultFolder(true);
    const initRes = await fetch(`${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType || 'application/octet-stream',
        'X-Upload-Content-Length': String(totalBytes),
      },
      body: JSON.stringify({
        name: fileName,
        parents: [folderId],
        mimeType: mimeType || 'application/octet-stream',
      }),
      signal,
    });
    if (!initRes.ok) {
      if (initRes.status === 401) throw new Error('Your Google Drive session expired. Please reconnect in Settings.');
      if (initRes.status === 403) throw new Error('Google Drive storage quota or permissions need attention.');
      throw new Error('Could not start Google Drive upload. Please try again.');
    }
    sessionUri = initRes.headers.get('Location') || '';
    if (!sessionUri) {
      throw new Error('Google Drive did not return an upload session URL.');
    }
    offset = 0;
  } else if (offset > 0) {
    // Query Drive for the actual committed byte range before resuming
    const statusRes = await fetch(sessionUri, {
      method: 'PUT',
      headers: {
        'Content-Length': '0',
        'Content-Range': `bytes */${totalBytes}`,
      },
      signal,
    });
    if (statusRes.status === 200 || statusRes.status === 201) {
      const done = (await statusRes.json()) as { id: string; name: string; mimeType: string; size?: string; webViewLink?: string };
      return {
        fileId: done.id,
        name: done.name,
        sizeBytes: Number(done.size || totalBytes),
        mimeType: done.mimeType || mimeType,
        webViewLink: done.webViewLink,
      };
    }
    const range = statusRes.headers.get('Range');
    if (range) {
      const m = range.match(/bytes=0-(\d+)/);
      if (m) offset = Number(m[1]) + 1;
    } else {
      offset = 0;
    }
  }

  // Upload sequentially in 2 MB resumable chunks
  if (totalBytes === 0) {
    const res = await fetch(sessionUri, {
      method: 'PUT',
      headers: { 'Content-Type': mimeType || 'application/octet-stream', 'Content-Length': '0' },
      signal,
    });
    if (!res.ok) throw new Error('Could not finalize empty file upload.');
    const done = (await res.json()) as { id: string; name: string; mimeType: string; size?: string; webViewLink?: string };
    return {
      fileId: done.id,
      name: done.name,
      sizeBytes: 0,
      mimeType: done.mimeType || mimeType,
      webViewLink: done.webViewLink,
    };
  }

  while (offset < totalBytes) {
    if (signal?.aborted) {
      const abortErr = new Error('Upload cancelled.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    const end = Math.min(totalBytes, offset + DRIVE_CHUNK_BYTES);
    const slice = file.slice(offset, end);
    const res = await fetch(sessionUri, {
      method: 'PUT',
      headers: {
        'Content-Type': mimeType || 'application/octet-stream',
        'Content-Range': `bytes ${offset}-${end - 1}/${totalBytes}`,
      },
      body: slice,
      signal,
    });

    if (res.status === 308) {
      const range = res.headers.get('Range');
      if (range) {
        const m = range.match(/bytes=0-(\d+)/);
        offset = m ? Number(m[1]) + 1 : end;
      } else {
        offset = end;
      }
      onProgress?.(Math.min(99, Math.round((offset / totalBytes) * 100)), offset, sessionUri);
      continue;
    }

    if (res.status === 200 || res.status === 201) {
      const done = (await res.json()) as { id: string; name: string; mimeType: string; size?: string; webViewLink?: string };
      onProgress?.(100, totalBytes, sessionUri);
      return {
        fileId: done.id,
        name: done.name,
        sizeBytes: Number(done.size || totalBytes),
        mimeType: done.mimeType || mimeType,
        webViewLink: done.webViewLink,
      };
    }

    if (res.status === 401) throw new Error('Your Google Drive session expired. Please reconnect in Settings.');
    if (res.status === 403 || res.status === 507) {
      throw new Error('Google Drive storage capacity or permissions need attention.');
    }
    throw new Error('Upload interrupted. You can safely retry from where it paused.');
  }

  throw new Error('Upload did not complete cleanly. Please retry.');
}

export async function downloadFileFromDrive(fileId: string): Promise<Blob> {
  const token = await getAccessToken({ interactive: true });
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    throw new Error('Your Google Drive session expired. Please reconnect in Settings.');
  }
  if (res.status === 404) {
    throw new Error('This file could not be found in Google Drive.');
  }
  if (!res.ok) {
    throw new Error('Could not retrieve file from Google Drive.');
  }
  return await res.blob();
}

export async function deleteFileFromDrive(fileId: string): Promise<void> {
  await fetchWorkspaceApi(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' },
    { interactive: true }
  );
}
