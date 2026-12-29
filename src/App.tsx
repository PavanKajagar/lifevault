import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Archive,
  Bell,
  Briefcase,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  Landmark,
  Lock,
  Menu,
  Moon,
  Search,
  Star,
  Sun,
  Trash2,
  Unlock,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneLocalhostUrl,
  googleProvider,
  handleFirestoreError,
  normalizeLocalhostForAuth,
  OperationType,
} from './firebase';
import {
  APP_NAME,
  CHUNK_RAW_BYTES,
  DEFAULT_VAULT_QUOTA_BYTES,
  NAV_ITEMS,
} from './constants';
import type {
  ActivityLog,
  Capabilities,
  DocumentRecord,
  ExamRecord,
  FamilyMember,
  Folder,
  NavSection,
  PersonalNote,
  Reminder,
  TravelBooking,
  UserSettings,
} from './types';
import {
  computeSha256,
  deleteSingleDocSafe,
  deleteTrailingChunks,
  exportVaultAsZip,
  formatBytes,
  generateImageThumbnailDataUrl,
  removeDocumentRecord,
  uploadFileChunks,
} from './utils/fileStorage';
import {
  clearAccessToken,
  getAccessToken,
  hasValidAccessToken,
  initGoogleAuth,
  isGoogleDriveConfigured,
  revokeAccessToken,
} from './services/googleAuth';
import {
  clearDriveCache,
  getDriveQuota,
  uploadFileResumableToDrive,
  type DriveStorageQuota,
} from './services/googleDrive';
import {
  normalizeMimeType,
  sanitizeEmailList,
  toUserFriendlyMessage,
  truncateUtf8Bytes,
} from './utils/errors';
import { NavIcon, VaultLogo } from './components/Logo';
import { DashboardView } from './components/DashboardView';
import { DocumentList } from './components/DocumentList';
import { UploadModal, type UploadSubmission } from './components/UploadModal';
import { DocumentViewerModal } from './components/DocumentViewerModal';
import { RightPanel } from './components/RightPanel';
import { SettingsView } from './components/SettingsView';
import {
  Award,
  CAREER_CATEGORIES,
  CERTIFICATES_CATEGORIES,
  EducationView,
  ExamsView,
  FamilyView,
  FINANCE_CATEGORIES,
  GenericDeptView,
  HandwrittenNotesView,
  IdentityView,
  MedicalView,
  NotesPersonalView,
  PHOTOS_CATEGORIES,
  PropertyView,
  RemindersCalendarView,
  TravelView,
} from './components/DepartmentViews';
import {
  ExamModal,
  FamilyMemberModal,
  FolderModal,
  NoteModal,
  ReminderModal,
  TravelModal,
} from './components/RecordModals';

const DEFAULT_SETTINGS: UserSettings = {
  ownerId: '',
  autoLockMinutes: 15,
  maskSensitiveDefault: true,
  revealSeconds: 30,
  theme: 'light',
  storageQuotaBytes: DEFAULT_VAULT_QUOTA_BYTES,
  preferredStorageProvider: 'firestore',
  updatedAt: new Date().toISOString(),
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authFallbackLink, setAuthFallbackLink] = useState(false);

  const [nav, setNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('lifevault_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [isLocked, setIsLocked] = useState(false);
  const lastActivityRef = useRef(Date.now());

  // Firestore-backed live collections
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [ownedDocuments, setOwnedDocuments] = useState<DocumentRecord[]>([]);
  const [sharedDocuments, setSharedDocuments] = useState<DocumentRecord[]>([]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [travelBookings, setTravelBookings] = useState<TravelBooking[]>([]);
  const [examRecords, setExamRecords] = useState<ExamRecord[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [notes, setNotes] = useState<PersonalNote[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);

  // Google Drive connection state (token lives in-memory inside googleAuth.ts only)
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveQuota, setDriveQuota] = useState<DriveStorageQuota | null>(null);

  // Modals & UI states
  const [uploadCtx, setUploadCtx] = useState<{ dept?: string; cat?: string; memberId?: string } | null>(null);
  const [activeDoc, setActiveDoc] = useState<DocumentRecord | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<DocumentRecord | null>(null);
  const [memberModal, setMemberModal] = useState<{ open: boolean; item?: FamilyMember | null }>({ open: false });
  const [travelModal, setTravelModal] = useState<{ open: boolean; item?: TravelBooking | null; mode?: TravelBooking['mode'] }>({ open: false });
  const [examModal, setExamModal] = useState<{ open: boolean; item?: ExamRecord | null }>({ open: false });
  const [reminderModal, setReminderModal] = useState<{ open: boolean; item?: Partial<Reminder> | null }>({ open: false });
  const [noteModal, setNoteModal] = useState<{ open: boolean; item?: PersonalNote | null }>({ open: false });
  const [folderModal, setFolderModal] = useState<{ open: boolean; dept: string; isCustomCat: boolean }>({ open: false, dept: 'documents', isCustomCat: false });
  const [archiveTab, setArchiveTab] = useState<'archived' | 'trash'>('archived');
  const [toast, setToast] = useState<string | null>(null);

  const documents = useMemo(() => {
    const map = new Map<string, DocumentRecord>();
    ownedDocuments.forEach((d) => map.set(d.id, d));
    sharedDocuments.forEach((d) => {
      if (!map.has(d.id)) map.set(d.id, d);
    });
    return Array.from(map.values());
  }, [ownedDocuments, sharedDocuments]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 4200);
  }, []);

  const refreshDriveQuota = useCallback(async (interactive = false) => {
    if (!isGoogleDriveConfigured()) return;
    try {
      const q = await getDriveQuota(interactive);
      if (q) {
        setDriveQuota(q);
        setDriveConnected(true);
      }
    } catch {
      if (!hasValidAccessToken()) {
        setDriveConnected(false);
        setDriveQuota(null);
      }
    }
  }, []);

  const handleConnectDrive = useCallback(async () => {
    initGoogleAuth();
    await getAccessToken({ interactive: true });
    setDriveConnected(true);
    await refreshDriveQuota(false);
    showToast('Google Drive connected for scalable resumable storage.');
  }, [refreshDriveQuota, showToast]);

  const handleDisconnectDrive = useCallback(() => {
    revokeAccessToken();
    clearDriveCache();
    setDriveConnected(false);
    setDriveQuota(null);
    showToast('Google Drive disconnected.');
  }, [showToast]);

  // Theme class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('lifevault_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Fetch server capability status (skip on static GitHub Pages host)
  useEffect(() => {
    if (window.location.hostname.endsWith('.github.io')) return;
    fetch('/api/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setCapabilities(data))
      .catch(() => null);
  }, []);

  // Lock background scroll and allow Escape to close mobile More drawer
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  // Auth listener & scoped Firestore subscriptions
  useEffect(() => {
    normalizeLocalhostForAuth();
    let unsubs: Unsubscribe[] = [];
    const clearUnsubs = () => {
      unsubs.forEach((u) => u());
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      clearUnsubs();
      setUser(u);
      setAuthReady(true);
      if (!u) {
        clearAccessToken();
        clearDriveCache();
        setDriveConnected(false);
        setDriveQuota(null);
        setOwnedDocuments([]);
        setSharedDocuments([]);
        setFamilyMembers([]);
        setFolders([]);
        setTravelBookings([]);
        setExamRecords([]);
        setReminders([]);
        setNotes([]);
        setActivityLogs([]);
        setSettings(DEFAULT_SETTINGS);
        setIsLocked(false);
        return;
      }
      setAuthFallbackLink(false);

      const qOwner = (col: string) => query(collection(db, col), where('ownerId', '==', u.uid));
      const safeErr = (op: OperationType, path: string) => (err: unknown) => {
        console.warn(`Listener error on ${path}:`, op, err instanceof Error ? err.message : err);
      };

      unsubs.push(
        onSnapshot(
          doc(db, 'userSettings', u.uid),
          (snap) => {
            if (snap.exists()) {
              setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as Partial<UserSettings>) });
            }
          },
          safeErr(OperationType.GET, `userSettings/${u.uid}`)
        ),
        onSnapshot(
          qOwner('documents'),
          (snap) => setOwnedDocuments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentRecord, 'id'>) }))),
          safeErr(OperationType.LIST, 'documents')
        ),
        onSnapshot(
          qOwner('familyMembers'),
          (snap) => setFamilyMembers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FamilyMember, 'id'>) }))),
          safeErr(OperationType.LIST, 'familyMembers')
        ),
        onSnapshot(
          qOwner('folders'),
          (snap) => setFolders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Folder, 'id'>) }))),
          safeErr(OperationType.LIST, 'folders')
        ),
        onSnapshot(
          qOwner('travelBookings'),
          (snap) => setTravelBookings(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TravelBooking, 'id'>) }))),
          safeErr(OperationType.LIST, 'travelBookings')
        ),
        onSnapshot(
          qOwner('examRecords'),
          (snap) => setExamRecords(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExamRecord, 'id'>) }))),
          safeErr(OperationType.LIST, 'examRecords')
        ),
        onSnapshot(
          qOwner('reminders'),
          (snap) => setReminders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Reminder, 'id'>) }))),
          safeErr(OperationType.LIST, 'reminders')
        ),
        onSnapshot(
          qOwner('notes'),
          (snap) => setNotes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersonalNote, 'id'>) }))),
          safeErr(OperationType.LIST, 'notes')
        ),
        onSnapshot(
          qOwner('activityLogs'),
          (snap) =>
            setActivityLogs(
              snap.docs
                .map((d) => {
                  const raw = d.data() as Record<string, unknown>;
                  const ts = raw.createdAt as { toDate?: () => Date } | string | undefined;
                  const iso =
                    ts && typeof ts === 'object' && typeof ts.toDate === 'function'
                      ? ts.toDate().toISOString()
                      : String(ts || '');
                  return {
                    id: d.id,
                    ...(raw as Omit<ActivityLog, 'id' | 'createdAt'>),
                    createdAt: iso,
                  };
                })
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            ),
          safeErr(OperationType.LIST, 'activityLogs')
        )
      );

      // Subscribe to family-shared documents ONLY for verified emails matching rules predicate
      if (u.emailVerified && u.email) {
        const lowerEmail = u.email.toLowerCase();
        const sharedByReader = new Map<string, DocumentRecord>();
        const sharedByEditor = new Map<string, DocumentRecord>();
        const syncShared = () => {
          const merged = new Map<string, DocumentRecord>();
          sharedByReader.forEach((v, k) => merged.set(k, v));
          sharedByEditor.forEach((v, k) => merged.set(k, v));
          setSharedDocuments(Array.from(merged.values()));
        };
        unsubs.push(
          onSnapshot(
            query(
              collection(db, 'documents'),
              where('visibility', '==', 'shared'),
              where('sharedWithEmails', 'array-contains', lowerEmail)
            ),
            (snap) => {
              sharedByReader.clear();
              snap.docs.forEach((d) =>
                sharedByReader.set(d.id, { id: d.id, ...(d.data() as Omit<DocumentRecord, 'id'>) })
              );
              syncShared();
            },
            safeErr(OperationType.LIST, 'documents-shared-reader')
          ),
          onSnapshot(
            query(
              collection(db, 'documents'),
              where('visibility', '==', 'shared'),
              where('sharedWithEditorEmails', 'array-contains', lowerEmail)
            ),
            (snap) => {
              sharedByEditor.clear();
              snap.docs.forEach((d) =>
                sharedByEditor.set(d.id, { id: d.id, ...(d.data() as Omit<DocumentRecord, 'id'>) })
              );
              syncShared();
            },
            safeErr(OperationType.LIST, 'documents-shared-editor')
          )
        );
      }
    });

    return () => {
      clearUnsubs();
      unsubAuth();
    };
  }, []);

  // Automatic inactivity lock timer
  useEffect(() => {
    if (!user || !settings.autoLockMinutes || settings.autoLockMinutes <= 0) return;
    const bump = () => { lastActivityRef.current = Date.now(); };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
    const id = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= settings.autoLockMinutes * 60 * 1000) {
        setIsLocked(true);
      }
    }, 15000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(id);
    };
  }, [user, settings.autoLockMinutes]);

  const handleSignIn = useCallback(async (): Promise<User | null> => {
    if (normalizeLocalhostForAuth()) return null;
    try {
      const res = await signInWithPopup(auth, googleProvider);
      showToast(`Signed in as ${res.user.displayName || res.user.email}`);
      return res.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain' ||
        window.self !== window.top
      ) {
        setAuthFallbackLink(true);
      }
      showToast('Sign-in paused. Click "Open in Browser to Sign In" if inside a preview frame.');
      return null;
    }
  }, [showToast]);

  const ensureUser = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    return await handleSignIn();
  }, [handleSignIn]);

  const logActivity = useCallback(
    async (action: string, targetType: string, targetTitle: string, department = '', details = '') => {
      const u = auth.currentUser;
      if (!u) return;
      try {
        await addDoc(collection(db, 'activityLogs'), {
          ownerId: u.uid,
          action,
          targetType,
          targetTitle: truncateUtf8Bytes(targetTitle, 190),
          department,
          details: truncateUtf8Bytes(details, 480),
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking audit log
      }
    },
    []
  );

  // Storage calculation
  const usedBytes = useMemo(
    () => documents.filter((d) => !d.isTrashed).reduce((acc, d) => acc + (d.sizeBytes || 0) + (d.backSizeBytes || 0), 0),
    [documents]
  );

  // Global search filter
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const memberMap = new Map(familyMembers.map((m) => [m.id, `${m.name} ${m.relation}`.toLowerCase()]));
    const terms = q.split(/\s+/).filter(Boolean);
    return documents.filter((d) => {
      if (d.isTrashed) return false;
      const haystack = [
        d.title,
        d.fileName,
        d.department,
        d.category,
        d.subCategory,
        d.issuingAuthority,
        d.remarks,
        d.ocrText,
        d.documentDate,
        d.academicYear,
        d.hospitalOrLab,
        d.doctorName,
        d.companyName,
        d.vehicleNumber,
        (d.tags || []).join(' '),
        memberMap.get(d.familyMemberId || '') || 'myself',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });
  }, [searchQuery, documents, familyMembers]);

  // Hardened hybrid document upload handler (Private Vault DB + Google Drive resumable)
  const handleUpload = async (
    data: UploadSubmission,
    onProgress: (pct: number, label: string, fileIndex?: number) => void
  ) => {
    const u = await ensureUser();
    if (!u) throw new Error('Please sign in with Google to save documents.');
    const now = new Date().toISOString();
    const provider = data.storageProvider === 'gdrive' ? 'gdrive' : 'firestore';

    // Validate optional foreign keys exist in user's own loaded collections to prevent dangling-ref permission errors
    const safeMemberId =
      data.familyMemberId && familyMembers.some((m) => m.id === data.familyMemberId && m.ownerId === u.uid)
        ? data.familyMemberId
        : '';
    const safeFolderId =
      data.folderId && folders.some((f) => f.id === data.folderId && f.ownerId === u.uid)
        ? data.folderId
        : '';

    const safeEditors =
      data.visibility === 'shared' ? sanitizeEmailList(data.sharedWithEditorEmails) : [];
    const safeShared =
      data.visibility === 'shared'
        ? Array.from(new Set([...sanitizeEmailList(data.sharedWithEmails), ...safeEditors])).slice(0, 10)
        : [];

    for (let i = 0; i < data.files.length; i++) {
      if (data.signal?.aborted) {
        const abortErr = new Error('Upload cancelled.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }

      const file = data.files[i];
      const suffix = data.files.length === 1 ? '' : ` (${i + 1})`;
      const baseTitle = truncateUtf8Bytes(`${data.title}${suffix}`, 190) || 'Untitled Document';
      const safeFileName = truncateUtf8Bytes(file.name || 'document', 240) || 'document';
      const safeMime = normalizeMimeType(file.type, file.name);
      const docRef = doc(collection(db, 'documents'));
      const hash =
        i === 0 && data.sha256 && /^[0-9a-fA-F]{64}$/.test(data.sha256)
          ? data.sha256
          : file.size <= 100 * 1024 * 1024
            ? await computeSha256(file)
            : '';

      const thumbnailDataUrl = safeMime.startsWith('image/')
        ? await generateImageThumbnailDataUrl(file, 320)
        : '';

      const hasBack = i === 0 && Boolean(data.backFile);
      const backMime = hasBack && data.backFile ? normalizeMimeType(data.backFile.type, data.backFile.name) : '';
      const backName = hasBack && data.backFile ? truncateUtf8Bytes(data.backFile.name, 240) : '';

      let driveFileId = '';
      let driveBackFileId = '';
      let driveWebViewLink = '';

      if (provider === 'gdrive') {
        onProgress(Math.round((i / data.files.length) * 90) + 5, `Uploading ${file.name} to Google Drive...`, i);
        const uploaded = await uploadFileResumableToDrive({
          file,
          fileName: safeFileName,
          mimeType: safeMime,
          signal: data.signal,
          onProgress: (cp) => {
            const overall = Math.round(((i + cp / 100) / data.files.length) * 85) + 5;
            onProgress(overall, `Uploading ${file.name} (${cp}%)`, i);
          },
        });
        driveFileId = uploaded.fileId;
        driveWebViewLink = uploaded.webViewLink || '';
        setDriveConnected(true);
        if (hasBack && data.backFile) {
          onProgress(92, `Uploading back side ${data.backFile.name}...`, i);
          const backUp = await uploadFileResumableToDrive({
            file: data.backFile,
            fileName: backName || `${safeFileName}-back`,
            mimeType: backMime,
            signal: data.signal,
          });
          driveBackFileId = backUp.fileId;
        }
      }

      const expectedFrontChunks =
        provider === 'firestore' ? Math.max(1, Math.ceil(file.size / CHUNK_RAW_BYTES)) : 0;
      const expectedBackChunks =
        provider === 'firestore' && hasBack && data.backFile
          ? Math.max(1, Math.ceil(data.backFile.size / CHUNK_RAW_BYTES))
          : 0;

      const payload: Omit<DocumentRecord, 'id'> = {
        ownerId: u.uid,
        title: baseTitle,
        fileName: safeFileName,
        mimeType: safeMime,
        sizeBytes: Math.round(file.size),
        sha256: hash,
        department: data.department,
        category: truncateUtf8Bytes(data.category || 'General Document', 115),
        subCategory: truncateUtf8Bytes(data.subCategory, 115),
        familyMemberId: safeMemberId,
        folderId: safeFolderId,
        documentDate: data.documentDate.slice(0, 20),
        issueDate: data.issueDate.slice(0, 20),
        expiryDate: data.expiryDate.slice(0, 20),
        followUpDate: data.followUpDate.slice(0, 20),
        issuingAuthority: truncateUtf8Bytes(data.issuingAuthority, 190),
        sensitiveNumber: truncateUtf8Bytes(data.sensitiveNumber, 95),
        isSensitive: data.isSensitive,
        remarks: truncateUtf8Bytes(data.remarks, 1900),
        tags: data.tags.map((t) => truncateUtf8Bytes(t, 55)).filter(Boolean).slice(0, 15),
        ocrText: truncateUtf8Bytes(data.ocrText, 38000),
        storageProvider: provider,
        driveFileId,
        driveBackFileId,
        driveWebViewLink,
        thumbnailDataUrl,
        chunkCount: expectedFrontChunks,
        backFileName: backName,
        backMimeType: backMime,
        backSizeBytes: hasBack && data.backFile ? Math.round(data.backFile.size) : 0,
        backChunkCount: expectedBackChunks,
        version: 1,
        isFavourite: false,
        isArchived: false,
        isTrashed: false,
        visibility: data.visibility,
        sharedWithEmails: safeShared,
        sharedWithEditorEmails: safeEditors,
        hospitalOrLab: truncateUtf8Bytes(data.hospitalOrLab, 190),
        doctorName: truncateUtf8Bytes(data.doctorName, 115),
        companyName: truncateUtf8Bytes(data.companyName, 190),
        vehicleNumber: truncateUtf8Bytes(data.vehicleNumber, 38),
        academicYear: truncateUtf8Bytes(data.academicYear, 28),
        lastAccessedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      onProgress(Math.round((i / data.files.length) * 90) + 10, `Registering ${file.name}...`, i);
      try {
        await setDoc(docRef, payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `documents/${docRef.id}`);
      }

      if (provider === 'firestore') {
        try {
          onProgress(Math.round((i / data.files.length) * 90) + 16, `Uploading ${file.name}...`, i);
          await uploadFileChunks({
            ownerId: u.uid,
            docId: docRef.id,
            side: 'front',
            file,
            signal: data.signal,
            onProgress: (cp) => {
              const overall = Math.round(((i + cp / 100) / data.files.length) * 78) + 16;
              onProgress(overall, `Storing ${file.name} (${cp}%)`, i);
            },
          });

          if (hasBack && data.backFile) {
            onProgress(95, `Storing back side ${data.backFile.name}...`, i);
            await uploadFileChunks({
              ownerId: u.uid,
              docId: docRef.id,
              side: 'back',
              file: data.backFile,
              signal: data.signal,
            });
          }
        } catch (err) {
          // Clean up orphaned parent document if chunk upload failed or was cancelled
          await removeDocumentRecord({ id: docRef.id, ...payload }).catch(() => null);
          throw err;
        }
      }

      try {
        await addDoc(collection(db, 'documentVersions'), {
          ownerId: u.uid,
          docId: docRef.id,
          versionNumber: 1,
          fileName: safeFileName,
          mimeType: safeMime,
          sizeBytes: Math.round(file.size),
          sha256: hash,
          note: provider === 'gdrive' ? 'Uploaded to Google Drive' : 'Initial upload',
          createdAt: now,
        });
      } catch {
        // Non-blocking version log so successful uploads never appear failed
      }

      if (i === 0 && data.createReminder && data.reminderDate) {
        await addDoc(collection(db, 'reminders'), {
          ownerId: u.uid,
          title: truncateUtf8Bytes(`${baseTitle} — Reminder / Renewal`, 190),
          type: data.department === 'medical' ? 'medical' : 'expiry',
          dueDate: data.reminderDate.slice(0, 20),
          remindAt: data.reminderDate.slice(0, 20),
          status: 'upcoming',
          priority: 'high',
          familyMemberId: safeMemberId,
          department: data.department,
          linkedDocId: docRef.id,
          notes: truncateUtf8Bytes(data.issuingAuthority ? `Issuing authority: ${data.issuingAuthority}` : '', 900),
          createdAt: now,
          updatedAt: now,
        }).catch(() => null);
      }

      await logActivity('Uploaded', 'document', baseTitle, data.department, `${safeFileName} (${formatBytes(file.size)})`);
      onProgress(Math.round(((i + 1) / data.files.length) * 100), `Saved ${file.name}`, i);
    }

    if (provider === 'gdrive') refreshDriveQuota(false);
    onProgress(100, 'Complete');
    showToast(`Document${data.files.length > 1 ? 's' : ''} uploaded successfully.`);
  };

  const handleOpenDoc = useCallback(async (d: DocumentRecord) => {
    setActiveDoc(d);
    if (auth.currentUser && auth.currentUser.uid === d.ownerId) {
      updateDoc(doc(db, 'documents', d.id), { lastAccessedAt: new Date().toISOString() }).catch(() => null);
    }
  }, []);

  const handleUpdateDoc = async (docId: string, patch: Partial<DocumentRecord>, logAction?: string) => {
    const u = await ensureUser();
    if (!u) return;
    const now = new Date().toISOString();
    const target = documents.find((d) => d.id === docId);
    const isDocOwnerUser = target?.ownerId === u.uid;
    try {
      if (Object.keys(patch).length > 0) {
        const sharingChanged = patch.visibility !== undefined || patch.sharedWithEmails !== undefined || patch.sharedWithEditorEmails !== undefined;
        let finalPatch: Partial<DocumentRecord> & { updatedAt: string } = { ...patch, updatedAt: now };
        if (isDocOwnerUser && sharingChanged) {
          const nextVis = patch.visibility ?? target?.visibility ?? 'private';
          const nextEditors =
            nextVis === 'shared'
              ? sanitizeEmailList(patch.sharedWithEditorEmails ?? target?.sharedWithEditorEmails ?? [])
              : [];
          const nextEmails =
            nextVis === 'shared'
              ? Array.from(
                  new Set([
                    ...sanitizeEmailList(patch.sharedWithEmails ?? target?.sharedWithEmails ?? []),
                    ...nextEditors,
                  ])
                ).slice(0, 10)
              : [];
          finalPatch = {
            ...patch,
            visibility: nextVis,
            sharedWithEmails: nextEmails,
            sharedWithEditorEmails: nextEditors,
            updatedAt: now,
          };
        }
        await updateDoc(doc(db, 'documents', docId), finalPatch);
        setActiveDoc((prev) => (prev && prev.id === docId ? { ...prev, ...finalPatch } : prev));
      }
      if (logAction) {
        if (isDocOwnerUser) {
          await logActivity(logAction, 'document', target?.title || docId, target?.department || '');
        }
        showToast(logAction);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documents/${docId}`);
    }
  };

  const handleReplaceFile = async (
    docRec: DocumentRecord,
    file: Blob,
    fileName: string,
    mimeType: string,
    note: string,
    side: 'front' | 'back' = 'front'
  ) => {
    const u = await ensureUser();
    if (!u) return;
    const now = new Date().toISOString();
    const nextVersion = (docRec.version || 1) + 1;
    const hash = await computeSha256(file);
    const isBack = side === 'back';
    const oldChunkCount = isBack ? docRec.backChunkCount || 0 : docRec.chunkCount || 0;
    const chunkCount = await uploadFileChunks({
      ownerId: u.uid,
      docId: docRec.id,
      side,
      file,
      isReplacement: true,
    });
    const docPatch = isBack
      ? {
          backFileName: fileName,
          backMimeType: mimeType,
          backSizeBytes: file.size,
          backChunkCount: chunkCount,
          version: nextVersion,
          updatedAt: now,
        }
      : {
          fileName,
          mimeType,
          sizeBytes: file.size,
          sha256: hash,
          chunkCount,
          version: nextVersion,
          updatedAt: now,
        };
    await updateDoc(doc(db, 'documents', docRec.id), docPatch);
    if (oldChunkCount > chunkCount) {
      await deleteTrailingChunks(docRec.id, side, chunkCount);
    }
    await addDoc(collection(db, 'documentVersions'), {
      ownerId: u.uid,
      docId: docRec.id,
      versionNumber: nextVersion,
      fileName,
      mimeType,
      sizeBytes: file.size,
      sha256: hash,
      note: `${isBack ? '[Back] ' : ''}${note}`,
      createdAt: now,
    });
    setActiveDoc((prev) => (prev && prev.id === docRec.id ? { ...prev, ...docPatch } : prev));
    await logActivity('Updated version', 'document', docRec.title, docRec.department, `v${nextVersion}: ${note}`);
    showToast(`Saved version ${nextVersion}`);
  };

  const handleDeleteDoc = async (docRec: DocumentRecord, permanent: boolean) => {
    const u = await ensureUser();
    if (!u) return;
    if (permanent) {
      setConfirmDeleteDoc(docRec);
    } else {
      await handleUpdateDoc(docRec.id, { isTrashed: true, trashedAt: new Date().toISOString() }, 'Moved to trash');
      if (activeDoc?.id === docRec.id) setActiveDoc(null);
    }
  };

  const executePermanentDelete = async () => {
    const target = confirmDeleteDoc;
    if (!target) return;
    setConfirmDeleteDoc(null);
    try {
      await removeDocumentRecord(target);
      if (activeDoc?.id === target.id) setActiveDoc(null);
      await logActivity('Deleted permanently', 'document', target.title, target.department);
      if (target.storageProvider === 'gdrive') refreshDriveQuota(false);
      showToast('Document permanently deleted.');
    } catch (err) {
      showToast(toUserFriendlyMessage(err, 'delete'));
    }
  };

  const handleBulkExport = async (docs: DocumentRecord[]) => {
    showToast(`Preparing ZIP for ${docs.length} document(s)...`);
    await exportVaultAsZip({
      documents: docs,
      familyMembers,
      extraMetadata: {},
      zipName: `lifevault_selected_${new Date().toISOString().slice(0, 10)}.zip`,
      includeFiles: true,
    });
    showToast('Export downloaded.');
  };

  const handleRestoreBackupJson = async (jsonText: string) => {
    const u = await ensureUser();
    if (!u) return;
    try {
      const parsed = JSON.parse(jsonText);
      const now = new Date().toISOString();
      let restored = 0;
      if (Array.isArray(parsed.notes)) {
        for (const n of parsed.notes.slice(0, 50)) {
          await addDoc(collection(db, 'notes'), {
            ownerId: u.uid,
            title: String(n.title || 'Restored Note').slice(0, 200),
            content: String(n.content || '').slice(0, 20000),
            folder: String(n.folder || 'Restored').slice(0, 120),
            category: 'Personal Note',
            tags: Array.isArray(n.tags) ? n.tags.map((t: unknown) => String(t).slice(0, 60)).slice(0, 15) : [],
            isPinned: Boolean(n.isPinned),
            createdAt: now,
            updatedAt: now,
          });
          restored++;
        }
      }
      if (Array.isArray(parsed.reminders)) {
        for (const r of parsed.reminders.slice(0, 50)) {
          await addDoc(collection(db, 'reminders'), {
            ownerId: u.uid,
            title: String(r.title || 'Restored Reminder').slice(0, 200),
            type: ['expiry', 'medical', 'exam', 'travel', 'finance', 'vehicle', 'custom'].includes(r.type) ? r.type : 'custom',
            dueDate: String(r.dueDate || now.slice(0, 10)).slice(0, 20),
            status: ['upcoming', 'completed', 'dismissed'].includes(r.status) ? r.status : 'upcoming',
            priority: ['low', 'medium', 'high'].includes(r.priority) ? r.priority : 'medium',
            notes: String(r.notes || '').slice(0, 1000),
            createdAt: now,
            updatedAt: now,
          });
          restored++;
        }
      }
      await logActivity('Restored backup', 'vault', 'Metadata JSON', '', `Restored ${restored} record(s)`);
      showToast(`Restored ${restored} note/reminder record(s) from backup.`);
    } catch {
      showToast('Invalid JSON backup file.');
    }
  };

  const commonDocHandlers = {
    documents,
    familyMembers,
    folders,
    onOpenDoc: handleOpenDoc,
    onOpenUpload: (dept?: string, cat?: string, memberId?: string) => setUploadCtx({ dept, cat, memberId }),
    onToggleFavourite: (d: DocumentRecord) => handleUpdateDoc(d.id, { isFavourite: !d.isFavourite }),
    onArchive: (d: DocumentRecord) => handleUpdateDoc(d.id, { isArchived: !d.isArchived }, d.isArchived ? 'Restored from archive' : 'Archived'),
    onRestore: (d: DocumentRecord) => handleUpdateDoc(d.id, { isTrashed: false, isArchived: false }, 'Restored document'),
    onDeleteDoc: handleDeleteDoc,
    onBulkExport: handleBulkExport,
    onNewFolder: (dept: string, isCustomCat = false) => setFolderModal({ open: true, dept, isCustomCat }),
  };

  const activeDocs = documents.filter((d) => !d.isTrashed && !d.isArchived);
  const archivedDocs = documents.filter((d) => !d.isTrashed && d.isArchived);
  const trashedDocs = documents.filter((d) => d.isTrashed);

  const renderContent = () => {
    if (searchResults !== null) {
      return (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold">Search Results for “{searchQuery}”</h1>
              <p className="text-xs text-slate-500">Matched title, person, category, tags, OCR text, year, hospital, company & remarks.</p>
            </div>
            <button onClick={() => setSearchQuery('')} className="vault-btn-secondary py-1.5 text-xs">Clear Search</button>
          </div>
          <DocumentList
            documents={searchResults}
            familyMembers={familyMembers}
            showDepartmentFilter
            emptyTitle="No matching documents found"
            emptySubtitle="Try searching by person name, category (e.g. PAN, 10th, blood), year, or tag."
            onOpenDoc={handleOpenDoc}
            onToggleFavourite={commonDocHandlers.onToggleFavourite}
            onArchive={commonDocHandlers.onArchive}
            onDelete={handleDeleteDoc}
            onBulkExport={handleBulkExport}
          />
        </div>
      );
    }

    switch (nav) {
      case 'dashboard': {
        const effQuota =
          driveConnected && driveQuota && driveQuota.limitBytes > 0
            ? driveQuota.limitBytes
            : settings.storageQuotaBytes;
        const effUsed =
          driveConnected && driveQuota && driveQuota.limitBytes > 0
            ? driveQuota.usedBytes
            : usedBytes;
        const storageLabel = driveConnected
          ? 'Google Drive Connected'
          : isGoogleDriveConfigured()
            ? 'Private Vault · Connect Drive for 100 GB+'
            : 'Private Vault Storage';
        return (
          <DashboardView
            user={user}
            documents={documents}
            familyMembers={familyMembers}
            reminders={reminders}
            travelBookings={travelBookings}
            examRecords={examRecords}
            usedBytes={effUsed}
            quotaBytes={effQuota}
            storageLabel={storageLabel}
            onNavigate={setNav}
            onOpenUpload={(dept) => setUploadCtx({ dept })}
            onOpenDoc={handleOpenDoc}
            onSignIn={handleSignIn}
          />
        );
      }
      case 'documents':
        return (
          <div className="space-y-5 animate-fade-in">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-900 text-teal-400"><FolderOpen className="h-5 w-5" /></div>
                <div>
                  <h1 className="text-xl font-bold sm:text-2xl">My Documents</h1>
                  <p className="text-xs text-slate-500 sm:text-sm">All files across every department, folder, and family member.</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setFolderModal({ open: true, dept: 'documents', isCustomCat: false })} className="vault-btn-secondary py-2 text-xs"><FolderPlus className="h-4 w-4" /> New Folder</button>
                <button onClick={() => setUploadCtx({ dept: 'documents' })} className="vault-btn-primary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload</button>
              </div>
            </div>
            {folders.filter((f) => !f.isCustomCategory).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {folders.filter((f) => !f.isCustomCategory).map((f) => (
                  <div key={f.id} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-navy-850">
                    <FolderOpen className="h-3.5 w-3.5 text-teal-600" /> {f.name}
                    <button onClick={() => deleteSingleDocSafe('folders', f.id)} className="text-slate-300 hover:text-rose-500"><X className="h-3 w-3" /></button>
                  </div>
                ))}
              </div>
            )}
            <DocumentList
              documents={activeDocs}
              familyMembers={familyMembers}
              showDepartmentFilter
              onOpenDoc={handleOpenDoc}
              onUploadClick={() => setUploadCtx({ dept: 'documents' })}
              onToggleFavourite={commonDocHandlers.onToggleFavourite}
              onArchive={commonDocHandlers.onArchive}
              onDelete={handleDeleteDoc}
              onBulkExport={handleBulkExport}
            />
          </div>
        );
      case 'education':
        return <EducationView {...commonDocHandlers} />;
      case 'identity':
        return <IdentityView {...commonDocHandlers} />;
      case 'medical':
        return <MedicalView {...commonDocHandlers} />;
      case 'family':
        return (
          <FamilyView
            {...commonDocHandlers}
            onAddMember={() => setMemberModal({ open: true, item: null })}
            onEditMember={(m) => setMemberModal({ open: true, item: m })}
            onDeleteMember={async (m) => {
              if (!window.confirm(`Delete profile "${m.name}"? Documents remain safely in your vault.`)) return;
              await deleteSingleDocSafe('familyMembers', m.id);
              await logActivity('Removed member', 'family', m.name);
              showToast('Family profile removed.');
            }}
          />
        );
      case 'travel':
        return (
          <TravelView
            {...commonDocHandlers}
            bookings={travelBookings}
            onAddBooking={(mode) => setTravelModal({ open: true, item: null, mode })}
            onEditBooking={(b) => setTravelModal({ open: true, item: b })}
            onDeleteBooking={async (b) => {
              await deleteSingleDocSafe('travelBookings', b.id);
              showToast('Travel record deleted.');
            }}
          />
        );
      case 'exams':
        return (
          <ExamsView
            {...commonDocHandlers}
            exams={examRecords}
            onAddExam={() => setExamModal({ open: true, item: null })}
            onEditExam={(e) => setExamModal({ open: true, item: e })}
            onDeleteExam={async (e) => {
              await deleteSingleDocSafe('examRecords', e.id);
              showToast('Exam event deleted.');
            }}
          />
        );
      case 'finance':
        return (
          <GenericDeptView
            {...commonDocHandlers}
            department="finance"
            title="Financial Records"
            subtitle="Passbooks, statements, FDs, loans, insurance, ITR, Form 16 & investments."
            icon={<Landmark className="h-5 w-5" />}
            warning="Security Rule: Never store banking passwords, card PINs, CVVs, OTPs, or internet banking credentials."
            categories={FINANCE_CATEGORIES}
          />
        );
      case 'career':
        return (
          <GenericDeptView
            {...commonDocHandlers}
            department="career"
            title="Career & Employment"
            subtitle="Resumes, offer letters, salary slips, experience certs, appraisals & internships."
            icon={<Briefcase className="h-5 w-5" />}
            categories={CAREER_CATEGORIES}
          />
        );
      case 'property':
        return <PropertyView {...commonDocHandlers} />;
      case 'photos':
        return (
          <GenericDeptView
            {...commonDocHandlers}
            department="photos"
            title="Photos, Signatures & Media"
            subtitle="Gallery with thumbnails, videos, zoom, full-screen viewing, rotation, and image editing."
            icon={<ImageIcon className="h-5 w-5" />}
            categories={PHOTOS_CATEGORIES}
          />
        );
      case 'handwritten':
        return (
          <HandwrittenNotesView
            {...commonDocHandlers}
            notes={notes}
            onAddNote={() => setNoteModal({ open: true, item: null })}
            onEditNote={(n) => setNoteModal({ open: true, item: n })}
            onDeleteNote={async (n) => {
              await deleteSingleDocSafe('notes', n.id);
              showToast('Note deleted.');
            }}
            onTogglePin={async (n) => {
              await updateDoc(doc(db, 'notes', n.id), { isPinned: !n.isPinned });
            }}
          />
        );
      case 'certificates':
        return (
          <GenericDeptView
            {...commonDocHandlers}
            department="certificates"
            title="Important Certificates"
            subtitle="Birth, marriage, online course, training, competition, and achievement certificates."
            icon={<Award className="h-5 w-5" />}
            categories={CERTIFICATES_CATEGORIES}
          />
        );
      case 'notes':
        return (
          <NotesPersonalView
            {...commonDocHandlers}
            notes={notes}
            onAddNote={() => setNoteModal({ open: true, item: null })}
            onEditNote={(n) => setNoteModal({ open: true, item: n })}
            onDeleteNote={async (n) => {
              await deleteSingleDocSafe('notes', n.id);
              showToast('Note deleted.');
            }}
            onTogglePin={async (n) => {
              await updateDoc(doc(db, 'notes', n.id), { isPinned: !n.isPinned });
            }}
          />
        );
      case 'reminders':
        return (
          <RemindersCalendarView
            reminders={reminders}
            documents={documents}
            travelBookings={travelBookings}
            examRecords={examRecords}
            onAddReminder={() => setReminderModal({ open: true, item: null })}
            onToggleComplete={async (r) => {
              await updateDoc(doc(db, 'reminders', r.id), {
                status: r.status === 'completed' ? 'upcoming' : 'completed',
                updatedAt: new Date().toISOString(),
              });
            }}
            onDeleteReminder={async (r) => {
              await deleteSingleDocSafe('reminders', r.id);
              showToast('Reminder removed.');
            }}
          />
        );
      case 'favourites':
        return (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-900/30"><Star className="h-5 w-5" /></div>
              <div>
                <h1 className="text-xl font-bold sm:text-2xl">Favourites</h1>
                <p className="text-xs text-slate-500">Starred documents across every department.</p>
              </div>
            </div>
            <DocumentList
              documents={activeDocs.filter((d) => d.isFavourite)}
              familyMembers={familyMembers}
              showDepartmentFilter
              emptyTitle="No favourites yet"
              emptySubtitle="Click the star icon on any document to keep it handy here."
              onOpenDoc={handleOpenDoc}
              onToggleFavourite={commonDocHandlers.onToggleFavourite}
              onArchive={commonDocHandlers.onArchive}
              onDelete={handleDeleteDoc}
              onBulkExport={handleBulkExport}
            />
          </div>
        );
      case 'archive':
        return (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-200 text-slate-700 dark:bg-navy-800 dark:text-slate-300"><Archive className="h-5 w-5" /></div>
                <div>
                  <h1 className="text-xl font-bold sm:text-2xl">Archive & Trash</h1>
                  <p className="text-xs text-slate-500">Restore archived files or recover deleted items within 30 days.</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setArchiveTab('archived')} className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${archiveTab === 'archived' ? 'bg-navy-900 text-white dark:bg-teal-600' : 'vault-btn-secondary py-2'}`}>Archive ({archivedDocs.length})</button>
                <button onClick={() => setArchiveTab('trash')} className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${archiveTab === 'trash' ? 'bg-rose-600 text-white' : 'vault-btn-secondary py-2'}`}><Trash2 className="h-3.5 w-3.5" /> Trash ({trashedDocs.length})</button>
              </div>
            </div>
            <DocumentList
              documents={archiveTab === 'archived' ? archivedDocs : trashedDocs}
              familyMembers={familyMembers}
              showDepartmentFilter
              isTrashView={archiveTab === 'trash'}
              emptyTitle={archiveTab === 'archived' ? 'Archive is empty' : 'Trash is empty'}
              emptySubtitle={archiveTab === 'archived' ? 'Archived records stay safe out of your main view.' : 'Deleted documents land here before permanent removal.'}
              onOpenDoc={handleOpenDoc}
              onToggleFavourite={commonDocHandlers.onToggleFavourite}
              onRestore={commonDocHandlers.onRestore}
              onDelete={handleDeleteDoc}
            />
          </div>
        );
      case 'settings':
        return (
          <SettingsView
            user={user}
            settings={settings}
            documents={documents}
            familyMembers={familyMembers}
            reminders={reminders}
            travelBookings={travelBookings}
            examRecords={examRecords}
            notes={notes}
            activityLogs={activityLogs}
            capabilities={capabilities}
            usedBytes={usedBytes}
            driveConnected={driveConnected}
            driveQuota={driveQuota}
            onConnectDrive={handleConnectDrive}
            onDisconnectDrive={handleDisconnectDrive}
            onUpdateSettings={async (patch) => {
              const u = await ensureUser();
              if (!u) return;
              const next = { ...settings, ...patch, ownerId: u.uid, updatedAt: new Date().toISOString() };
              try {
                await setDoc(doc(db, 'userSettings', u.uid), next, { merge: true });
                setSettings(next);
                showToast('Settings saved.');
              } catch (err) {
                showToast(toUserFriendlyMessage(err, 'update'));
              }
            }}
            onLockNow={() => setIsLocked(true)}
            onSignOut={async () => {
              revokeAccessToken();
              clearDriveCache();
              await signOut(auth);
              showToast('Signed out safely.');
            }}
            onSignIn={handleSignIn}
            onRestoreBackupJson={handleRestoreBackupJson}
            onToast={showToast}
          />
        );
      default:
        return null;
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8FB] dark:bg-navy-950">
        <div className="flex flex-col items-center gap-3">
          <VaultLogo className="h-12 w-12 animate-pulse" />
          <p className="text-xs font-semibold tracking-wide text-slate-500">Opening LifeVault...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F6F8FB] text-navy-900 dark:bg-[#061120] dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200/80 bg-navy-900 text-slate-200 lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <VaultLogo className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold tracking-tight text-white">{APP_NAME}</p>
            <p className="truncate text-[10px] font-medium text-teal-400">Personal & Family Vault</p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {NAV_ITEMS.map((item, idx) => {
            const active = nav === item.id && !searchQuery;
            return (
              <button
                key={item.id}
                onClick={() => { setNav(item.id); setSearchQuery(''); }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition ${
                  active
                    ? 'bg-teal-600/20 text-teal-300 ring-1 ring-teal-500/30'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <span className="w-4 shrink-0 text-[10px] font-semibold text-slate-500">{idx + 1}</span>
                <NavIcon name={item.icon} className={`h-4 w-4 shrink-0 ${active ? 'text-teal-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 text-[11px] text-slate-400">
          {user ? (
            <div className="flex items-center gap-2.5">
              {user.photoURL ? (
                <img src={user.photoURL} alt="User" className="h-8 w-8 rounded-full" />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                  {(user.displayName || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{user.displayName || 'Owner'}</p>
                <p className="truncate text-[10px]">{user.email}</p>
              </div>
            </div>
          ) : (
            <button onClick={handleSignIn} className="w-full rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-500">
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md dark:border-slate-800/80 dark:bg-navy-900/85 sm:px-6">
          <button onClick={() => setMobileMenuOpen(true)} className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-navy-800" aria-label="Menu">
            <Menu className="h-5 w-5" />
          </button>

          {/* Global Smart Search */}
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents, Aadhaar, mother's reports, 2025 tickets, tags..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-8 text-xs sm:text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15 dark:border-slate-700 dark:bg-navy-800 dark:focus:bg-navy-900"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button onClick={() => setUploadCtx({ dept: nav === 'dashboard' || nav === 'archive' || nav === 'settings' || nav === 'reminders' || nav === 'favourites' || nav === 'family' ? 'documents' : nav })} className="vault-btn-primary hidden py-2 px-3.5 text-xs sm:inline-flex">
              <UploadCloud className="h-4 w-4" /> Quick Upload
            </button>
            <button onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800" title="Toggle theme">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user && (
              <button onClick={() => setIsLocked(true)} className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800" title="Lock Vault">
                <Lock className="h-4 w-4" />
              </button>
            )}
            <button onClick={() => setNav('reminders')} className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-800" title="Reminders">
              <Bell className="h-4 w-4" />
              {reminders.some((r) => r.status === 'upcoming') && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-teal-500" />
              )}
            </button>
          </div>
        </header>

        {/* Embedded Preview Sign-In Fallback Banner */}
        {authFallbackLink && !user && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900">
            <span>Popup sign-in was blocked by the preview frame.</span>
            <a href={getStandaloneLocalhostUrl()} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-navy-900 px-3 py-1.5 font-semibold text-white">
              Open in Browser to Sign In
            </a>
          </div>
        )}

        {/* Content + Desktop Right Panel */}
        <div className="flex flex-1 min-w-0">
          <main className="min-w-0 flex-1 p-4 pb-24 sm:p-6 lg:pb-8">
            <div className="mx-auto max-w-5xl">{renderContent()}</div>
          </main>

          <RightPanel
            documents={documents}
            reminders={reminders}
            travelBookings={travelBookings}
            examRecords={examRecords}
            usedBytes={driveConnected && driveQuota && driveQuota.limitBytes > 0 ? driveQuota.usedBytes : usedBytes}
            quotaBytes={driveConnected && driveQuota && driveQuota.limitBytes > 0 ? driveQuota.limitBytes : settings.storageQuotaBytes}
            storageLabel={driveConnected ? 'Google Drive Connected' : 'Private Vault Storage'}
            onNavigate={setNav}
            onOpenReminderModal={() => setReminderModal({ open: true, item: null })}
            onOpenDoc={handleOpenDoc}
          />
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-navy-900/95"
      >
        {([
          { id: 'dashboard', label: 'Home', icon: 'LayoutDashboard' },
          { id: 'documents', label: 'Files', icon: 'FolderOpen' },
        ] as const).map((it) => (
          <button
            type="button"
            key={it.id}
            onClick={() => {
              setNav(it.id);
              setSearchQuery('');
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex min-w-[56px] flex-col items-center gap-0.5 px-3 py-0.5 text-[10px] font-semibold transition ${
              nav === it.id && !mobileMenuOpen ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <NavIcon name={it.icon} className="h-5 w-5" />
            {it.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setUploadCtx({ dept: nav === 'dashboard' || nav === 'archive' || nav === 'settings' || nav === 'reminders' || nav === 'favourites' || nav === 'family' ? 'documents' : nav });
          }}
          aria-label="Quick Upload"
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg transition active:scale-95"
        >
          <UploadCloud className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setNav('reminders');
            setSearchQuery('');
            setMobileMenuOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex min-w-[56px] flex-col items-center gap-0.5 px-3 py-0.5 text-[10px] font-semibold transition ${
            nav === 'reminders' && !mobileMenuOpen ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Bell className="h-5 w-5" />
          Alerts
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="More departments and settings"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-more-drawer"
          className={`flex min-w-[56px] flex-col items-center gap-0.5 px-3 py-0.5 text-[10px] font-semibold transition ${
            mobileMenuOpen || !['dashboard', 'documents', 'reminders'].includes(nav)
              ? 'text-teal-600 dark:text-teal-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Menu className="h-5 w-5" />
          More
        </button>
      </nav>

      {/* Mobile More Drawer (separate fixed backdrop + drawer layers for reliable mobile scrolling & touch) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="LifeVault navigation menu">
          <div
            className="fixed inset-0 bg-navy-950/70 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            id="mobile-more-drawer"
            className="fixed inset-y-0 left-0 z-[70] flex h-[100dvh] w-80 max-w-[85vw] flex-col bg-navy-900 text-slate-100 shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <VaultLogo className="h-8 w-8 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold tracking-tight text-white">{APP_NAME}</p>
                  <p className="text-[10px] font-medium text-teal-400">All 16 Sections</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 hover:bg-navy-800 hover:text-white active:bg-navy-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            >
              <div className="space-y-0.5">
                {NAV_ITEMS.map((item, idx) => {
                  const active = nav === item.id && !searchQuery;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => {
                        setNav(item.id);
                        setSearchQuery('');
                        setMobileMenuOpen(false);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition active:scale-[0.99] ${
                        active
                          ? 'bg-teal-600/20 text-teal-300 ring-1 ring-teal-500/30'
                          : 'text-slate-200 hover:bg-navy-800 active:bg-navy-800'
                      }`}
                    >
                      <span className="w-4 shrink-0 text-[10px] font-semibold text-slate-500">{idx + 1}</span>
                      <NavIcon name={item.icon} className={`h-4 w-4 shrink-0 ${active ? 'text-teal-400' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            <div className="shrink-0 space-y-2.5 border-t border-slate-800 bg-navy-950/60 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-navy-800 py-2 text-xs font-semibold text-slate-200 hover:bg-navy-700"
                >
                  {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setIsLocked(true);
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-navy-800 py-2 text-xs font-semibold text-slate-200 hover:bg-navy-700"
                  >
                    <Lock className="h-3.5 w-3.5" /> Lock Vault
                  </button>
                )}
              </div>
              {user ? (
                <div className="flex items-center gap-2.5 rounded-xl bg-navy-800/70 px-3 py-2">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="User" className="h-8 w-8 rounded-full" />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                      {(user.displayName || 'U').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{user.displayName || 'Owner'}</p>
                    <p className="truncate text-[10px] text-slate-400">{user.email}</p>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignIn();
                  }}
                  className="w-full rounded-xl bg-teal-600 py-2.5 text-xs font-semibold text-white hover:bg-teal-500 active:bg-teal-700"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Auto-Lock Overlay */}
      {isLocked && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-navy-950/90 p-6 backdrop-blur-xl">
          <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-navy-900 p-8 text-center text-white shadow-2xl">
            <VaultLogo className="mx-auto h-14 w-14" />
            <h2 className="mt-4 text-xl font-bold">Vault Locked</h2>
            <p className="mt-1.5 text-xs text-slate-400">Your LifeVault session was locked to protect your sensitive records.</p>
            <button
              onClick={() => {
                lastActivityRef.current = Date.now();
                setIsLocked(false);
              }}
              className="vault-btn-primary mt-6 w-full"
            >
              <Unlock className="h-4 w-4" /> Unlock Vault
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      {uploadCtx && (
        <UploadModal
          initialDepartment={uploadCtx.dept}
          initialCategory={uploadCtx.cat}
          initialFamilyMemberId={uploadCtx.memberId}
          defaultStorageProvider={settings.preferredStorageProvider}
          driveConnected={driveConnected}
          familyMembers={familyMembers}
          folders={folders}
          existingDocs={documents}
          geminiConfigured={Boolean(capabilities?.geminiConfigured)}
          onClose={() => setUploadCtx(null)}
          onUpload={handleUpload}
        />
      )}

      {confirmDeleteDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-navy-850">
            <h3 id="delete-confirm-title" className="text-base font-bold text-navy-900 dark:text-white">
              Permanently Delete Document?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              You are about to permanently delete <strong>{confirmDeleteDoc.title}</strong> ({confirmDeleteDoc.fileName})
              {confirmDeleteDoc.storageProvider === 'gdrive' ? ' from both your vault and Google Drive.' : ' and all stored file chunks.'} This action affects 1 document and cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteDoc(null)} className="vault-btn-secondary py-2 text-xs">
                Cancel
              </button>
              <button type="button" onClick={executePermanentDelete} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700">
                Confirm Permanent Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {activeDoc && (
        <DocumentViewerModal
          docRec={activeDoc}
          familyMembers={familyMembers}
          revealSeconds={settings.revealSeconds}
          signedLinksReady={Boolean(capabilities?.signedDownloadLinksReady)}
          onClose={() => setActiveDoc(null)}
          onUpdate={handleUpdateDoc}
          onReplaceFile={handleReplaceFile}
          onTrashOrDelete={handleDeleteDoc}
          onCreateReminder={(d) =>
            setReminderModal({
              open: true,
              item: {
                title: `${d.title} — Renewal / Follow-up`,
                type: d.department === 'medical' ? 'medical' : 'expiry',
                dueDate: d.expiryDate || d.followUpDate || new Date().toISOString().slice(0, 10),
                familyMemberId: d.familyMemberId,
                department: d.department,
                linkedDocId: d.id,
              },
            })
          }
          onToast={showToast}
        />
      )}

      {memberModal.open && (
        <FamilyMemberModal
          initial={memberModal.item}
          onClose={() => setMemberModal({ open: false })}
          onSave={async (data) => {
            const u = await ensureUser();
            if (!u) return;
            const now = new Date().toISOString();
            if (memberModal.item) {
              await updateDoc(doc(db, 'familyMembers', memberModal.item.id), { ...data, updatedAt: now });
              showToast('Family profile updated.');
            } else {
              await addDoc(collection(db, 'familyMembers'), { ...data, ownerId: u.uid, createdAt: now, updatedAt: now });
              await logActivity('Added member', 'family', data.name);
              showToast('Family member added.');
            }
          }}
        />
      )}

      {travelModal.open && (
        <TravelModal
          initial={travelModal.item}
          defaultMode={travelModal.mode}
          familyMembers={familyMembers}
          documents={documents}
          onClose={() => setTravelModal({ open: false })}
          onSave={async (data) => {
            const u = await ensureUser();
            if (!u) return;
            const now = new Date().toISOString();
            if (travelModal.item) {
              await updateDoc(doc(db, 'travelBookings', travelModal.item.id), { ...data, updatedAt: now });
              showToast('Travel record updated.');
            } else {
              await addDoc(collection(db, 'travelBookings'), { ...data, ownerId: u.uid, createdAt: now, updatedAt: now });
              await logActivity('Added journey', 'travel', data.title, 'travel');
              showToast('Travel booking saved.');
            }
          }}
        />
      )}

      {examModal.open && (
        <ExamModal
          initial={examModal.item}
          familyMembers={familyMembers}
          documents={documents}
          onClose={() => setExamModal({ open: false })}
          onSave={async (data) => {
            const u = await ensureUser();
            if (!u) return;
            const now = new Date().toISOString();
            if (examModal.item) {
              await updateDoc(doc(db, 'examRecords', examModal.item.id), { ...data, updatedAt: now });
              showToast('Exam event updated.');
            } else {
              await addDoc(collection(db, 'examRecords'), { ...data, ownerId: u.uid, createdAt: now, updatedAt: now });
              await logActivity('Added exam', 'exams', data.title, 'exams');
              showToast('Examination event saved.');
            }
          }}
        />
      )}

      {reminderModal.open && (
        <ReminderModal
          initial={reminderModal.item}
          familyMembers={familyMembers}
          onClose={() => setReminderModal({ open: false })}
          onSave={async (data) => {
            const u = await ensureUser();
            if (!u) return;
            const now = new Date().toISOString();
            await addDoc(collection(db, 'reminders'), { ...data, ownerId: u.uid, createdAt: now, updatedAt: now });
            await logActivity('Created reminder', 'reminder', data.title);
            showToast('Reminder created.');
          }}
        />
      )}

      {noteModal.open && (
        <NoteModal
          initial={noteModal.item}
          familyMembers={familyMembers}
          onClose={() => setNoteModal({ open: false })}
          onSave={async (data) => {
            const u = await ensureUser();
            if (!u) return;
            const now = new Date().toISOString();
            if (noteModal.item) {
              await updateDoc(doc(db, 'notes', noteModal.item.id), { ...data, updatedAt: now });
              showToast('Note updated.');
            } else {
              await addDoc(collection(db, 'notes'), { ...data, ownerId: u.uid, createdAt: now, updatedAt: now });
              await logActivity('Created note', 'note', data.title, 'notes');
              showToast('Note saved.');
            }
          }}
        />
      )}

      {folderModal.open && (
        <FolderModal
          defaultDepartment={folderModal.dept}
          isCustomCategory={folderModal.isCustomCat}
          onClose={() => setFolderModal({ open: false, dept: 'documents', isCustomCat: false })}
          onSave={async (data) => {
            const u = await ensureUser();
            if (!u) return;
            await addDoc(collection(db, 'folders'), { ...data, ownerId: u.uid, createdAt: new Date().toISOString() });
            showToast(`${data.isCustomCategory ? 'Category' : 'Folder'} "${data.name}" created.`);
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-[90] -translate-x-1/2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl ring-1 ring-teal-500/40 lg:bottom-6">
          {toast}
        </div>
      )}
    </div>
  );
}
