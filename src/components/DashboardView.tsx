import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Clock,
  Eye,
  FileText,
  HardDrive,
  HeartPulse,
  Plane,
  BookOpenCheck,
  ShieldCheck,
  Star,
  UploadCloud,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { APP_NAME, APP_TAGLINE, DASHBOARD_QUICK_CARDS } from '../constants';
import type {
  DocumentRecord,
  ExamRecord,
  FamilyMember,
  NavSection,
  Reminder,
  TravelBooking,
} from '../types';
import { daysUntil, formatBytes, formatDate } from '../utils/fileStorage';
import { NavIcon } from './Logo';

interface Props {
  user: User | null;
  documents: DocumentRecord[];
  familyMembers: FamilyMember[];
  reminders: Reminder[];
  travelBookings: TravelBooking[];
  examRecords: ExamRecord[];
  usedBytes: number;
  quotaBytes: number;
  storageLabel: string;
  onNavigate: (s: NavSection) => void;
  onOpenUpload: (dept?: string) => void;
  onOpenDoc: (d: DocumentRecord) => void;
  onSignIn: () => void;
}

export const DashboardView: React.FC<Props> = ({
  user,
  documents,
  familyMembers,
  reminders,
  travelBookings,
  examRecords,
  usedBytes,
  quotaBytes,
  storageLabel,
  onNavigate,
  onOpenUpload,
  onOpenDoc,
  onSignIn,
}) => {
  const activeDocs = documents.filter((d) => !d.isTrashed && !d.isArchived);
  const recentUploaded = [...activeDocs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const recentViewed = [...activeDocs]
    .filter((d) => d.lastAccessedAt)
    .sort((a, b) => (b.lastAccessedAt || '').localeCompare(a.lastAccessedAt || ''))
    .slice(0, 5);
  const favourites = activeDocs.filter((d) => d.isFavourite).slice(0, 5);
  const expiring = activeDocs
    .filter((d) => {
      const days = daysUntil(d.expiryDate);
      return days !== null && days <= 90;
    })
    .sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''))
    .slice(0, 5);
  const upcomingExams = examRecords
    .filter((e) => e.status === 'upcoming')
    .sort((a, b) => (a.examDate || '9999').localeCompare(b.examDate || '9999'))
    .slice(0, 3);
  const upcomingTrips = travelBookings
    .filter((t) => {
      if (t.status === 'cancelled' || t.status === 'refunded') return false;
      const days = daysUntil(t.departureDate);
      return days !== null && days >= 0;
    })
    .sort((a, b) => a.departureDate.localeCompare(b.departureDate))
    .slice(0, 3);
  const medicalReminders = activeDocs
    .filter((d) => d.department === 'medical' && d.followUpDate)
    .slice(0, 3);
  const openRemindersCount = reminders.filter((r) => r.status === 'upcoming').length;
  const availableBytes = Math.max(0, quotaBytes - usedBytes);
  const pct = Math.min(100, quotaBytes > 0 ? Math.round((usedBytes / quotaBytes) * 100) : 0);

  const countFor = (dept?: string) => {
    if (!dept) return activeDocs.length;
    if (dept === 'family') return familyMembers.length;
    return activeDocs.filter((d) => d.department === dept).length;
  };

  const firstName = user?.displayName?.split(' ')[0] || 'there';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 via-navy-850 to-navy-800 p-6 text-white shadow-vault-lg sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-teal-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {user?.photoURL ? (
              <img src={user.photoURL} alt={user.displayName || 'Profile'} className="h-14 w-14 rounded-2xl border-2 border-teal-400/50 object-cover shadow-md" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500/20 text-teal-300 ring-1 ring-teal-400/30">
                <ShieldCheck className="h-7 w-7" />
              </div>
            )}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-teal-300">{APP_NAME}</p>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight sm:text-2xl">
                {user ? `Welcome back, ${firstName}` : 'Your Personal & Family Digital Vault'}
              </h1>
              <p className="mt-1 text-sm text-slate-300">{APP_TAGLINE}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {!user && (
              <button onClick={onSignIn} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 shadow-sm transition hover:bg-slate-100">
                Sign in with Google
              </button>
            )}
            <button onClick={() => onOpenUpload()} className="vault-btn-primary">
              <UploadCloud className="h-4 w-4" /> Quick Upload
            </button>
          </div>
        </div>
      </section>

      {/* KPI Summary Row */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="vault-card p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wide">Total Documents</span>
            <FileText className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-navy-900 dark:text-white">{activeDocs.length}</p>
          <p className="mt-0.5 text-xs text-slate-500">{favourites.length} favourited</p>
        </div>

        <div className="vault-card p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wide">Storage Used</span>
            <HardDrive className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-navy-900 dark:text-white">{formatBytes(usedBytes)}</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
            <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-slate-500">{pct}% of {formatBytes(quotaBytes)}</p>
        </div>

        <button onClick={() => onNavigate('settings')} className="vault-card-interactive p-4 text-left">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wide">Available Storage</span>
            <HardDrive className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-navy-900 dark:text-white">{formatBytes(availableBytes)}</p>
          <p className="mt-0.5 truncate text-xs text-teal-700 dark:text-teal-400">{storageLabel}</p>
        </button>

        <button onClick={() => onNavigate('reminders')} className="vault-card-interactive p-4 text-left">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wide">Reminders & Expiries</span>
            <Bell className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-navy-900 dark:text-white">{openRemindersCount + expiring.length}</p>
          <p className="mt-0.5 text-xs text-slate-500">{expiring.length} expiring within 90d</p>
        </button>
      </section>

      {/* Quick-Access Department Cards */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Your Vault Sections
          </h2>
          <button onClick={() => onNavigate('documents')} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">
            Other documents <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {DASHBOARD_QUICK_CARDS.map((card) => {
            const count = countFor(card.filterDepartment);
            return (
              <button
                key={card.label}
                onClick={() => onNavigate(card.id)}
                className="vault-card-interactive flex flex-col items-start p-4 text-left"
              >
                <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}>
                  <NavIcon name={card.icon} className="h-5 w-5" />
                </div>
                <p className="text-sm font-bold text-navy-900 dark:text-white">{card.label}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{card.subtitle}</p>
                <span className="mt-2.5 text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                  {count} {card.filterDepartment === 'family' ? (count === 1 ? 'profile' : 'profiles') : count === 1 ? 'record' : 'records'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Uploads, Recently Viewed, and Favourites */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="vault-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <Clock className="h-4 w-4 text-teal-600" /> Recently Uploaded
            </h3>
            <button onClick={() => onOpenUpload()} className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">+ Upload</button>
          </div>
          {recentUploaded.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center dark:border-slate-700">
              <p className="text-xs text-slate-500">No documents uploaded yet.</p>
              <button onClick={() => onOpenUpload()} className="mt-3 vault-btn-primary py-1.5 text-xs">Upload Document</button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentUploaded.map((d) => (
                <button key={d.id} onClick={() => onOpenDoc(d)} className="flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-left transition hover:bg-slate-50/80 dark:hover:bg-navy-800/50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900 dark:text-slate-100">{d.title}</p>
                    <p className="truncate text-xs capitalize text-slate-500">{d.department} · {d.category}</p>
                  </div>
                  <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-400">{formatBytes(d.sizeBytes)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="vault-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <Eye className="h-4 w-4 text-sky-600" /> Recently Viewed
            </h3>
          </div>
          {recentViewed.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center dark:border-slate-700">
              <p className="text-xs text-slate-500">Open any document to see it appear here for quick access.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentViewed.map((d) => (
                <button key={d.id} onClick={() => onOpenDoc(d)} className="flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-left transition hover:bg-slate-50/80 dark:hover:bg-navy-800/50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900 dark:text-slate-100">{d.title}</p>
                    <p className="truncate text-xs text-slate-500">Viewed {formatDate(d.lastAccessedAt)}</p>
                  </div>
                  <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-400">{formatBytes(d.sizeBytes)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="vault-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
              <Star className="h-4 w-4 text-amber-500" /> Favourite Documents
            </h3>
            <button onClick={() => onNavigate('favourites')} className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">View all</button>
          </div>
          {favourites.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center dark:border-slate-700">
              <p className="text-xs text-slate-500">Star important IDs, marks cards, or tickets to pin them here.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {favourites.map((d) => (
                <button key={d.id} onClick={() => onOpenDoc(d)} className="flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-left transition hover:bg-slate-50/80 dark:hover:bg-navy-800/50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900 dark:text-slate-100">{d.title}</p>
                    <p className="truncate text-xs text-slate-500">{formatDate(d.documentDate || d.createdAt)}</p>
                  </div>
                  <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Upcoming Cards Row */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="vault-card p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <BookOpenCheck className="h-4 w-4 text-indigo-600" /> Upcoming Exams
            </h3>
            <button onClick={() => onNavigate('exams')} className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400">Manage</button>
          </div>
          {upcomingExams.length === 0 ? (
            <p className="text-xs text-slate-400">No upcoming examinations recorded.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {upcomingExams.map((e) => (
                <li key={e.id} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-navy-900/60">
                  <p className="font-semibold text-navy-900 dark:text-white">{e.title}</p>
                  <p className="text-slate-500">{e.examDate ? formatDate(e.examDate) : 'Date TBD'}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="vault-card p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Plane className="h-4 w-4 text-cyan-600" /> Upcoming Travel
            </h3>
            <button onClick={() => onNavigate('travel')} className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400">Manage</button>
          </div>
          {upcomingTrips.length === 0 ? (
            <p className="text-xs text-slate-400">No upcoming journeys recorded.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {upcomingTrips.map((t) => (
                <li key={t.id} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-navy-900/60">
                  <p className="font-semibold text-navy-900 dark:text-white">{t.title}</p>
                  <p className="text-slate-500">{formatDate(t.departureDate)} · {t.mode.toUpperCase()}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="vault-card p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <HeartPulse className="h-4 w-4 text-rose-600" /> Medical Follow-ups
            </h3>
            <button onClick={() => onNavigate('medical')} className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400">Manage</button>
          </div>
          {medicalReminders.length === 0 ? (
            <p className="text-xs text-slate-400">No follow-up dates recorded.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {medicalReminders.map((m) => (
                <li key={m.id} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-navy-900/60">
                  <p className="font-semibold text-navy-900 dark:text-white">{m.title}</p>
                  <p className="text-slate-500">Follow-up: {formatDate(m.followUpDate)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Family Overview */}
      <section className="vault-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900 dark:text-white">
            <Users className="h-4 w-4 text-teal-600" /> Family Document Overview
          </h3>
          <button onClick={() => onNavigate('family')} className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">
            Manage Family
          </button>
        </div>
        {familyMembers.length === 0 ? (
          <p className="text-xs text-slate-500">No family profiles added yet. Add separate private vaults for Myself, Father, Mother, and other family members.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {familyMembers.map((m) => {
              const count = activeDocs.filter((d) => d.familyMemberId === m.id).length;
              return (
                <button key={m.id} onClick={() => onNavigate('family')} className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-left transition hover:border-teal-400 dark:border-slate-700 dark:bg-navy-900/50">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-teal-300">
                    {m.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.relation} · {count} docs</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {expiring.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-800/60 dark:bg-amber-950/25">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" /> Document Expiry Reminders
          </div>
          <div className="flex flex-wrap gap-2">
            {expiring.map((d) => (
              <button key={d.id} onClick={() => onOpenDoc(d)} className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-navy-900 shadow-sm hover:bg-amber-100 dark:bg-navy-850 dark:text-white">
                {d.title} · {formatDate(d.expiryDate)}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
