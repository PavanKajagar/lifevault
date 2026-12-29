import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArchiveRestore,
  CheckCircle2,
  Cloud,
  Cpu,
  Download,
  HardDrive,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  ActivityLog,
  Capabilities,
  DocumentRecord,
  ExamRecord,
  FamilyMember,
  PersonalNote,
  Reminder,
  StorageProvider,
  TravelBooking,
  UserSettings,
} from '../types';
import { exportVaultAsZip, formatBytes } from '../utils/fileStorage';
import { FIRESTORE_FREE_TIER_BYTES, STORAGE_QUOTA_PRESETS } from '../constants';
import { isGoogleDriveConfigured } from '../services/googleAuth';
import type { DriveStorageQuota } from '../services/googleDrive';
import { toUserFriendlyMessage } from '../utils/errors';

interface Props {
  user: User | null;
  settings: UserSettings;
  documents: DocumentRecord[];
  familyMembers: FamilyMember[];
  reminders: Reminder[];
  travelBookings: TravelBooking[];
  examRecords: ExamRecord[];
  notes: PersonalNote[];
  activityLogs: ActivityLog[];
  capabilities: Capabilities | null;
  usedBytes: number;
  driveConnected: boolean;
  driveQuota: DriveStorageQuota | null;
  onConnectDrive: () => Promise<void>;
  onDisconnectDrive: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onLockNow: () => void;
  onSignOut: () => void;
  onSignIn: () => void;
  onRestoreBackupJson: (jsonText: string) => Promise<void>;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<Props> = ({
  user,
  settings,
  documents,
  familyMembers,
  reminders,
  travelBookings,
  examRecords,
  notes,
  activityLogs,
  capabilities,
  usedBytes,
  driveConnected,
  driveQuota,
  onConnectDrive,
  onDisconnectDrive,
  onUpdateSettings,
  onLockNow,
  onSignOut,
  onSignIn,
  onRestoreBackupJson,
  onToast,
}) => {
  const [exportStatus, setExportStatus] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedMember, setSelectedMember] = useState('all');
  const [busyDrive, setBusyDrive] = useState(false);

  const driveConfigured = isGoogleDriveConfigured();

  const deptBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    documents.filter((d) => !d.isTrashed).forEach((d) => {
      map.set(d.department, (map.get(d.department) || 0) + (d.sizeBytes || 0) + (d.backSizeBytes || 0));
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [documents]);

  const vaultDbBytes = useMemo(
    () =>
      documents
        .filter((d) => !d.isTrashed && d.storageProvider !== 'gdrive')
        .reduce((acc, d) => acc + (d.sizeBytes || 0) + (d.backSizeBytes || 0), 0),
    [documents]
  );

  const handleExport = async (includeFiles: boolean, filterLabel: string, filteredDocs: DocumentRecord[]) => {
    if (!user) {
      onSignIn();
      return;
    }
    setExportStatus('Preparing export...');
    try {
      await exportVaultAsZip({
        documents: filteredDocs,
        familyMembers,
        extraMetadata: { reminders, travelBookings, examRecords, notes },
        zipName: `lifevault_${filterLabel}_${new Date().toISOString().slice(0, 10)}.zip`,
        includeFiles,
        onProgress: (m) => setExportStatus(m),
      });
      onToast(`Exported ${filteredDocs.length} record(s) successfully.`);
    } catch (err) {
      onToast(toUserFriendlyMessage(err, 'download'));
    } finally {
      setExportStatus('');
    }
  };

  const handleDriveClick = async () => {
    setBusyDrive(true);
    try {
      await onConnectDrive();
    } catch (err) {
      onToast(toUserFriendlyMessage(err, 'drive'));
    } finally {
      setBusyDrive(false);
    }
  };

  const activeDocs = documents.filter((d) => !d.isTrashed);
  const filteredExportDocs = activeDocs.filter((d) => {
    if (selectedDept !== 'all' && d.department !== selectedDept) return false;
    if (selectedMember !== 'all' && d.familyMemberId !== selectedMember) return false;
    return true;
  });

  const effectiveQuota =
    driveConnected && driveQuota && driveQuota.limitBytes > 0
      ? driveQuota.limitBytes
      : settings.storageQuotaBytes;
  const effectiveUsed =
    driveConnected && driveQuota && driveQuota.limitBytes > 0 ? driveQuota.usedBytes : usedBytes;
  const quotaPct = Math.min(100, effectiveQuota > 0 ? Math.round((effectiveUsed / effectiveQuota) * 100) : 0);
  const availableBytes = Math.max(0, effectiveQuota - effectiveUsed);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Settings & Security</h1>
        <p className="text-sm text-slate-500">Manage authentication, scalable cloud storage, inactivity lock, backups, and audit logs.</p>
      </div>

      {/* Account & Security */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="vault-card space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-teal-600" /> Account & Session Security
          </div>
          {user ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-navy-900/60">
              <div className="flex min-w-0 items-center gap-3">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="User" className="h-10 w-10 rounded-full" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-teal-300">
                    {(user.displayName || user.email || 'U').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{user.displayName || 'Vault Owner'}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                </div>
              </div>
              <button onClick={onSignOut} className="vault-btn-secondary px-3 py-1.5 text-xs text-rose-600">
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
              <span className="text-xs text-slate-500">Sign in to access your private encrypted vault.</span>
              <button onClick={onSignIn} className="vault-btn-primary py-1.5 text-xs">Sign in with Google</button>
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-navy-900 dark:text-slate-100">Automatic Inactivity Lock</p>
                <p className="text-slate-500">Locks your vault screen after inactivity.</p>
              </div>
              <select
                value={settings.autoLockMinutes}
                onChange={(e) => onUpdateSettings({ autoLockMinutes: Number(e.target.value) })}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-900"
              >
                <option value={0}>Disabled</option>
                <option value={5}>5 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-navy-900 dark:text-slate-100">Sensitive ID Auto Re-mask</p>
                <p className="text-slate-500">Automatically hides Aadhaar/PAN/Passport numbers.</p>
              </div>
              <select
                value={settings.revealSeconds}
                onChange={(e) => onUpdateSettings({ revealSeconds: Number(e.target.value) })}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-900"
              >
                <option value={15}>15 seconds</option>
                <option value={30}>30 seconds</option>
                <option value={60}>60 seconds</option>
              </select>
            </div>
            <button onClick={onLockNow} className="vault-btn-navy w-full py-2 text-xs">
              <Lock className="h-3.5 w-3.5" /> Lock Vault Now
            </button>
          </div>
        </div>

        {/* Scalable Storage Capacity & Breakdown */}
        <div className="vault-card space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <HardDrive className="h-4 w-4 text-sky-600" /> Storage Capacity & Monitoring
          </div>
          <div>
            <div className="flex justify-between text-xs font-medium">
              <span>{formatBytes(effectiveUsed)} used</span>
              <span className="text-slate-500">
                {formatBytes(availableBytes)} free of {formatBytes(effectiveQuota)} ({quotaPct}%)
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
              <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${quotaPct}%` }} />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Vault DB records: <strong>{formatBytes(vaultDbBytes)}</strong> / {formatBytes(FIRESTORE_FREE_TIER_BYTES)} free tier capacity. Actual cloud capacity depends on your linked storage provider and plan.
            </p>
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <label className="vault-label">Display Storage Budget</label>
              <select
                value={settings.storageQuotaBytes}
                onChange={(e) => onUpdateSettings({ storageQuotaBytes: Number(e.target.value) })}
                className="vault-input py-2 text-xs"
              >
                {STORAGE_QUOTA_PRESETS.map((p) => (
                  <option key={p.bytes} value={p.bytes}>{p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="vault-label">Default Upload Storage</label>
              <select
                value={settings.preferredStorageProvider || 'firestore'}
                onChange={(e) => onUpdateSettings({ preferredStorageProvider: e.target.value as StorageProvider })}
                className="vault-input py-2 text-xs"
              >
                <option value="firestore">Private Vault Storage (≤ 25 MB/file)</option>
                <option value="gdrive">Google Drive Cloud (≤ 100 GB/file · uses your Drive plan)</option>
              </select>
            </div>
          </div>

          {deptBreakdown.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              {deptBreakdown.map(([dept, bytes]) => (
                <div key={dept} className="flex items-center justify-between">
                  <span className="capitalize text-slate-600 dark:text-slate-300">{dept}</span>
                  <span className="font-mono font-medium">{formatBytes(bytes)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Google Drive Cloud Storage Connection */}
      <div className="vault-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <Cloud className="h-4 w-4 text-sky-600" /> Google Drive Cloud Storage (Least Privilege)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Stores large PDFs, photos, scans, and videos inside a dedicated <strong>LifeVault Documents</strong> folder in your own Google Drive. Requests only per-file app access (never accesses your emails or unrelated Drive files).
            </p>
          </div>
          {driveConnected && (
            <span className="vault-badge bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Connected
            </span>
          )}
        </div>

        {driveConfigured ? (
          <div className="flex flex-wrap items-center gap-3">
            {driveConnected ? (
              <>
                {driveQuota && (
                  <div className="rounded-xl bg-sky-50 px-3.5 py-2 text-xs text-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
                    Drive Space: <strong>{formatBytes(driveQuota.usedBytes)}</strong> used · <strong>{formatBytes(driveQuota.remainingBytes)}</strong> remaining of {formatBytes(driveQuota.limitBytes)}
                  </div>
                )}
                <button type="button" onClick={onDisconnectDrive} className="vault-btn-secondary py-2 text-xs text-rose-600">
                  Disconnect Google Drive
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busyDrive}
                onClick={handleDriveClick}
                className="gsi-material-button inline-flex items-center gap-3 rounded-md border border-neutral-600 bg-neutral-900 px-4 py-2.5 text-xs font-medium text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-60"
              >
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="h-4 w-4 shrink-0" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{busyDrive ? 'Connecting...' : 'Connect Google Drive Storage'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-navy-900/50 dark:text-slate-300">
            <p className="font-semibold text-navy-900 dark:text-white">Setup needed for Google Drive resumable storage (10 GB – 5 TB / 5,000 GB):</p>
            <p className="mt-1">
              Add your Google OAuth 2.0 Web Client ID as <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px] dark:bg-navy-800">VITE_GOOGLE_CLIENT_ID</code> when building the app to upload files up to 100 GB each directly into your Google account&apos;s Drive storage quota. Until then, Private Vault Storage handles uploads up to 25 MB per file cleanly.
            </p>
          </div>
        )}
      </div>

      {/* Backup & Data Portability */}
      <div className="vault-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <ArchiveRestore className="h-4 w-4 text-teal-600" /> Backup & Data Export
            </h2>
            <p className="text-xs text-slate-500">
              Export your complete vault archive as a ZIP anytime, or restore notes and reminders from a JSON backup.
            </p>
          </div>
          {exportStatus && <span className="vault-badge bg-teal-50 text-teal-700">{exportStatus}</span>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button onClick={() => handleExport(true, 'full_vault', activeDocs)} className="vault-btn-primary py-2.5 text-xs">
            <Download className="h-4 w-4" /> Full Vault ZIP ({activeDocs.length})
          </button>
          <button onClick={() => handleExport(false, 'metadata_only', activeDocs)} className="vault-btn-secondary py-2.5 text-xs">
            <Download className="h-4 w-4" /> Export Metadata JSON
          </button>
          <label className="vault-btn-secondary cursor-pointer py-2.5 text-xs">
            <Upload className="h-4 w-4" /> Restore Metadata JSON
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const text = await f.text();
                await onRestoreBackupJson(text);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <span className="font-semibold text-slate-500">Filtered Export:</span>
          <select value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-900">
            <option value="all">All sections</option>
            <option value="education">My Education</option>
            <option value="identity">Identity & Personal</option>
            <option value="medical">Medical Records</option>
            <option value="finance">Financial & Banking</option>
            <option value="travel">Travel & Bookings</option>
            <option value="exams">Examination Centre</option>
            <option value="career">Professional & Career</option>
            <option value="photos">Photos & Media</option>
            <option value="handwritten">Handwritten Notes</option>
            <option value="property">Property & Legal</option>
            <option value="certificates">Important Certificates</option>
          </select>
          <select value={selectedMember} onChange={(e) => setSelectedMember(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-900">
            <option value="all">All family members</option>
            {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <button
            onClick={() => handleExport(true, `${selectedDept}_${selectedMember}`, filteredExportDocs)}
            disabled={filteredExportDocs.length === 0}
            className="vault-btn-navy px-3 py-1.5 text-xs"
          >
            Export Filtered ({filteredExportDocs.length})
          </button>
        </div>
      </div>

      {/* Capabilities / Integrations status */}
      <div className="vault-card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
          <Cpu className="h-4 w-4 text-teal-600" /> Smart Tools Status
        </h2>
        <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900/60">
            <p className="flex items-center gap-1.5 font-semibold"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Built-in Text Recognition</p>
            <p className="mt-0.5 text-slate-500">Extracts text from scans in English, Hindi, Kannada, Tamil & Telugu.</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900/60">
            <p className="flex items-center gap-1.5 font-semibold"><Sparkles className="h-3.5 w-3.5 text-teal-600" /> Auto-Categorization</p>
            <p className="mt-0.5 text-slate-500">
              {capabilities?.geminiConfigured
                ? 'Live AI document classification active.'
                : 'Smart offline classifier active for Indian IDs, marks cards, tickets & reports.'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900/60">
            <p className="flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> Private Access Control</p>
            <p className="mt-0.5 text-slate-500">Strict per-user ownership with verified email sharing & instant revocation.</p>
          </div>
        </div>
      </div>

      {/* Activity Logs */}
      <div className="vault-card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
          <Activity className="h-4 w-4 text-teal-600" /> Security & Audit Logs
        </h2>
        {activityLogs.length === 0 ? (
          <p className="text-xs text-slate-400">No activity recorded yet.</p>
        ) : (
          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
            {activityLogs.slice(0, 50).map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium text-navy-900 dark:text-slate-100">
                    <span className="font-semibold text-teal-700 dark:text-teal-400">{log.action}</span> — {log.targetTitle}
                  </p>
                  {log.details && <p className="text-[11px] text-slate-500">{log.details}</p>}
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
