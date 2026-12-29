import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Bell,
  Clock,
  Cloud,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  History,
  Image as ImageIcon,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  ScanText,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db, getIdTokenOrNull } from '../firebase';
import type { DocumentRecord, DocumentVersion, FamilyMember, Visibility } from '../types';
import {
  downloadDocumentOriginal,
  fetchDocumentBlobUrl,
  fetchDocumentBytes,
  formatBytes,
  formatDate,
  getExpiryBadge,
  maskSensitiveNumber,
  runClientOcr,
} from '../utils/fileStorage';
import { DEPARTMENT_OPTIONS, getCategoriesForDepartment, MAX_VAULT_DB_FILE_SIZE_BYTES } from '../constants';
import { ImageEditorModal } from './ImageEditorModal';
import { normalizeMimeType, sanitizeEmailList, toUserFriendlyMessage, truncateUtf8Bytes } from '../utils/errors';

interface Props {
  docRec: DocumentRecord;
  familyMembers: FamilyMember[];
  revealSeconds: number;
  signedLinksReady: boolean;
  onClose: () => void;
  onUpdate: (docId: string, patch: Partial<DocumentRecord>, logAction?: string) => Promise<void>;
  onReplaceFile: (docRec: DocumentRecord, file: Blob, fileName: string, mimeType: string, note: string, side: 'front' | 'back') => Promise<void>;
  onTrashOrDelete: (docRec: DocumentRecord, permanent: boolean) => Promise<void>;
  onCreateReminder: (docRec: DocumentRecord) => void;
  onToast: (msg: string) => void;
}

export const DocumentViewerModal: React.FC<Props> = ({
  docRec,
  familyMembers,
  revealSeconds,
  signedLinksReady,
  onClose,
  onUpdate,
  onReplaceFile,
  onTrashOrDelete,
  onCreateReminder,
  onToast,
}) => {
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [previewError, setPreviewError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  const [tab, setTab] = useState<'details' | 'edit' | 'versions' | 'ocr'>('details');
  const [versions, setVersions] = useState<DocumentVersion[]>([]);

  const [revealed, setRevealed] = useState(false);
  const [confirmRevealOpen, setConfirmRevealOpen] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [busyOcr, setBusyOcr] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const currentUid = auth.currentUser?.uid || '';
  const currentEmail = (auth.currentUser?.email || '').toLowerCase();
  const isOwner = Boolean(currentUid && currentUid === docRec.ownerId);
  const canEdit =
    isOwner ||
    Boolean(
      auth.currentUser?.emailVerified &&
        docRec.visibility === 'shared' &&
        (docRec.sharedWithEditorEmails || []).map((e) => e.toLowerCase()).includes(currentEmail)
    );

  // Edit form
  const [title, setTitle] = useState(docRec.title);
  const [department, setDepartment] = useState(docRec.department);
  const [category, setCategory] = useState(docRec.category);
  const [familyMemberId, setFamilyMemberId] = useState(docRec.familyMemberId || '');
  const [documentDate, setDocumentDate] = useState(docRec.documentDate || '');
  const [expiryDate, setExpiryDate] = useState(docRec.expiryDate || '');
  const [issuingAuthority, setIssuingAuthority] = useState(docRec.issuingAuthority || '');
  const [remarks, setRemarks] = useState(docRec.remarks || '');
  const [tagsInput, setTagsInput] = useState((docRec.tags || []).join(', '));
  const [visibility, setVisibility] = useState<Visibility>(docRec.visibility);
  const [sharedEmails, setSharedEmails] = useState((docRec.sharedWithEmails || []).join(', '));
  const [sharedEditorEmails, setSharedEditorEmails] = useState((docRec.sharedWithEditorEmails || []).join(', '));
  const [savingEdit, setSavingEdit] = useState(false);

  const activeMime = side === 'back' ? docRec.backMimeType || '' : docRec.mimeType || '';
  const activeName = side === 'back' ? docRec.backFileName || `${docRec.title}-back` : docRec.fileName;
  const activeSize = side === 'back' ? docRec.backSizeBytes || 0 : docRec.sizeBytes;
  const safeRasterTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp']);
  const isImage = safeRasterTypes.has(activeMime.toLowerCase());
  const isVideo = activeMime.toLowerCase().startsWith('video/');
  const isPdf = activeMime.toLowerCase() === 'application/pdf';
  const hasBack = Boolean(docRec.backChunkCount || docRec.driveBackFileId);
  const memberName = familyMembers.find((m) => m.id === docRec.familyMemberId)?.name || 'Primary Owner';
  const expiryBadge = getExpiryBadge(docRec.expiryDate);

  useEffect(() => {
    let alive = true;
    let createdUrl: string | null = null;
    setLoadingPreview(true);
    setPreviewError('');
    setBlobUrl(null);
    fetchDocumentBlobUrl(docRec.id, activeMime, side, docRec)
      .then((url) => {
        if (!alive) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch((err) => {
        if (alive) setPreviewError(toUserFriendlyMessage(err, docRec.storageProvider === 'gdrive' ? 'drive' : 'preview'));
      })
      .finally(() => {
        if (alive) setLoadingPreview(false);
      });
    return () => {
      alive = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [docRec.id, docRec.ownerId, docRec.version, docRec.storageProvider, docRec.driveFileId, docRec.driveBackFileId, activeMime, side]);

  useEffect(() => {
    if (!isOwner) {
      setVersions([]);
      return;
    }
    const q = query(
      collection(db, 'documentVersions'),
      where('ownerId', '==', docRec.ownerId),
      where('docId', '==', docRec.id)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentVersion, 'id'>) }))
          .sort((a, b) => b.versionNumber - a.versionNumber);
        setVersions(list);
      },
      () => {
        setVersions([]);
      }
    );
    return () => unsub();
  }, [docRec.id, docRec.ownerId, isOwner]);

  useEffect(() => {
    if (!revealed) return;
    setCountdown(revealSeconds || 30);
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setRevealed(false);
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [revealed, revealSeconds]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const cleanedEditors = visibility === 'shared' ? sanitizeEmailList(sharedEditorEmails) : [];
      const cleanedReaders =
        visibility === 'shared'
          ? Array.from(new Set([...sanitizeEmailList(sharedEmails), ...cleanedEditors])).slice(0, 10)
          : [];
      const patch: Partial<DocumentRecord> = {
        title: title.trim() || docRec.title,
        department,
        category,
        documentDate,
        expiryDate,
        issuingAuthority: issuingAuthority.trim(),
        remarks: remarks.trim(),
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 15),
      };
      if (isOwner) {
        patch.familyMemberId = familyMemberId;
        patch.visibility = visibility;
        patch.sharedWithEmails = cleanedReaders;
        patch.sharedWithEditorEmails = cleanedEditors;
      }
      await onUpdate(docRec.id, patch, 'Updated document details');
      setSharedEmails(cleanedReaders.join(', '));
      setSharedEditorEmails(cleanedEditors.join(', '));
      setTab('details');
    } catch (err) {
      onToast(toUserFriendlyMessage(err, 'update'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRunOcrNow = async () => {
    if (!isImage) {
      onToast('Built-in OCR supports image files (JPG, PNG, WebP).');
      return;
    }
    setBusyOcr(true);
    try {
      const bytes = await fetchDocumentBytes(docRec.id, side, docRec);
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: activeMime });
      const text = await runClientOcr(blob, 'eng');
      await onUpdate(docRec.id, { ocrText: truncateUtf8Bytes(text, 118000) }, 'Extracted OCR text');
      setTab('ocr');
      onToast('OCR text updated.');
    } catch (err) {
      onToast(toUserFriendlyMessage(err, 'general'));
    } finally {
      setBusyOcr(false);
    }
  };

  const handleDownloadSafe = async () => {
    try {
      await downloadDocumentOriginal(docRec, side);
    } catch (err) {
      onToast(toUserFriendlyMessage(err, 'download'));
    }
  };

  const handleSignedLink = async () => {
    const token = await getIdTokenOrNull();
    if (!token) return;
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(docRec.id)}/download-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ side, disposition: 'attachment' }),
      });
      if (!res.ok) throw new Error('Unavailable');
      const { url } = await res.json();
      await navigator.clipboard.writeText(`${window.location.origin}${url}`);
      onToast('Temporary 5-minute download link copied.');
    } catch {
      onToast('Temporary link unavailable right now — use Download instead.');
    }
  };

  return (
    <>
      <div className={`fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 backdrop-blur-sm ${fullscreen ? 'p-0' : 'p-2 sm:p-4'}`}>
        <div className={`flex w-full flex-col overflow-hidden border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-navy-850 lg:flex-row ${fullscreen ? 'h-screen max-w-none rounded-none' : 'h-[92vh] max-w-6xl rounded-2xl'}`}>
          {/* Left Preview Pane */}
          <div className="relative flex flex-1 flex-col bg-slate-900 text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-navy-950/80 px-4 py-2.5 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-teal-400" />
                <span className="truncate font-semibold">{activeName}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  v{docRec.version} · {formatBytes(activeSize)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {hasBack && (
                  <div className="mr-2 flex rounded-lg bg-slate-800 p-0.5">
                    <button onClick={() => setSide('front')} className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${side === 'front' ? 'bg-teal-600 text-white' : 'text-slate-300'}`}>Front</button>
                    <button onClick={() => setSide('back')} className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${side === 'back' ? 'bg-teal-600 text-white' : 'text-slate-300'}`}>Back</button>
                  </div>
                )}
                {isImage && (
                  <>
                    <button onClick={() => setZoom((z) => Math.max(0.5, z - 0.2))} className="rounded p-1.5 hover:bg-slate-800" title="Zoom out"><ZoomOut className="h-3.5 w-3.5" /></button>
                    <span className="font-mono text-[11px]">{Math.round(zoom * 100)}%</span>
                    <button onClick={() => setZoom((z) => Math.min(3, z + 0.2))} className="rounded p-1.5 hover:bg-slate-800" title="Zoom in"><ZoomIn className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setRotation((r) => (r + 90) % 360)} className="rounded p-1.5 hover:bg-slate-800" title="Rotate"><RotateCw className="h-3.5 w-3.5" /></button>
                    {isOwner && (
                      <button onClick={() => setShowEditor(true)} className="ml-1 inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 font-semibold hover:bg-teal-500">
                        <ImageIcon className="h-3 w-3" /> Edit
                      </button>
                    )}
                  </>
                )}
                <button onClick={() => setFullscreen((f) => !f)} className="rounded p-1.5 hover:bg-slate-800" title={fullscreen ? 'Exit full screen' : 'Full screen'}>
                  {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-auto bg-[#07111F] p-4">
              {loadingPreview ? (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <Loader2 className="h-7 w-7 animate-spin text-teal-400" />
                  <span className="text-xs">Loading original document...</span>
                </div>
              ) : previewError ? (
                <div className="max-w-sm rounded-xl border border-rose-800/60 bg-rose-950/40 p-4 text-center text-xs text-rose-200">
                  <p>{previewError}</p>
                  <button onClick={handleDownloadSafe} className="mt-3 vault-btn-primary text-xs">
                    <Download className="h-3.5 w-3.5" /> Try Downloading Original
                  </button>
                </div>
              ) : isImage && blobUrl ? (
                <img
                  src={blobUrl}
                  alt={docRec.title}
                  className="max-h-full max-w-full rounded-lg shadow-2xl transition-transform duration-150"
                  style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
                />
              ) : isVideo && blobUrl ? (
                <video src={blobUrl} controls className="max-h-full max-w-full rounded-lg shadow-2xl" />
              ) : isPdf && blobUrl ? (
                <iframe src={blobUrl} title={docRec.title} className="h-full min-h-[420px] w-full rounded-lg bg-white" />
              ) : (
                <div className="text-center">
                  <FileText className="mx-auto mb-2 h-12 w-12 text-slate-500" />
                  <p className="text-sm font-medium text-slate-300">Preview not available for this format.</p>
                  <button onClick={handleDownloadSafe} className="mt-3 vault-btn-primary text-xs">
                    <Download className="h-4 w-4" /> Download Original
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Metadata & Actions Pane */}
          {!fullscreen && (
            <div className="flex w-full flex-col border-t border-slate-200 dark:border-slate-800 lg:w-96 lg:border-l lg:border-t-0">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="vault-badge bg-teal-50 capitalize text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">{docRec.department}</span>
                    {docRec.storageProvider === 'gdrive' && (
                      <span className="vault-badge bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300"><Cloud className="h-3 w-3" /> Google Drive</span>
                    )}
                    {docRec.isSensitive && (
                      <span className="vault-badge bg-navy-900 text-teal-300"><ShieldCheck className="h-3 w-3" /> Sensitive</span>
                    )}
                    {expiryBadge && <span className={`vault-badge ${expiryBadge.className}`}>{expiryBadge.label}</span>}
                  </div>
                  <h2 className="mt-1.5 truncate text-base font-bold text-navy-900 dark:text-white">{docRec.title}</h2>
                  <p className="text-xs text-slate-500">{docRec.category} {docRec.subCategory ? `· ${docRec.subCategory}` : ''}</p>
                </div>
                <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-navy-800 dark:hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Action bar */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
                <button onClick={handleDownloadSafe} className="vault-btn-primary py-1.5 px-3 text-xs">
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                {canEdit && (
                  <button onClick={() => onUpdate(docRec.id, { isFavourite: !docRec.isFavourite })} className="vault-btn-secondary py-1.5 px-2.5 text-xs" title="Favourite">
                    <Star className={`h-3.5 w-3.5 ${docRec.isFavourite ? 'fill-amber-400 text-amber-400' : ''}`} />
                  </button>
                )}
                {isOwner && (
                  <>
                    <button onClick={() => onCreateReminder(docRec)} className="vault-btn-secondary py-1.5 px-2.5 text-xs" title="Add Reminder">
                      <Bell className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => onUpdate(docRec.id, { isArchived: !docRec.isArchived }, docRec.isArchived ? 'Restored from archive' : 'Archived')} className="vault-btn-secondary py-1.5 px-2.5 text-xs" title="Archive">
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
                {signedLinksReady && docRec.storageProvider !== 'gdrive' && (
                  <button onClick={handleSignedLink} className="vault-btn-secondary py-1.5 px-2.5 text-xs" title="Copy 5-min signed link">
                    <Link2 className="h-3.5 w-3.5" />
                  </button>
                )}
                {isOwner && (
                  <button onClick={() => onTrashOrDelete(docRec, docRec.isTrashed)} className="rounded-xl border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40" title={docRec.isTrashed ? 'Delete permanently' : 'Move to trash'}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-200 px-4 text-xs font-semibold dark:border-slate-800">
                {(['details', ...(canEdit ? ['edit'] : []), 'versions', 'ocr'] as Array<'details' | 'edit' | 'versions' | 'ocr'>).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`border-b-2 px-3 py-2.5 capitalize transition ${
                      tab === t ? 'border-teal-600 text-teal-700 dark:text-teal-400' : 'border-transparent text-slate-500 hover:text-navy-900 dark:hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              <div className="flex-1 overflow-y-auto p-5 text-xs">
                {tab === 'details' && (
                  <div className="space-y-4">
                    {docRec.sensitiveNumber && (
                      <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3 dark:border-teal-900/60 dark:bg-teal-950/30">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold uppercase tracking-wide text-teal-800 dark:text-teal-300">Document Number</span>
                          {!revealed ? (
                            <button onClick={() => setConfirmRevealOpen(true)} className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline dark:text-teal-400">
                              <Eye className="h-3.5 w-3.5" /> Reveal
                            </button>
                          ) : (
                            <button onClick={() => setRevealed(false)} className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                              <EyeOff className="h-3.5 w-3.5" /> Hide ({countdown}s)
                            </button>
                          )}
                        </div>
                        <p className="mt-1 font-mono text-sm font-semibold tracking-wider text-navy-900 dark:text-white">
                          {revealed ? docRec.sensitiveNumber : maskSensitiveNumber(docRec.sensitiveNumber)}
                        </p>
                      </div>
                    )}

                    <dl className="grid grid-cols-2 gap-x-2 gap-y-3">
                      <dt className="text-slate-500">Owner / Member</dt><dd className="text-right font-medium">{memberName}</dd>
                      <dt className="text-slate-500">Document Date</dt><dd className="text-right font-medium">{formatDate(docRec.documentDate)}</dd>
                      <dt className="text-slate-500">Issue Date</dt><dd className="text-right font-medium">{formatDate(docRec.issueDate)}</dd>
                      <dt className="text-slate-500">Expiry Date</dt><dd className="text-right font-medium">{formatDate(docRec.expiryDate)}</dd>
                      <dt className="text-slate-500">Issuing Authority</dt><dd className="text-right font-medium">{docRec.issuingAuthority || '—'}</dd>
                      <dt className="text-slate-500">Access Level</dt><dd className="text-right font-medium capitalize">{docRec.visibility}</dd>
                      {docRec.hospitalOrLab && (<><dt className="text-slate-500">Hospital / Lab</dt><dd className="text-right font-medium">{docRec.hospitalOrLab}</dd></>)}
                      {docRec.doctorName && (<><dt className="text-slate-500">Doctor</dt><dd className="text-right font-medium">{docRec.doctorName}</dd></>)}
                      {docRec.followUpDate && (<><dt className="text-slate-500">Follow-up</dt><dd className="text-right font-medium">{formatDate(docRec.followUpDate)}</dd></>)}
                      {docRec.companyName && (<><dt className="text-slate-500">Company</dt><dd className="text-right font-medium">{docRec.companyName}</dd></>)}
                      {docRec.vehicleNumber && (<><dt className="text-slate-500">Vehicle No.</dt><dd className="text-right font-mono font-medium">{docRec.vehicleNumber}</dd></>)}
                      {docRec.academicYear && (<><dt className="text-slate-500">Academic Year</dt><dd className="text-right font-medium">{docRec.academicYear}</dd></>)}
                    </dl>

                    {docRec.tags && docRec.tags.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Tags</p>
                        <div className="flex flex-wrap gap-1.5">
                          {docRec.tags.map((tag) => (
                            <span key={tag} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-navy-800 dark:text-slate-300">#{tag}</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {docRec.remarks && (
                      <div>
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Remarks</p>
                        <p className="rounded-xl bg-slate-50 p-3 text-slate-700 dark:bg-navy-900/60 dark:text-slate-300">{docRec.remarks}</p>
                      </div>
                    )}

                    {isOwner && docRec.storageProvider !== 'gdrive' && (
                      <div className="pt-2">
                        <input
                          ref={replaceInputRef}
                          type="file"
                          accept=".pdf,image/*,.doc,.docx,.txt"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            if (f.size > MAX_VAULT_DB_FILE_SIZE_BYTES) {
                              onToast(`File exceeds the ${formatBytes(MAX_VAULT_DB_FILE_SIZE_BYTES)} replacement limit.`);
                              return;
                            }
                            try {
                              await onReplaceFile(docRec, f, f.name, normalizeMimeType(f.type, f.name), `Replaced ${side} file`, side);
                            } catch (err) {
                              onToast(toUserFriendlyMessage(err, 'upload'));
                            }
                          }}
                        />
                        <button onClick={() => replaceInputRef.current?.click()} className="vault-btn-secondary w-full text-xs">
                          <Upload className="h-3.5 w-3.5" /> Replace File (New Version)
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'edit' && canEdit && (
                  <form onSubmit={handleSaveEdit} className="space-y-3">
                    <div><label className="vault-label">Title</label><input value={title} onChange={(e) => setTitle(e.target.value)} className="vault-input py-2 text-xs" required /></div>
                    <div>
                      <label className="vault-label">Department</label>
                      <select value={department} onChange={(e) => { setDepartment(e.target.value); setCategory(getCategoriesForDepartment(e.target.value)[0]); }} className="vault-input py-2 text-xs">
                        {DEPARTMENT_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="vault-label">Category</label>
                      <select value={category} onChange={(e) => setCategory(e.target.value)} className="vault-input py-2 text-xs">
                        {getCategoriesForDepartment(department).map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    {isOwner && (
                      <div>
                        <label className="vault-label">Document Owner</label>
                        <select value={familyMemberId} onChange={(e) => setFamilyMemberId(e.target.value)} className="vault-input py-2 text-xs">
                          <option value="">Myself (Primary Owner)</option>
                          {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div><label className="vault-label">Doc Date</label><input type="date" value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} className="vault-input py-2 text-xs" /></div>
                      <div><label className="vault-label">Expiry</label><input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="vault-input py-2 text-xs" /></div>
                    </div>
                    <div><label className="vault-label">Issuing Authority</label><input value={issuingAuthority} onChange={(e) => setIssuingAuthority(e.target.value)} className="vault-input py-2 text-xs" /></div>
                    <div><label className="vault-label">Tags</label><input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} className="vault-input py-2 text-xs" /></div>
                    {isOwner && (
                      <>
                        <div>
                          <label className="vault-label">Access & Sharing</label>
                          <select value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)} className="vault-input py-2 text-xs">
                            <option value="private">Private (Only me)</option>
                            <option value="shared">Shared (Selected family members)</option>
                            <option value="restricted">Restricted (Confirm before reveal)</option>
                          </select>
                        </div>
                        {visibility === 'shared' && (
                          <>
                            <div><label className="vault-label">Can View (Emails)</label><input value={sharedEmails} onChange={(e) => setSharedEmails(e.target.value)} placeholder="parent@gmail.com" className="vault-input py-2 text-xs" /></div>
                            <div><label className="vault-label">Can Manage / Edit (Emails)</label><input value={sharedEditorEmails} onChange={(e) => setSharedEditorEmails(e.target.value)} placeholder="spouse@gmail.com" className="vault-input py-2 text-xs" /></div>
                            <p className="text-[11px] text-amber-700 dark:text-amber-300">Shared recipients can view stored document metadata (including document numbers, if entered).</p>
                          </>
                        )}
                      </>
                    )}
                    <div><label className="vault-label">Remarks</label><textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className="vault-input py-2 text-xs" /></div>
                    <button type="submit" disabled={savingEdit} className="vault-btn-primary w-full text-xs">
                      <Edit3 className="h-3.5 w-3.5" /> {savingEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                  </form>
                )}

                {tab === 'versions' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-slate-500"><History className="h-4 w-4" /> Document Version History</div>
                    {versions.length === 0 ? (
                      <p className="text-slate-400">Version {docRec.version} ({docRec.fileName})</p>
                    ) : (
                      versions.map((v) => (
                        <div key={v.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                          <div className="flex items-center justify-between font-semibold">
                            <span>Version {v.versionNumber}</span>
                            <span className="font-mono text-[10px] text-slate-500">{formatBytes(v.sizeBytes)}</span>
                          </div>
                          <p className="mt-0.5 truncate text-slate-500">{v.fileName}</p>
                          {v.note && <p className="mt-1 text-[11px] text-teal-700 dark:text-teal-400">{v.note}</p>}
                          <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-400"><Clock className="h-3 w-3" /> {new Date(v.createdAt).toLocaleString()}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {tab === 'ocr' && (
                  <div className="space-y-3">
                    {canEdit && (
                      <button onClick={handleRunOcrNow} disabled={busyOcr || !isImage} className="vault-btn-secondary w-full text-xs">
                        {busyOcr ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanText className="h-3.5 w-3.5" />}
                        {busyOcr ? 'Extracting text...' : 'Extract Text via OCR'}
                      </button>
                    )}
                    {docRec.ocrText ? (
                      <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-mono text-[11px] text-slate-700 dark:bg-navy-900 dark:text-slate-300">{docRec.ocrText}</pre>
                    ) : (
                      <p className="text-slate-400">No OCR text extracted yet for this document.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation dialog before revealing sensitive document number */}
      {confirmRevealOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-navy-850">
            <div className="flex items-center gap-2.5 text-teal-700 dark:text-teal-400">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="text-base font-bold text-navy-900 dark:text-white">Reveal Sensitive Number?</h3>
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              This will unmask the document number for <strong>{revealSeconds || 30} seconds</strong>
              {isOwner ? ' and record an entry in your security activity log.' : '.'}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setConfirmRevealOpen(false)} className="vault-btn-secondary py-2 text-xs">Cancel</button>
              <button
                onClick={() => {
                  setConfirmRevealOpen(false);
                  setRevealed(true);
                  if (isOwner) onUpdate(docRec.id, {}, 'Revealed sensitive number');
                }}
                className="vault-btn-primary py-2 text-xs"
              >
                Confirm & Reveal
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditor && blobUrl && isImage && (
        <ImageEditorModal
          imageUrl={blobUrl}
          fileName={activeName}
          onClose={() => setShowEditor(false)}
          onSaveNewVersion={async (blob, note) => {
            await onReplaceFile(docRec, blob, activeName.replace(/\.[^.]+$/, '') + '.png', 'image/png', note, side);
            onToast('Edited image saved as new version.');
          }}
        />
      )}
    </>
  );
};
