import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArchiveRestore,
  CheckCircle2,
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
  TravelBooking,
  UserSettings,
} from '../types';
import { exportVaultAsZip, formatBytes } from '../utils/fileStorage';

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

  const deptBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    documents.filter((d) => !d.isTrashed).forEach((d) => {
      map.set(d.department, (map.get(d.department) || 0) + (d.sizeBytes || 0) + (d.backSizeBytes || 0));
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [documents]);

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
      onToast(`Export error: ${err instanceof Error ? err.message : 'failed'}`);
    } finally {
      setExportStatus('');
    }
  };

  const activeDocs = documents.filter((d) => !d.isTrashed);
  const filteredExportDocs = activeDocs.filter((d) => {
    if (selectedDept !== 'all' && d.department !== selectedDept) return false;
    if (selectedMember !== 'all' && d.familyMemberId !== selectedMember) return false;
    return true;
  });

  const quotaPct = Math.min(100, settings.storageQuotaBytes > 0 ? Math.round((usedBytes / settings.storageQuotaBytes) * 100) : 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">Settings & Security</h1>
        <p className="text-sm text-slate-500">Manage authentication, inactivity lock, backups, storage, and security activity logs.</p>
      </div>

      {/* Account & Security */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="vault-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-teal-600" /> Account & Session Security
          </div>
          {user ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-navy-900/60">
              <div className="flex items-center gap-3 min-w-0">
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
              <button onClick={onSignOut} className="vault-btn-secondary py-1.5 px-3 text-xs text-rose-600">
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
              <span className="text-xs text-slate-500">Sign in to sync and secure your personal vault.</span>
              <button onClick={onSignIn} className="vault-btn-primary py-1.5 text-xs">Sign in with Google</button>
            </div>
          )}

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-navy-900 dark:text-slate-100">Automatic Inactivity Lock</p>
                <p className="text-slate-500">Blurs and locks your vault after inactivity.</p>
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
                <p className="text-slate-500">Re-masks Aadhaar/PAN/Passport numbers automatically.</p>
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

        {/* Storage Breakdown */}
        <div className="vault-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <HardDrive className="h-4 w-4 text-sky-600" /> Storage Usage Breakdown
          </div>
          <div>
            <div className="flex justify-between text-xs font-medium">
              <span>{formatBytes(usedBytes)} used</span>
              <span className="text-slate-500">{formatBytes(settings.storageQuotaBytes)} quota ({quotaPct}%)</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
              <div className="h-full rounded-full bg-teal-600" style={{ width: `${quotaPct}%` }} />
            </div>
          </div>
          {deptBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400">No files stored yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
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

      {/* Backup & Data Portability */}
      <div className="vault-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <ArchiveRestore className="h-4 w-4 text-teal-600" /> Backup & Data Portability
            </h2>
            <p className="text-xs text-slate-500">
              Manual export is active. Scheduled automated cloud backup is <strong>not configured</strong> in this environment.
            </p>
          </div>
          {exportStatus && <span className="vault-badge bg-teal-50 text-teal-700">{exportStatus}</span>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
            <option value="all">All departments</option>
            <option value="education">Education</option>
            <option value="identity">Identity</option>
            <option value="medical">Medical</option>
            <option value="travel">Travel</option>
            <option value="exams">Exams</option>
            <option value="finance">Finance</option>
            <option value="career">Career</option>
            <option value="property">Property & Vehicles</option>
            <option value="photos">Photos</option>
            <option value="notes">Personal</option>
          </select>
          <select value={selectedMember} onChange={(e) => setSelectedMember(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-900">
            <option value="all">All family members</option>
            {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <button
            onClick={() => handleExport(true, `${selectedDept}_${selectedMember}`, filteredExportDocs)}
            disabled={filteredExportDocs.length === 0}
            className="vault-btn-navy py-1.5 px-3 text-xs"
          >
            Export Filtered ({filteredExportDocs.length})
          </button>
        </div>
      </div>

      {/* Capabilities / Integrations status */}
      <div className="vault-card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
          <Cpu className="h-4 w-4 text-teal-600" /> Smart Feature Status
        </h2>
        <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900/60">
            <p className="flex items-center gap-1.5 font-semibold"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Built-in OCR Engine</p>
            <p className="mt-0.5 text-slate-500">Client-side recognition (English, Hindi, Kannada, Tamil, Telugu).</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900/60">
            <p className="flex items-center gap-1.5 font-semibold"><Sparkles className="h-3.5 w-3.5 text-teal-600" /> Document Classifier</p>
            <p className="mt-0.5 text-slate-500">
              {capabilities?.geminiConfigured
                ? 'Live AI classification enabled.'
                : 'Smart Local Classifier active. Set GEMINI_API_KEY on server for Gemini AI.'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-900/60">
            <p className="flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-3.5 w-3.5 text-amber-500" /> Live PNR / Email Push</p>
            <p className="mt-0.5 text-slate-500">Not configured. Travel records and reminders work manually & in-app.</p>
          </div>
        </div>
      </div>

      {/* Activity Logs */}
      <div className="vault-card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
          <Activity className="h-4 w-4 text-teal-600" /> Security & Activity Logs
        </h2>
        {activityLogs.length === 0 ? (
          <p className="text-xs text-slate-400">No activity recorded yet.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs dark:divide-slate-800">
            {activityLogs.slice(0, 40).map((log) => (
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
