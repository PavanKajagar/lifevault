import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Cloud,
  Database,
  FileText,
  FolderPlus,
  Loader2,
  RefreshCw,
  ScanText,
  ShieldAlert,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  containsProhibitedFinancialSecret,
  DEPARTMENT_OPTIONS,
  EDUCATION_TREE,
  getCategoriesForDepartment,
  MAX_GDRIVE_FILE_SIZE_BYTES,
  MAX_VAULT_DB_FILE_SIZE_BYTES,
} from '../constants';
import type { DocumentRecord, FamilyMember, Folder, StorageProvider, Visibility } from '../types';
import { classifyDocument } from '../utils/classifier';
import { computeSha256, formatBytes, runClientOcr } from '../utils/fileStorage';
import { isGoogleDriveConfigured } from '../services/googleAuth';
import { sanitizeEmailList, toUserFriendlyMessage } from '../utils/errors';

export interface UploadSubmission {
  files: File[];
  backFile?: File | null;
  storageProvider: StorageProvider;
  title: string;
  department: string;
  category: string;
  subCategory: string;
  familyMemberId: string;
  folderId: string;
  documentDate: string;
  issueDate: string;
  expiryDate: string;
  followUpDate: string;
  issuingAuthority: string;
  sensitiveNumber: string;
  isSensitive: boolean;
  remarks: string;
  tags: string[];
  ocrText: string;
  visibility: Visibility;
  sharedWithEmails: string[];
  sharedWithEditorEmails: string[];
  hospitalOrLab: string;
  doctorName: string;
  companyName: string;
  vehicleNumber: string;
  academicYear: string;
  createReminder: boolean;
  reminderDate: string;
  sha256: string;
  signal?: AbortSignal;
}

interface Props {
  initialDepartment?: string;
  initialCategory?: string;
  initialFamilyMemberId?: string;
  defaultStorageProvider?: StorageProvider;
  driveConnected?: boolean;
  familyMembers: FamilyMember[];
  folders: Folder[];
  existingDocs: DocumentRecord[];
  geminiConfigured: boolean;
  onClose: () => void;
  onUpload: (
    data: UploadSubmission,
    onProgress: (pct: number, label: string, fileIndex?: number) => void
  ) => Promise<void>;
}

interface FileStatus {
  name: string;
  size: number;
  status: 'queued' | 'uploading' | 'done' | 'failed' | 'cancelled';
  pct: number;
  error?: string;
}

export const UploadModal: React.FC<Props> = ({
  initialDepartment = 'documents',
  initialCategory = '',
  initialFamilyMemberId = '',
  defaultStorageProvider = 'firestore',
  driveConnected = false,
  familyMembers,
  folders,
  existingDocs,
  geminiConfigured,
  onClose,
  onUpload,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const driveConfigured = isGoogleDriveConfigured();
  const [storageProvider, setStorageProvider] = useState<StorageProvider>(
    defaultStorageProvider === 'gdrive' && driveConfigured ? 'gdrive' : 'firestore'
  );
  const maxFileBytes =
    storageProvider === 'gdrive' ? MAX_GDRIVE_FILE_SIZE_BYTES : MAX_VAULT_DB_FILE_SIZE_BYTES;

  const [dragActive, setDragActive] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [fileStatuses, setFileStatuses] = useState<FileStatus[]>([]);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [sha256, setSha256] = useState('');
  const [duplicateDoc, setDuplicateDoc] = useState<DocumentRecord | null>(null);
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  const [department, setDepartment] = useState(initialDepartment);
  const [category, setCategory] = useState(
    initialCategory || getCategoriesForDepartment(initialDepartment)[0] || 'General Document'
  );
  const [subCategory, setSubCategory] = useState('');
  const [title, setTitle] = useState('');
  const [familyMemberId, setFamilyMemberId] = useState(initialFamilyMemberId);
  const [folderId, setFolderId] = useState('');
  const [documentDate, setDocumentDate] = useState(new Date().toISOString().slice(0, 10));
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [sensitiveNumber, setSensitiveNumber] = useState('');
  const [isSensitive, setIsSensitive] = useState(initialDepartment === 'identity');
  const [remarks, setRemarks] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [ocrLang, setOcrLang] = useState('eng');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [sharedEmailsInput, setSharedEmailsInput] = useState('');
  const [sharedEditorEmailsInput, setSharedEditorEmailsInput] = useState('');
  const [hospitalOrLab, setHospitalOrLab] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [createReminder, setCreateReminder] = useState(false);
  const [reminderDate, setReminderDate] = useState('');

  const [busyOcr, setBusyOcr] = useState(false);
  const [busyClassify, setBusyClassify] = useState(false);
  const [suggestionNote, setSuggestionNote] = useState('');
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [canRetry, setCanRetry] = useState(false);
  const [error, setError] = useState('');

  const categoryOptions = useMemo(() => {
    const base = getCategoriesForDepartment(department);
    const custom = folders
      .filter((f) => f.department === department && f.isCustomCategory)
      .map((f) => f.name);
    return Array.from(new Set([...base, ...custom]));
  }, [department, folders]);

  const eduSubs = department === 'education' ? EDUCATION_TREE[category] || [] : [];
  const deptFolders = folders.filter((f) => f.department === department && !f.isCustomCategory);

  const handleFilesSelected = async (list: FileList | File[]) => {
    setError('');
    setCanRetry(false);
    const picked = Array.from(list).filter(Boolean);
    if (!picked.length) return;
    const tooLarge = picked.find((f) => f.size > maxFileBytes);
    if (tooLarge) {
      setError(
        `"${tooLarge.name}" (${formatBytes(tooLarge.size)}) exceeds the ${formatBytes(maxFileBytes)} per-file limit for ${
          storageProvider === 'gdrive' ? 'Google Drive Cloud Storage' : 'Private Vault Storage'
        }.${storageProvider === 'firestore' && driveConfigured ? ' Switch to Google Drive above for larger files and videos.' : ''}`
      );
      return;
    }
    setFiles(picked);
    setFileStatuses(picked.map((f) => ({ name: f.name, size: f.size, status: 'queued', pct: 0 })));
    setAllowDuplicate(false);
    const primary = picked[0];
    if (!title) {
      setTitle(primary.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
    }
    try {
      // Skip client SHA-256 hashing for huge >100MB video files to keep UI snappy
      if (primary.size <= 100 * 1024 * 1024) {
        const hash = await computeSha256(primary);
        setSha256(hash);
        const dup = existingDocs.find((d) => !d.isTrashed && d.sha256 === hash);
        setDuplicateDoc(dup || null);
      } else {
        setSha256('');
        setDuplicateDoc(null);
      }
    } catch {
      setSha256('');
      setDuplicateDoc(null);
    }
  };

  const handleSmartClassify = async () => {
    if (!files.length) return;
    setBusyClassify(true);
    setSuggestionNote('');
    try {
      const res = await classifyDocument({
        fileName: files[0].name,
        mimeType: files[0].type,
        ocrText,
      });
      setDepartment(res.department);
      const nextCats = getCategoriesForDepartment(res.department);
      setCategory(nextCats.includes(res.category) ? res.category : res.category || nextCats[0] || 'General Document');
      if (res.subCategory) setSubCategory(res.subCategory);
      if (res.title) setTitle(res.title);
      if (res.documentDate) setDocumentDate(res.documentDate);
      if (res.expiryDate) setExpiryDate(res.expiryDate);
      if (res.issuingAuthority) setIssuingAuthority(res.issuingAuthority);
      setIsSensitive(Boolean(res.isSensitive || res.department === 'identity'));
      setSuggestionNote(
        `Suggested automatically (${Math.round((res.confidence ?? 0.7) * 100)}% match). Please review before saving.`
      );
    } catch {
      setSuggestionNote('Could not auto-classify. Please choose category manually.');
    } finally {
      setBusyClassify(false);
    }
  };

  const handleRunOcr = async () => {
    if (!files.length) return;
    const f = files[0];
    if (!f.type.startsWith('image/')) {
      setError('Built-in OCR currently supports image files (JPG, PNG, WebP). For PDFs, upload a page image or paste text below.');
      return;
    }
    setError('');
    setBusyOcr(true);
    setProgressLabel('Initializing OCR...');
    try {
      const text = await runClientOcr(f, ocrLang, (pct) => {
        setProgressLabel(`Extracting text... ${pct}%`);
      });
      setOcrText(text);
      setSuggestionNote(text ? `Extracted ${text.length} characters via OCR.` : 'No readable text detected.');
    } catch {
      setError('Text extraction could not process this image. You can still upload it normally.');
    } finally {
      setBusyOcr(false);
      setProgressLabel('');
    }
  };

  const handleCancelUpload = () => {
    abortRef.current?.abort();
    setProgressLabel('Cancelling...');
  };

  const runUpload = async () => {
    setError('');
    setCanRetry(false);
    if (!files.length) {
      setError('Please select at least one document file to upload.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a document title.');
      return;
    }
    if (duplicateDoc && !allowDuplicate) {
      setError('Possible duplicate detected. Confirm below to continue or pick another file.');
      return;
    }
    if (containsProhibitedFinancialSecret(remarks) || containsProhibitedFinancialSecret(title)) {
      setError('Security block: Never store banking passwords, card PINs, CVVs, or OTPs inside the vault.');
      return;
    }
    const oversized = files.find((f) => f.size > maxFileBytes);
    if (oversized) {
      setError(`"${oversized.name}" exceeds the ${formatBytes(maxFileBytes)} limit for the selected storage option.`);
      return;
    }
    if (storageProvider === 'gdrive' && !driveConfigured) {
      setError('Google Drive storage needs an OAuth Client ID configured in Settings. Switch to Private Vault Storage or configure Drive.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 15);
    const sharedWithEmails = visibility === 'shared' ? sanitizeEmailList(sharedEmailsInput) : [];
    const sharedWithEditorEmails =
      visibility === 'shared'
        ? sanitizeEmailList(sharedEditorEmailsInput).slice(0, 10)
        : [];
    // Ensure editors are also included in viewer email list so Firestore query rules align cleanly
    const mergedReaders = Array.from(new Set([...sharedWithEmails, ...sharedWithEditorEmails])).slice(0, 10);

    const controller = new AbortController();
    abortRef.current = controller;

    setSubmitting(true);
    setProgress(4);
    setProgressLabel('Preparing upload...');
    setFileStatuses(files.map((f) => ({ name: f.name, size: f.size, status: 'queued', pct: 0 })));

    try {
      await onUpload(
        {
          files,
          backFile,
          storageProvider,
          title: title.trim(),
          department,
          category,
          subCategory,
          familyMemberId,
          folderId,
          documentDate,
          issueDate,
          expiryDate,
          followUpDate,
          issuingAuthority: issuingAuthority.trim(),
          sensitiveNumber: sensitiveNumber.trim(),
          isSensitive,
          remarks: remarks.trim(),
          tags,
          ocrText,
          visibility,
          sharedWithEmails: mergedReaders,
          sharedWithEditorEmails,
          hospitalOrLab: hospitalOrLab.trim(),
          doctorName: doctorName.trim(),
          companyName: companyName.trim(),
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
          academicYear: academicYear.trim(),
          createReminder: createReminder && Boolean(reminderDate || expiryDate || followUpDate),
          reminderDate: reminderDate || expiryDate || followUpDate,
          sha256,
          signal: controller.signal,
        },
        (pct, label, fileIndex) => {
          setProgress(pct);
          setProgressLabel(label);
          if (typeof fileIndex === 'number') {
            setFileStatuses((prev) =>
              prev.map((st, idx) =>
                idx < fileIndex
                  ? { ...st, status: 'done', pct: 100 }
                  : idx === fileIndex
                    ? { ...st, status: pct >= 100 ? 'done' : 'uploading', pct }
                    : st
              )
            );
          }
        }
      );
      onClose();
    } catch (err) {
      const cancelled = err instanceof Error && (err.name === 'AbortError' || err.message.toLowerCase().includes('cancel'));
      const friendly = cancelled
        ? 'Upload cancelled. Your selected files are still ready below.'
        : toUserFriendlyMessage(err, storageProvider === 'gdrive' ? 'drive' : 'upload');
      setError(friendly);
      setCanRetry(true);
      setFileStatuses((prev) =>
        prev.map((st) =>
          st.status === 'uploading' || st.status === 'queued'
            ? { ...st, status: cancelled ? 'cancelled' : 'failed' }
            : st
        )
      );
    } finally {
      abortRef.current = null;
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runUpload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-3 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-navy-850">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-navy-900 dark:text-white">Upload to My Digital Life Vault</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lossless originals · Resumable uploads · PDFs, images, scans & videos
              </p>
            </div>
          </div>
          <button onClick={onClose} disabled={submitting} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-navy-800 dark:hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Storage Provider Selector */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setStorageProvider('firestore')}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                storageProvider === 'firestore'
                  ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-500/30 dark:bg-teal-950/30'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
              }`}
            >
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-navy-900 dark:text-white">Private Vault Storage</p>
                <p className="text-[11px] text-slate-500">Up to 25 MB/file · Chunked & ready instantly</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStorageProvider('gdrive')}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                storageProvider === 'gdrive'
                  ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500/30 dark:bg-sky-950/30'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
              }`}
            >
              <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-navy-900 dark:text-white">Google Drive Cloud Storage</p>
                <p className="text-[11px] text-slate-500">
                  {driveConfigured
                    ? driveConnected
                      ? `Connected · Up to ${formatBytes(MAX_GDRIVE_FILE_SIZE_BYTES)}/file · Resumable`
                      : `Up to ${formatBytes(MAX_GDRIVE_FILE_SIZE_BYTES)}/file · Resumable (sign in on upload)`
                    : 'Large files & videos (setup in Settings)'}
                </p>
              </div>
            </button>
          </div>

          {/* Dropzone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) handleFilesSelected(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
              dragActive
                ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-900/20'
                : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-navy-900/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,image/*,video/*,.heic,.heif,.doc,.docx,.xls,.xlsx,.txt,.csv"
              className="hidden"
              onChange={(e) => e.target.files && handleFilesSelected(e.target.files)}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => e.target.files && handleFilesSelected(e.target.files)}
            />
            {files.length === 0 ? (
              <div className="space-y-3">
                <UploadCloud className="mx-auto h-9 w-9 text-teal-600" />
                <div>
                  <p className="text-sm font-semibold text-navy-900 dark:text-slate-100">
                    Drag & drop PDFs, photos, scans, or videos
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Max {formatBytes(maxFileBytes)} per file on selected storage · Multiple files supported
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="vault-btn-primary py-2 text-xs">
                    <FolderPlus className="h-4 w-4" /> Browse Files
                  </button>
                  <button type="button" onClick={() => cameraInputRef.current?.click()} className="vault-btn-secondary py-2 text-xs">
                    <Camera className="h-4 w-4" /> Scan with Camera
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-5 w-5 text-teal-600" />
                    <div>
                      <p className="text-sm font-semibold text-navy-900 dark:text-white">
                        {files.length === 1 ? files[0].name : `${files.length} files selected`}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatBytes(files.reduce((a, f) => a + f.size, 0))} · Original quality preserved
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => { setFiles([]); setFileStatuses([]); setDuplicateDoc(null); setSha256(''); setCanRetry(false); }}
                    className="text-xs font-semibold text-rose-600 hover:underline disabled:opacity-40"
                  >
                    Clear
                  </button>
                </div>

                {/* Per-file status queue */}
                {fileStatuses.length > 1 && (
                  <div className="max-h-32 space-y-1.5 overflow-y-auto border-t border-slate-200 pt-2.5 dark:border-slate-700">
                    {fileStatuses.map((fs, idx) => (
                      <div key={`${fs.name}-${idx}`} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] dark:bg-navy-850">
                        <span className="truncate font-medium">{fs.name}</span>
                        <span className="shrink-0 font-mono text-slate-500">{formatBytes(fs.size)}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          fs.status === 'done'
                            ? 'bg-emerald-100 text-emerald-700'
                            : fs.status === 'failed' || fs.status === 'cancelled'
                              ? 'bg-rose-100 text-rose-700'
                              : fs.status === 'uploading'
                                ? 'bg-teal-100 text-teal-700'
                                : 'bg-slate-100 text-slate-600'
                        }`}>
                          {fs.status === 'uploading' ? `${fs.pct}%` : fs.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Smart OCR & Classify toolbar */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  <button type="button" onClick={handleSmartClassify} disabled={busyClassify} className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500">
                    {busyClassify ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    {geminiConfigured ? 'AI Auto-Categorize' : 'Auto-Categorize'}
                  </button>
                  <select value={ocrLang} onChange={(e) => setOcrLang(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-900">
                    <option value="eng">OCR: English</option>
                    <option value="hin">OCR: Hindi</option>
                    <option value="kan">OCR: Kannada</option>
                    <option value="tam">OCR: Tamil</option>
                    <option value="tel">OCR: Telugu</option>
                  </select>
                  <button type="button" onClick={handleRunOcr} disabled={busyOcr} className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 dark:bg-teal-900/30 dark:text-teal-300">
                    {busyOcr ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanText className="h-3.5 w-3.5" />}
                    Extract Text (OCR)
                  </button>
                </div>
                {suggestionNote && (
                  <p className="flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> {suggestionNote}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Duplicate detection warning */}
          {duplicateDoc && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-700/70 dark:bg-amber-900/25 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                <p className="font-semibold">Possible duplicate file detected</p>
                <p className="mt-0.5">Matches existing record: <strong>{duplicateDoc.title}</strong> ({duplicateDoc.fileName}).</p>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-2 font-medium">
                  <input type="checkbox" checked={allowDuplicate} onChange={(e) => setAllowDuplicate(e.target.checked)} className="accent-amber-600" />
                  Save as a separate copy anyway
                </label>
              </div>
            </div>
          )}

          {/* Optional back side upload for Identity cards */}
          {department === 'identity' && files.length <= 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-navy-900/50">
              <div>
                <p className="text-xs font-semibold text-navy-900 dark:text-slate-100">Back-side image / PDF (optional)</p>
                <p className="text-[11px] text-slate-500">{backFile ? `${backFile.name} (${formatBytes(backFile.size)})` : 'Useful for Aadhaar, PAN, Driving Licence, Voter ID'}</p>
              </div>
              <input
                ref={backInputRef}
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (f.size > maxFileBytes) {
                    setError(`Back-side "${f.name}" exceeds the ${formatBytes(maxFileBytes)} per-file limit.`);
                    return;
                  }
                  setBackFile(f);
                }}
              />
              <div className="flex gap-2">
                {backFile && (
                  <button type="button" onClick={() => setBackFile(null)} className="text-xs font-semibold text-rose-600">Remove</button>
                )}
                <button type="button" onClick={() => backInputRef.current?.click()} className="vault-btn-secondary py-1.5 text-xs">
                  {backFile ? 'Replace Back' : 'Add Back Side'}
                </button>
              </div>
            </div>
          )}

          {/* Finance safety banner */}
          {department === 'finance' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Never upload or enter banking passwords, ATM PINs, CVVs, OTPs, or internet banking credentials.</span>
            </div>
          )}

          {/* Metadata grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="vault-label">Document Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., 10th Standard Marks Card, Passport, Blood Test Report"
                className="vault-input"
              />
            </div>
            <div>
              <label className="vault-label">Section / Department</label>
              <select
                value={department}
                onChange={(e) => {
                  const d = e.target.value;
                  setDepartment(d);
                  setCategory(getCategoriesForDepartment(d)[0] || 'General Document');
                  setSubCategory('');
                  if (d === 'identity') setIsSensitive(true);
                }}
                className="vault-input"
              >
                {DEPARTMENT_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="vault-label">Category</label>
              <select value={category} onChange={(e) => { setCategory(e.target.value); setSubCategory(''); }} className="vault-input">
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            {eduSubs.length > 0 && (
              <div>
                <label className="vault-label">Subcategory</label>
                <select value={subCategory} onChange={(e) => setSubCategory(e.target.value)} className="vault-input">
                  <option value="">Select type...</option>
                  {eduSubs.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="vault-label">Document Owner</label>
              <select value={familyMemberId} onChange={(e) => setFamilyMemberId(e.target.value)} className="vault-input">
                <option value="">Myself (Primary Owner)</option>
                {familyMembers.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.relation})</option>
                ))}
              </select>
            </div>
            {deptFolders.length > 0 && (
              <div>
                <label className="vault-label">Folder</label>
                <select value={folderId} onChange={(e) => setFolderId(e.target.value)} className="vault-input">
                  <option value="">Root folder</option>
                  {deptFolders.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="vault-label">Document Date</label>
              <input type="date" value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} className="vault-input" />
            </div>
            <div>
              <label className="vault-label">Expiry / Renewal Date</label>
              <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="vault-input" />
            </div>
            <div>
              <label className="vault-label">Issuing Authority / Source</label>
              <input type="text" value={issuingAuthority} onChange={(e) => setIssuingAuthority(e.target.value)} placeholder="e.g., UIDAI, KSEEB, RTO, Apollo Labs" className="vault-input" />
            </div>
            {department === 'identity' && (
              <>
                <div>
                  <label className="vault-label">Issue Date</label>
                  <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="vault-input" />
                </div>
                <div>
                  <label className="vault-label">ID Number (Masked by default)</label>
                  <input type="password" value={sensitiveNumber} onChange={(e) => setSensitiveNumber(e.target.value)} placeholder="Optional — masked everywhere" className="vault-input font-mono" autoComplete="off" />
                </div>
              </>
            )}
            {department === 'education' && (
              <div>
                <label className="vault-label">Academic Year / University</label>
                <input type="text" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} placeholder="e.g., 2024–2025" className="vault-input" />
              </div>
            )}
            {department === 'medical' && (
              <>
                <div>
                  <label className="vault-label">Hospital / Laboratory</label>
                  <input type="text" value={hospitalOrLab} onChange={(e) => setHospitalOrLab(e.target.value)} className="vault-input" />
                </div>
                <div>
                  <label className="vault-label">Doctor Name</label>
                  <input type="text" value={doctorName} onChange={(e) => setDoctorName(e.target.value)} className="vault-input" />
                </div>
                <div>
                  <label className="vault-label">Follow-up Date</label>
                  <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className="vault-input" />
                </div>
              </>
            )}
            {department === 'career' && (
              <div>
                <label className="vault-label">Company / Organization</label>
                <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="vault-input" />
              </div>
            )}
            {department === 'property' && (
              <div>
                <label className="vault-label">Vehicle / Survey Number</label>
                <input type="text" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} placeholder="e.g., KA01AB1234" className="vault-input font-mono" />
              </div>
            )}
            <div>
              <label className="vault-label">Tags (comma separated)</label>
              <input type="text" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="original, verified, 2026" className="vault-input" />
            </div>
            <div>
              <label className="vault-label">Access & Sharing</label>
              <select value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)} className="vault-input">
                <option value="private">Private (Only me)</option>
                <option value="shared">Shared (Selected family members)</option>
                <option value="restricted">Restricted (Confirm before reveal)</option>
              </select>
            </div>
            {visibility === 'shared' && (
              <>
                <div>
                  <label className="vault-label">Can View (Email addresses)</label>
                  <input type="text" value={sharedEmailsInput} onChange={(e) => setSharedEmailsInput(e.target.value)} placeholder="parent@gmail.com" className="vault-input" />
                </div>
                <div>
                  <label className="vault-label">Can Manage / Edit (Optional emails)</label>
                  <input type="text" value={sharedEditorEmailsInput} onChange={(e) => setSharedEditorEmailsInput(e.target.value)} placeholder="spouse@gmail.com" className="vault-input" />
                </div>
                <p className="text-[11px] text-amber-700 dark:text-amber-300 sm:col-span-2">
                  Shared family members with access to this document can view the file and its stored metadata (including document numbers, if entered). Only share sensitive IDs with trusted members.
                </p>
              </>
            )}
            <div className="sm:col-span-2">
              <label className="vault-label">Description / Notes</label>
              <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Subject, shelf location, context, or reminders..." className="vault-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="vault-label">Searchable OCR Text</label>
              <textarea rows={2} value={ocrText} onChange={(e) => setOcrText(e.target.value)} placeholder="Run OCR above or paste searchable text..." className="vault-input font-mono text-xs" />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-6 rounded-xl bg-slate-50 px-4 py-3 text-xs dark:bg-navy-900/50">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-navy-900 dark:text-slate-200">
              <input type="checkbox" checked={isSensitive} onChange={(e) => setIsSensitive(e.target.checked)} className="accent-teal-600" />
              Mark as sensitive
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-navy-900 dark:text-slate-200">
              <input type="checkbox" checked={createReminder} onChange={(e) => setCreateReminder(e.target.checked)} className="accent-teal-600" />
              Create expiry/follow-up reminder
            </label>
            {createReminder && (
              <input type="date" value={reminderDate || expiryDate || followUpDate} onChange={(e) => setReminderDate(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-navy-900" />
            )}
          </div>

          {error && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              <span>{error}</span>
              {canRetry && !submitting && (
                <button type="button" onClick={runUpload} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700">
                  <RefreshCw className="h-3 w-3" /> Retry Upload
                </button>
              )}
            </div>
          )}

          {submitting && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-teal-700 dark:text-teal-400">
                <span>{progressLabel}</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-800">
                <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            {submitting ? (
              <button type="button" onClick={handleCancelUpload} className="vault-btn-secondary text-rose-600">
                Cancel Upload
              </button>
            ) : (
              <button type="button" onClick={onClose} className="vault-btn-secondary">Close</button>
            )}
            <button type="submit" disabled={submitting || !files.length} className="vault-btn-primary">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
              {submitting ? 'Uploading...' : files.length > 1 ? `Upload ${files.length} Files` : 'Save Document'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
