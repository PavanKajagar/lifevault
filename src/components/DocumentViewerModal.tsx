import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Bell,
  Clock,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  History,
  Image as ImageIcon,
  Link2,
  Loader2,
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
import { DEPARTMENT_OPTIONS, getCategoriesForDepartment } from '../constants';
import { ImageEditorModal } from './ImageEditorModal';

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

  const [tab, setTab] = useState<'details' | 'edit' | 'versions' | 'ocr'>('details');
  const [versions, setVersions] = useState<DocumentVersion[]>([]);

  const [revealed, setRevealed] = useState(false);
  const [confirmRevealOpen, setConfirmRevealOpen] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [busyOcr, setBusyOcr] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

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
  const [savingEdit, setSavingEdit] = useState(false);

  const activeMime = side === 'back' ? docRec.backMimeType || '' : docRec.mimeType || '';
  const activeName = side === 'back' ? docRec.backFileName || `${docRec.title}-back` : docRec.fileName;
  const activeSize = side === 'back' ? docRec.backSizeBytes || 0 : docRec.sizeBytes;
  const safeRasterTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  const isImage = safeRasterTypes.has(activeMime.toLowerCase());
  const isPdf = activeMime.toLowerCase() === 'application/pdf';
  const memberName = familyMembers.find((m) => m.id === docRec.familyMemberId)?.name || 'Primary Owner';
  const expiryBadge = getExpiryBadge(docRec.expiryDate);

  useEffect(() => {
    let alive = true;
    let createdUrl: string | null = null;
    setLoadingPreview(true);
    setPreviewError('');
    setBlobUrl(null);
    fetchDocumentBlobUrl(docRec.id, activeMime, side)
      .then((url) => {
        if (!alive) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch((err) => {
        if (alive) setPreviewError(err instanceof Error ? err.message : 'Preview failed');
      })
      .finally(() => {
        if (alive) setLoadingPreview(false);
      });
    return () => {
      alive = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [docRec.id, docRec.ownerId, docRec.version, activeMime, side]);

  useEffect(() => {
    if (!auth.currentUser || auth.currentUser.uid !== docRec.ownerId) {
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
      (err) => {
        console.warn('Version history listener error:', err.message);
      }
    );
    return () => unsub();
  }, [docRec.id, docRec.ownerId]);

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
      const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
      const rawEmails = visibility === 'shared'
        ? sharedEmails.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
        : [];
      const invalidEmail = rawEmails.find((em) => !emailRe.test(em));
      if (invalidEmail) {
        onToast(`Invalid email address: "${invalidEmail}"`);
        return;
      }
      const cleanedEmails = rawEmails.slice(0, 10);
      await onUpdate(
        docRec.id,
        {
          title: title.trim() || docRec.title,
          department,
          category,
          familyMemberId,
          documentDate,
          expiryDate,
          issuingAuthority: issuingAuthority.trim(),
          remarks: remarks.trim(),
          tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 15),
          visibility,
          sharedWithEmails: cleanedEmails,
        },
        'Updated metadata'
      );
      setSharedEmails(cleanedEmails.join(', '));
      setTab('details');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRunOcrNow = async () => {
    if (!isImage) {
      onToast('Built-in OCR supports image files (JPG/PNG).');
      return;
    }
    setBusyOcr(true);
    try {
      const bytes = await fetchDocumentBytes(docRec.id, side);
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: activeMime });
      const text = await runClientOcr(blob, 'eng');
      await onUpdate(docRec.id, { ocrText: text }, 'Extracted OCR text');
      setTab('ocr');
      onToast('OCR text updated.');
    } catch (err) {
      onToast(`OCR error: ${err instanceof Error ? err.message : 'failed'}`);
    } finally {
      setBusyOcr(false);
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
      if (!res.ok) throw new Error('Signed link service unavailable');
      const { url } = await res.json();
      await navigator.clipboard.writeText(`${window.location.origin}${url}`);
      onToast('Temporary 5-min download link copied!');
    } catch {
      onToast('Signed link unavailable right now — use Download Original.');
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-2 backdrop-blur-sm sm:p-4">
        <div className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-navy-850 lg:flex-row">
          {/* Left Preview Pane */}
          <div className="relative flex flex-1 flex-col bg-slate-900 text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-navy-950/80 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-teal-400" />
                <span className="truncate font-semibold">{activeName}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  v{docRec.version} · {formatBytes(activeSize)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {docRec.backChunkCount ? (
                  <div className="mr-2 flex rounded-lg bg-slate-800 p-0.5">
                    <button onClick={() => setSide('front')} className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${side === 'front' ? 'bg-teal-600 text-white' : 'text-slate-300'}`}>Front</button>
                    <button onClick={() => setSide('back')} className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${side === 'back' ? 'bg-teal-600 text-white' : 'text-slate-300'}`}>Back</button>
                  </div>
                ) : null}
                {isImage && (
                  <>
                    <button onClick={() => setZoom((z) => Math.max(0.5, z - 0.2))} className="rounded p-1.5 hover:bg-slate-800" title="Zoom out"><ZoomOut className="h-3.5 w-3.5" /></button>
                    <span className="font-mono text-[11px]">{Math.round(zoom * 100)}%</span>
                    <button onClick={() => setZoom((z) => Math.min(3, z + 0.2))} className="rounded p-1.5 hover:bg-slate-800" title="Zoom in"><ZoomIn className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setRotation((r) => (r + 90) % 360)} className="rounded p-1.5 hover:bg-slate-800" title="Rotate"><RotateCw className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setShowEditor(true)} className="ml-1 inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 font-semibold hover:bg-teal-500">
                      <ImageIcon className="h-3 w-3" /> Edit Image
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-auto bg-[#07111F] p-4">
              {loadingPreview ? (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <Loader2 className="h-7 w-7 animate-spin text-teal-400" />
                  <span className="text-xs">Decrypting & loading original document...</span>
                </div>
              ) : previewError ? (
                <div className="text-center text-xs text-rose-300">{previewError}</div>
              ) : isImage && blobUrl ? (
                <img
                  src={blobUrl}
                  alt={docRec.title}
                  className="max-h-full max-w-full rounded-lg shadow-2xl transition-transform duration-150"
                  style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
                />
              ) : isPdf && blobUrl ? (
                <iframe src={blobUrl} title={docRec.title} className="h-full min-h-[420px] w-full rounded-lg bg-white" />
              ) : (
                <div className="text-center">
                  <FileText className="mx-auto mb-2 h-12 w-12 text-slate-500" />
                  <p className="text-sm font-medium text-slate-300">Preview not available for this format.</p>
                  <button onClick={() => downloadDocumentOriginal(docRec, side)} className="mt-3 vault-btn-primary text-xs">
                    <Download className="h-4 w-4" /> Download Original
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Metadata & Actions Pane */}
          <div className="flex w-full flex-col border-t border-slate-200 dark:border-slate-800 lg:w-96 lg:border-l lg:border-t-0">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="vault-badge bg-teal-50 text-teal-700 capitalize dark:bg-teal-900/40 dark:text-teal-300">{docRec.department}</span>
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
              <button onClick={() => downloadDocumentOriginal(docRec, side)} className="vault-btn-primary py-1.5 px-3 text-xs">
                <Download className="h-3.5 w-3.5" /> Download
              </button>
              <button onClick={() => onUpdate(docRec.id, { isFavourite: !docRec.isFavourite })} className="vault-btn-secondary py-1.5 px-2.5 text-xs" title="Favourite">
                <Star className={`h-3.5 w-3.5 ${docRec.isFavourite ? 'fill-amber-400 text-amber-400' : ''}`} />
              </button>
              <button onClick={() => onCreateReminder(docRec)} className="vault-btn-secondary py-1.5 px-2.5 text-xs" title="Add Reminder">
                <Bell className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => onUpdate(docRec.id, { isArchived: !docRec.isArchived }, docRec.isArchived ? 'Restored from archive' : 'Archived')} className="vault-btn-secondary py-1.5 px-2.5 text-xs" title="Archive">
                <Archive className="h-3.5 w-3.5" />
              </button>
              {signedLinksReady && (
                <button onClick={handleSignedLink} className="vault-btn-secondary py-1.5 px-2.5 text-xs" title="Copy 5-min signed link">
                  <Link2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button onClick={() => onTrashOrDelete(docRec, docRec.isTrashed)} className="rounded-xl border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40" title={docRec.isTrashed ? 'Delete permanently' : 'Move to trash'}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-200 px-4 text-xs font-semibold dark:border-slate-800">
              {(['details', 'edit', 'versions', 'ocr'] as const).map((t) => (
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
                  {/* Masked sensitive ID number */}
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

                  <dl className="grid grid-cols-2 gap-y-3 gap-x-2">
                    <dt className="text-slate-500">Owner / Member</dt><dd className="font-medium text-right">{memberName}</dd>
                    <dt className="text-slate-500">Document Date</dt><dd className="font-medium text-right">{formatDate(docRec.documentDate)}</dd>
                    <dt className="text-slate-500">Issue Date</dt><dd className="font-medium text-right">{formatDate(docRec.issueDate)}</dd>
                    <dt className="text-slate-500">Expiry Date</dt><dd className="font-medium text-right">{formatDate(docRec.expiryDate)}</dd>
                    <dt className="text-slate-500">Issuing Authority</dt><dd className="font-medium text-right">{docRec.issuingAuthority || '—'}</dd>
                    <dt className="text-slate-500">Visibility</dt><dd className="font-medium text-right capitalize">{docRec.visibility}</dd>
                    {docRec.hospitalOrLab && (<><dt className="text-slate-500">Hospital / Lab</dt><dd className="font-medium text-right">{docRec.hospitalOrLab}</dd></>)}
                    {docRec.doctorName && (<><dt className="text-slate-500">Doctor</dt><dd className="font-medium text-right">{docRec.doctorName}</dd></>)}
                    {docRec.followUpDate && (<><dt className="text-slate-500">Follow-up</dt><dd className="font-medium text-right">{formatDate(docRec.followUpDate)}</dd></>)}
                    {docRec.companyName && (<><dt className="text-slate-500">Company</dt><dd className="font-medium text-right">{docRec.companyName}</dd></>)}
                    {docRec.vehicleNumber && (<><dt className="text-slate-500">Vehicle No.</dt><dd className="font-mono font-medium text-right">{docRec.vehicleNumber}</dd></>)}
                    {docRec.academicYear && (<><dt className="text-slate-500">Academic Year</dt><dd className="font-medium text-right">{docRec.academicYear}</dd></>)}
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

                  {docRec.sha256 && (
                    <div>
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">SHA-256 Checksum</p>
                      <p className="break-all rounded-lg bg-slate-50 p-2 font-mono text-[10px] text-slate-500 dark:bg-navy-900/60">{docRec.sha256}</p>
                    </div>
                  )}

                  {/* Replace file */}
                  <div className="pt-2">
                    <input
                      ref={replaceInputRef}
                      type="file"
                      accept=".pdf,image/*,.doc,.docx,.txt"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        await onReplaceFile(docRec, f, f.name, f.type || 'application/octet-stream', `Replaced ${side} file`, side);
                      }}
                    />
                    <button onClick={() => replaceInputRef.current?.click()} className="vault-btn-secondary w-full text-xs">
                      <Upload className="h-3.5 w-3.5" /> Replace File (New Version)
                    </button>
                  </div>
                </div>
              )}

              {tab === 'edit' && (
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
                  <div>
                    <label className="vault-label">Family Member</label>
                    <select value={familyMemberId} onChange={(e) => setFamilyMemberId(e.target.value)} className="vault-input py-2 text-xs">
                      <option value="">Myself / Primary Owner</option>
                      {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="vault-label">Doc Date</label><input type="date" value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} className="vault-input py-2 text-xs" /></div>
                    <div><label className="vault-label">Expiry</label><input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="vault-input py-2 text-xs" /></div>
                  </div>
                  <div><label className="vault-label">Issuing Authority</label><input value={issuingAuthority} onChange={(e) => setIssuingAuthority(e.target.value)} className="vault-input py-2 text-xs" /></div>
                  <div><label className="vault-label">Tags</label><input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} className="vault-input py-2 text-xs" /></div>
                  <div>
                    <label className="vault-label">Visibility</label>
                    <select value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)} className="vault-input py-2 text-xs">
                      <option value="private">Private</option>
                      <option value="shared">Shared</option>
                      <option value="restricted">Restricted</option>
                    </select>
                  </div>
                  {visibility === 'shared' && (
                    <div><label className="vault-label">Shared Emails</label><input value={sharedEmails} onChange={(e) => setSharedEmails(e.target.value)} className="vault-input py-2 text-xs" /></div>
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
                    <p className="text-slate-400">Version 1 ({docRec.fileName})</p>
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
                  <button onClick={handleRunOcrNow} disabled={busyOcr || !isImage} className="vault-btn-secondary w-full text-xs">
                    {busyOcr ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanText className="h-3.5 w-3.5" />}
                    {busyOcr ? 'Extracting text...' : 'Extract Text via OCR'}
                  </button>
                  {docRec.ocrText ? (
                    <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-mono text-[11px] text-slate-700 dark:bg-navy-900 dark:text-slate-300">{docRec.ocrText}</pre>
                  ) : (
                    <p className="text-slate-400">No OCR text extracted yet for this document.</p>
                  )}
                </div>
              )}
            </div>
          </div>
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
              This will unmask the document number for <strong>{revealSeconds || 30} seconds</strong> and record an entry in your security activity log.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setConfirmRevealOpen(false)} className="vault-btn-secondary py-2 text-xs">Cancel</button>
              <button
                onClick={() => {
                  setConfirmRevealOpen(false);
                  setRevealed(true);
                  onUpdate(docRec.id, {}, 'Revealed sensitive number');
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
