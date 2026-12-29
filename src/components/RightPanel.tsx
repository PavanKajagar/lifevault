import React from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpenCheck,
  Calendar,
  HardDrive,
  HeartPulse,
  Plane,
  Plus,
} from 'lucide-react';
import type { DocumentRecord, ExamRecord, NavSection, Reminder, TravelBooking } from '../types';
import { daysUntil, formatBytes, formatDate } from '../utils/fileStorage';

interface Props {
  documents: DocumentRecord[];
  reminders: Reminder[];
  travelBookings: TravelBooking[];
  examRecords: ExamRecord[];
  usedBytes: number;
  quotaBytes: number;
  storageLabel: string;
  onNavigate: (s: NavSection) => void;
  onOpenReminderModal: () => void;
  onOpenDoc: (d: DocumentRecord) => void;
}

export const RightPanel: React.FC<Props> = ({
  documents,
  reminders,
  travelBookings,
  examRecords,
  usedBytes,
  quotaBytes,
  storageLabel,
  onNavigate,
  onOpenReminderModal,
  onOpenDoc,
}) => {
  const pct = Math.min(100, quotaBytes > 0 ? Math.round((usedBytes / quotaBytes) * 100) : 0);

  const expiringDocs = documents
    .filter((d) => !d.isTrashed && d.expiryDate)
    .map((d) => ({ doc: d, days: daysUntil(d.expiryDate) }))
    .filter((x) => x.days !== null && x.days <= 90)
    .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
    .slice(0, 4);

  const upcomingReminders = reminders
    .filter((r) => r.status === 'upcoming')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);

  const upcomingTrips = travelBookings
    .filter((t) => {
      if (t.status === 'cancelled' || t.status === 'refunded') return false;
      const d = daysUntil(t.departureDate);
      return d !== null && d >= 0;
    })
    .sort((a, b) => a.departureDate.localeCompare(b.departureDate))
    .slice(0, 2);

  const upcomingExams = examRecords
    .filter((e) => e.status === 'upcoming')
    .sort((a, b) => (a.examDate || '9999').localeCompare(b.examDate || '9999'))
    .slice(0, 2);

  const medicalFollowUps = documents
    .filter((d) => !d.isTrashed && d.department === 'medical' && d.followUpDate)
    .filter((d) => {
      const days = daysUntil(d.followUpDate);
      return days !== null && days >= -7 && days <= 90;
    })
    .slice(0, 2);

  return (
    <aside className="hidden w-80 shrink-0 flex-col gap-4 border-l border-slate-200/80 bg-white/60 p-4 backdrop-blur-sm dark:border-slate-800/80 dark:bg-navy-900/50 xl:flex">
      {/* Storage */}
      <button onClick={() => onNavigate('settings')} className="vault-card-interactive p-4 text-left">
        <div className="mb-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <HardDrive className="h-3.5 w-3.5 text-teal-600" /> Vault Storage
          </span>
          <span className="font-mono text-xs font-medium text-teal-700 dark:text-teal-400">{pct}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
          <div className="h-full rounded-full bg-teal-600 transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>{formatBytes(usedBytes)} used</span>
          <span>{formatBytes(Math.max(0, quotaBytes - usedBytes))} free</span>
        </div>
        <p className="mt-1.5 text-[11px] font-medium text-teal-700 dark:text-teal-400">{storageLabel}</p>
      </button>

      {/* Expiring Alerts */}
      <div className="vault-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> Expiring Soon
          </h3>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            {expiringDocs.length}
          </span>
        </div>
        {expiringDocs.length === 0 ? (
          <p className="text-xs text-slate-400">No documents expiring in the next 90 days.</p>
        ) : (
          <div className="space-y-2">
            {expiringDocs.map(({ doc, days }) => (
              <button
                key={doc.id}
                onClick={() => onOpenDoc(doc)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-left transition hover:border-amber-300 dark:border-slate-800 dark:bg-navy-900/70"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-navy-900 dark:text-slate-100">{doc.title}</p>
                  <p className="text-[11px] text-slate-500">{formatDate(doc.expiryDate)}</p>
                </div>
                <span className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  (days ?? 0) <= 0
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                }`}>
                  {(days ?? 0) < 0 ? 'Expired' : days === 0 ? 'Today' : `${days}d`}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Reminders */}
      <div className="vault-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Bell className="h-3.5 w-3.5 text-teal-600" /> Reminders
          </h3>
          <button
            onClick={onOpenReminderModal}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-900/30"
          >
            <Plus className="h-3 w-3" /> Add
          </button>
        </div>
        {upcomingReminders.length === 0 ? (
          <p className="text-xs text-slate-400">No upcoming reminders scheduled.</p>
        ) : (
          <div className="space-y-2">
            {upcomingReminders.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-navy-900/70">
                <p className="truncate text-xs font-semibold text-navy-900 dark:text-slate-100">{r.title}</p>
                <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{formatDate(r.dueDate)}</span>
                  <span className="capitalize text-teal-600 dark:text-teal-400">{r.type}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        <button onClick={() => onNavigate('reminders')} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700">
          <Calendar className="h-3.5 w-3.5" /> Open Calendar
        </button>
      </div>

      {/* Quick Schedule: Travel, Exams, Medical */}
      {(upcomingTrips.length > 0 || upcomingExams.length > 0 || medicalFollowUps.length > 0) && (
        <div className="vault-card p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Upcoming Schedule
          </h3>
          <div className="space-y-2">
            {upcomingTrips.map((t) => (
              <button key={t.id} onClick={() => onNavigate('travel')} className="flex w-full items-start gap-2.5 rounded-xl bg-cyan-50/70 p-2.5 text-left dark:bg-cyan-900/20">
                <Plane className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-700 dark:text-cyan-400" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-navy-900 dark:text-slate-100">{t.title}</p>
                  <p className="text-[11px] text-slate-500">{formatDate(t.departureDate)} {t.origin && t.destination ? `· ${t.origin} → ${t.destination}` : ''}</p>
                </div>
              </button>
            ))}
            {upcomingExams.map((e) => (
              <button key={e.id} onClick={() => onNavigate('exams')} className="flex w-full items-start gap-2.5 rounded-xl bg-indigo-50/70 p-2.5 text-left dark:bg-indigo-900/20">
                <BookOpenCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-700 dark:text-indigo-400" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-navy-900 dark:text-slate-100">{e.title}</p>
                  <p className="text-[11px] text-slate-500">{e.examDate ? formatDate(e.examDate) : 'Date pending'}</p>
                </div>
              </button>
            ))}
            {medicalFollowUps.map((d) => (
              <button key={d.id} onClick={() => onOpenDoc(d)} className="flex w-full items-start gap-2.5 rounded-xl bg-rose-50/70 p-2.5 text-left dark:bg-rose-900/20">
                <HeartPulse className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-700 dark:text-rose-400" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-navy-900 dark:text-slate-100">{d.title}</p>
                  <p className="text-[11px] text-slate-500">Follow-up: {formatDate(d.followUpDate)}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
