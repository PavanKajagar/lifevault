import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpenCheck,
  Briefcase,
  Bus,
  Calendar,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FolderPlus,
  GraduationCap,
  HeartPulse,
  Home,
  Image as ImageIcon,
  Landmark,
  MapPin,
  PenTool,
  Pin,
  Plane,
  Plus,
  ShieldAlert,
  ShieldCheck,
  StickyNote,
  Train,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';
import {
  CAREER_CATEGORIES,
  CERTIFICATES_CATEGORIES,
  EDUCATION_TREE,
  EXAM_DOC_TYPES,
  FAMILY_PROFILE_FOLDERS,
  FINANCE_CATEGORIES,
  HANDWRITTEN_CATEGORIES,
  IDENTITY_CATEGORIES,
  MEDICAL_CATEGORIES,
  PERSONAL_CATEGORIES,
  PHOTOS_CATEGORIES,
  PROPERTY_CATEGORIES,
  TRAVEL_MODES,
  VEHICLE_CATEGORIES,
} from '../constants';
import type {
  DocumentRecord,
  ExamRecord,
  FamilyMember,
  Folder,
  PersonalNote,
  Reminder,
  TravelBooking,
} from '../types';
import { daysUntil, formatDate } from '../utils/fileStorage';
import { DocumentList } from './DocumentList';

interface CommonDocHandlers {
  documents: DocumentRecord[];
  familyMembers: FamilyMember[];
  folders: Folder[];
  onOpenDoc: (d: DocumentRecord) => void;
  onOpenUpload: (dept?: string, cat?: string, memberId?: string) => void;
  onToggleFavourite: (d: DocumentRecord) => void;
  onArchive: (d: DocumentRecord) => void;
  onRestore: (d: DocumentRecord) => void;
  onDeleteDoc: (d: DocumentRecord, permanent: boolean) => void;
  onBulkExport: (docs: DocumentRecord[]) => void;
  onNewFolder: (dept: string, isCustomCat?: boolean) => void;
}

const SectionHeader: React.FC<{
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ title, subtitle, icon, actions }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-center gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-teal-400 shadow-sm dark:bg-teal-900/40 dark:text-teal-300">
        {icon}
      </div>
      <div>
        <h1 className="text-xl font-bold text-navy-900 dark:text-white sm:text-2xl">{title}</h1>
        <p className="text-xs text-slate-500 sm:text-sm">{subtitle}</p>
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const EducationView: React.FC<CommonDocHandlers> = (p) => {
  const [selectedStage, setSelectedStage] = useState<string>('All');
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const eduDocs = p.documents.filter((d) => !d.isTrashed && !d.isArchived && d.department === 'education');
  const customCats = p.folders.filter((f) => f.department === 'education' && f.isCustomCategory);
  const stages = ['All', ...Object.keys(EDUCATION_TREE), ...customCats.map((c) => c.name)];
  const years = ['All', ...Array.from(new Set(eduDocs.map((d) => d.academicYear || (d.documentDate || '').slice(0, 4)).filter(Boolean))).sort().reverse()];

  const shown = eduDocs.filter((d) => {
    if (selectedStage !== 'All' && d.category !== selectedStage) return false;
    const yr = d.academicYear || (d.documentDate || '').slice(0, 4);
    if (selectedYear !== 'All' && yr !== selectedYear) return false;
    return true;
  });

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Education Vault"
        subtitle="10th / SSLC, PUC, UG, PG, competitive exams, and unlimited custom academic categories."
        icon={<GraduationCap className="h-5 w-5" />}
        actions={
          <>
            <button onClick={() => p.onNewFolder('education', true)} className="vault-btn-secondary py-2 text-xs"><FolderPlus className="h-4 w-4" /> Custom Category</button>
            <button onClick={() => p.onOpenUpload('education', selectedStage === 'All' ? undefined : selectedStage)} className="vault-btn-primary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload Record</button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {stages.map((st) => (
          <button
            key={st}
            onClick={() => setSelectedStage(st)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedStage === st ? 'bg-navy-900 text-white dark:bg-teal-600' : 'bg-white text-slate-600 border border-slate-200 hover:border-teal-400 dark:bg-navy-850 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            {st}
          </button>
        ))}
        {years.length > 1 && (
          <select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="ml-auto rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-850">
            {years.map((y) => <option key={y} value={y}>{y === 'All' ? 'All Years' : y}</option>)}
          </select>
        )}
      </div>

      {selectedStage !== 'All' && EDUCATION_TREE[selectedStage] && (
        <div className="vault-card p-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Recommended Documents — {selectedStage}</p>
          <div className="flex flex-wrap gap-1.5">
            {EDUCATION_TREE[selectedStage].map((sub) => (
              <button key={sub} onClick={() => p.onOpenUpload('education', selectedStage)} className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs text-slate-600 hover:bg-teal-50 hover:text-teal-700 dark:bg-navy-900 dark:text-slate-300">
                + {sub}
              </button>
            ))}
          </div>
        </div>
      )}

      <DocumentList
        documents={shown}
        familyMembers={p.familyMembers}
        emptyTitle="No education records yet"
        emptySubtitle="Upload your 10th marks card, PUC certificate, degree certificates, semester sheets, or online courses."
        onOpenDoc={p.onOpenDoc}
        onUploadClick={() => p.onOpenUpload('education')}
        onToggleFavourite={p.onToggleFavourite}
        onArchive={p.onArchive}
        onDelete={p.onDeleteDoc}
        onBulkExport={p.onBulkExport}
      />
    </div>
  );
};

export const IdentityView: React.FC<CommonDocHandlers> = (p) => {
  const [cat, setCat] = useState('All');
  const docs = p.documents.filter((d) => !d.isTrashed && !d.isArchived && d.department === 'identity');
  const shown = cat === 'All' ? docs : docs.filter((d) => d.category === cat);
  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Identity & Government IDs"
        subtitle="Masked sensitive numbers by default · Front & back scans · Renewal alerts."
        icon={<ShieldCheck className="h-5 w-5" />}
        actions={<button onClick={() => p.onOpenUpload('identity', cat === 'All' ? 'Aadhaar Card' : cat)} className="vault-btn-primary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload ID</button>}
      />
      <div className="flex items-start gap-2.5 rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs text-teal-900 dark:border-teal-900/60 dark:bg-teal-950/30 dark:text-teal-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Sensitive ID numbers are masked in previews and require explicit confirmation before unmasking. Auto-re-mask is active.</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['All', ...IDENTITY_CATEGORIES].map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${cat === c ? 'bg-navy-900 text-white dark:bg-teal-600' : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-navy-850 dark:text-slate-300'}`}>
            {c}
          </button>
        ))}
      </div>
      <DocumentList
        documents={shown}
        familyMembers={p.familyMembers}
        emptyTitle="Identity locker is empty"
        emptySubtitle="Securely store Aadhaar, PAN, Voter ID, Driving Licence, Passport, Birth Certificate, and signatures."
        onOpenDoc={p.onOpenDoc}
        onUploadClick={() => p.onOpenUpload('identity')}
        onToggleFavourite={p.onToggleFavourite}
        onArchive={p.onArchive}
        onDelete={p.onDeleteDoc}
        onBulkExport={p.onBulkExport}
      />
    </div>
  );
};

export const MedicalView: React.FC<CommonDocHandlers> = (p) => {
  const [tab, setTab] = useState<'records' | 'timeline'>('records');
  const [cat, setCat] = useState('All');
  const [memberId, setMemberId] = useState('all');
  const docs = p.documents.filter((d) => !d.isTrashed && !d.isArchived && d.department === 'medical');
  const shown = docs.filter((d) => {
    if (cat !== 'All' && d.category !== cat) return false;
    if (memberId !== 'all' && d.familyMemberId !== memberId) return false;
    return true;
  });
  const timeline = [...shown].sort((a, b) => (b.documentDate || b.createdAt).localeCompare(a.documentDate || a.createdAt));

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Medical & Health Records"
        subtitle="Personal and family health reports, prescriptions, vaccination cards & medical timeline."
        icon={<HeartPulse className="h-5 w-5" />}
        actions={<button onClick={() => p.onOpenUpload('medical')} className="vault-btn-primary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload Report</button>}
      />
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span><strong>Document Management Only:</strong> LifeVault does not diagnose medical conditions or recommend treatments. Always consult a qualified physician.</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setTab('records')} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === 'records' ? 'bg-navy-900 text-white dark:bg-teal-600' : 'vault-btn-secondary py-2'}`}>All Reports</button>
        <button onClick={() => setTab('timeline')} className={`rounded-xl px-4 py-2 text-xs font-semibold ${tab === 'timeline' ? 'bg-navy-900 text-white dark:bg-teal-600' : 'vault-btn-secondary py-2'}`}>Medical Timeline</button>
        <select value={memberId} onChange={(e) => setMemberId(e.target.value)} className="ml-auto rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-850">
          <option value="all">All Family Members</option>
          {p.familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-850">
          <option value="All">All Categories</option>
          {MEDICAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {tab === 'timeline' ? (
        timeline.length === 0 ? (
          <div className="vault-card p-8 text-center text-xs text-slate-400">No medical reports recorded for this filter.</div>
        ) : (
          <div className="relative ml-3 space-y-4 border-l-2 border-teal-500/40 pl-6">
            {timeline.map((d) => (
              <button key={d.id} onClick={() => p.onOpenDoc(d)} className="vault-card relative block w-full p-4 text-left hover:border-teal-400">
                <span className="absolute -left-[31px] top-5 h-3 w-3 rounded-full bg-teal-600 ring-4 ring-[#F6F8FB] dark:ring-navy-950" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-navy-900 dark:text-white">{d.title}</p>
                  <span className="font-mono text-xs text-teal-700 dark:text-teal-400">{formatDate(d.documentDate || d.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {d.category} {d.hospitalOrLab ? `· ${d.hospitalOrLab}` : ''} {d.doctorName ? `· Dr. ${d.doctorName}` : ''}
                </p>
                {d.followUpDate && <p className="mt-1.5 text-[11px] font-semibold text-rose-600">Follow-up: {formatDate(d.followUpDate)}</p>}
              </button>
            ))}
          </div>
        )
      ) : (
        <DocumentList
          documents={shown}
          familyMembers={p.familyMembers}
          emptyTitle="No medical records yet"
          emptySubtitle="Upload blood tests, scans, prescriptions, vaccination cards, and discharge summaries."
          onOpenDoc={p.onOpenDoc}
          onUploadClick={() => p.onOpenUpload('medical')}
          onToggleFavourite={p.onToggleFavourite}
          onArchive={p.onArchive}
          onDelete={p.onDeleteDoc}
          onBulkExport={p.onBulkExport}
        />
      )}
    </div>
  );
};

export const FamilyView: React.FC<
  CommonDocHandlers & {
    onAddMember: () => void;
    onEditMember: (m: FamilyMember) => void;
    onDeleteMember: (m: FamilyMember) => void;
  }
> = (p) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedMember = p.familyMembers.find((m) => m.id === selectedId) || null;
  const activeDocs = p.documents.filter((d) => !d.isTrashed && !d.isArchived);

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Family Management"
        subtitle="Independent profiles with 12 folders each and private / shared / restricted access controls."
        icon={<Users className="h-5 w-5" />}
        actions={<button onClick={p.onAddMember} className="vault-btn-primary py-2 text-xs"><Plus className="h-4 w-4" /> Add Family Member</button>}
      />

      {p.familyMembers.length === 0 ? (
        <div className="vault-card p-10 text-center">
          <Users className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-bold">No family profiles yet</p>
          <p className="mt-1 text-xs text-slate-500">Create separate vaults for Myself, Mother, Father, Brother, Sister, Spouse, Children, and more.</p>
          <button onClick={p.onAddMember} className="mt-4 vault-btn-primary py-2 text-xs"><Plus className="h-4 w-4" /> Add First Member</button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {p.familyMembers.map((m) => {
            const count = activeDocs.filter((d) => d.familyMemberId === m.id).length;
            const active = selectedId === m.id;
            return (
              <div key={m.id} className={`vault-card p-4 ${active ? 'border-teal-500 ring-2 ring-teal-500/20' : ''}`}>
                <div className="flex items-start justify-between">
                  <button onClick={() => setSelectedId(active ? null : m.id)} className="flex items-center gap-3 text-left">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-900 text-sm font-bold text-teal-300">
                      {m.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-navy-900 dark:text-white">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.relation} · {count} docs</p>
                    </div>
                  </button>
                  <div className="flex gap-1">
                    <button onClick={() => p.onEditMember(m)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-navy-800"><Edit3 className="h-3.5 w-3.5" /></button>
                    <button onClick={() => p.onDeleteMember(m)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="vault-badge bg-slate-100 capitalize text-slate-700 dark:bg-navy-800 dark:text-slate-300">{m.visibility}</span>
                  {m.bloodGroup && <span className="vault-badge bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">{m.bloodGroup}</span>}
                  {m.sharedWithEmails && m.sharedWithEmails.length > 0 && (
                    <span className="vault-badge bg-teal-50 text-teal-700">Shared: {m.sharedWithEmails.length}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedMember && (
        <div className="space-y-4">
          <div className="vault-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-navy-900 dark:text-white">{selectedMember.name} — 12 Vault Folders</h2>
              <button onClick={() => p.onOpenUpload('documents', undefined, selectedMember.id)} className="vault-btn-primary py-1.5 text-xs">
                <UploadCloud className="h-3.5 w-3.5" /> Upload for {selectedMember.name.split(' ')[0]}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {FAMILY_PROFILE_FOLDERS.map((f) => {
                const fc = activeDocs.filter((d) => d.familyMemberId === selectedMember.id && d.department === f.dept).length;
                return (
                  <button key={f.id} onClick={() => p.onOpenUpload(f.dept, undefined, selectedMember.id)} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-teal-400 dark:border-slate-700 dark:bg-navy-900/50">
                    <p className="text-xs font-semibold text-navy-900 dark:text-slate-100">{f.label}</p>
                    <p className="mt-0.5 text-[11px] text-teal-700 dark:text-teal-400">{fc} docs</p>
                  </button>
                );
              })}
            </div>
          </div>

          <DocumentList
            title={`${selectedMember.name}'s Documents`}
            documents={activeDocs.filter((d) => d.familyMemberId === selectedMember.id)}
            familyMembers={p.familyMembers}
            onOpenDoc={p.onOpenDoc}
            onUploadClick={() => p.onOpenUpload('documents', undefined, selectedMember.id)}
            onToggleFavourite={p.onToggleFavourite}
            onArchive={p.onArchive}
            onDelete={p.onDeleteDoc}
            onBulkExport={p.onBulkExport}
          />
        </div>
      )}
    </div>
  );
};

export const TravelView: React.FC<
  CommonDocHandlers & {
    bookings: TravelBooking[];
    onAddBooking: (mode: TravelBooking['mode']) => void;
    onEditBooking: (b: TravelBooking) => void;
    onDeleteBooking: (b: TravelBooking) => void;
  }
> = (p) => {
  const [mode, setMode] = useState<'all' | TravelBooking['mode']>('all');
  const shown = [...p.bookings]
    .filter((b) => mode === 'all' || b.mode === mode)
    .sort((a, b) => b.departureDate.localeCompare(a.departureDate));
  const travelDocs = p.documents.filter((d) => !d.isTrashed && !d.isArchived && d.department === 'travel');

  const modeIcon = (m: TravelBooking['mode']) => {
    if (m === 'train') return <Train className="h-4 w-4 text-teal-600" />;
    if (m === 'flight') return <Plane className="h-4 w-4 text-sky-600" />;
    if (m === 'bus') return <Bus className="h-4 w-4 text-amber-600" />;
    return <MapPin className="h-4 w-4 text-indigo-600" />;
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Travel Management"
        subtitle="Train (IRCTC), Flight, Bus (KSRTC / Private), hotels, visas & chronological journey history."
        icon={<Plane className="h-5 w-5" />}
        actions={
          <>
            <button onClick={() => p.onOpenUpload('travel')} className="vault-btn-secondary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload Ticket</button>
            <button onClick={() => p.onAddBooking(mode === 'all' ? 'train' : mode)} className="vault-btn-primary py-2 text-xs"><Plus className="h-4 w-4" /> Add Journey</button>
          </>
        }
      />
      <p className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs text-slate-600 dark:bg-navy-800 dark:text-slate-300">
        Records are stored manually. Live PNR, train running, and airline status APIs are not connected.
      </p>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setMode('all')} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${mode === 'all' ? 'bg-navy-900 text-white dark:bg-teal-600' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-navy-850'}`}>All Trips</button>
        {TRAVEL_MODES.map((m) => (
          <button key={m.id} onClick={() => setMode(m.id)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${mode === m.id ? 'bg-navy-900 text-white dark:bg-teal-600' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-navy-850'}`}>
            {m.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="vault-card p-8 text-center text-xs text-slate-500">
          No journeys recorded yet. Add an IRCTC train, flight, KSRTC bus, or hotel reservation.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {shown.map((b) => {
            const dLeft = daysUntil(b.departureDate);
            const linked = p.documents.find((d) => d.id === b.linkedDocId);
            return (
              <div key={b.id} className="vault-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-navy-800">{modeIcon(b.mode)}</div>
                    <div>
                      <p className="text-sm font-bold text-navy-900 dark:text-white">{b.title}</p>
                      <p className="text-xs text-slate-500">{b.carrierName} {b.carrierNumber ? `· ${b.carrierNumber}` : ''}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {b.status && (
                      <span className={`vault-badge capitalize ${
                        b.status === 'cancelled'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                          : b.status === 'refunded'
                            ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                            : b.status === 'completed'
                              ? 'bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                      }`}>{b.status}</span>
                    )}
                    {dLeft !== null && dLeft >= 0 && b.status !== 'cancelled' && b.status !== 'refunded' && (
                      <span className="vault-badge bg-cyan-50 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300">{dLeft === 0 ? 'Today' : `In ${dLeft}d`}</span>
                    )}
                    <button onClick={() => p.onEditBooking(b)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><Edit3 className="h-3.5 w-3.5" /></button>
                    <button onClick={() => p.onDeleteBooking(b)} className="rounded p-1 text-slate-400 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div><span className="text-slate-400">Route:</span> {b.origin || '—'} → {b.destination || '—'}</div>
                  <div><span className="text-slate-400">Date:</span> {formatDate(b.departureDate)}</div>
                  {b.bookingRef && <div><span className="text-slate-400">PNR/Ref:</span> <span className="font-mono font-semibold">{b.bookingRef}</span></div>}
                  {b.coachOrSeat && <div><span className="text-slate-400">Seat:</span> {b.coachOrSeat}</div>}
                  {b.passengers && <div className="col-span-2"><span className="text-slate-400">Passengers:</span> {b.passengers}</div>}
                  {b.refundDetails && <div className="col-span-2 text-amber-700 dark:text-amber-300"><span className="text-slate-400">Refund:</span> {b.refundDetails}</div>}
                </div>
                {linked && (
                  <button onClick={() => p.onOpenDoc(linked)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400">
                    View Ticket: {linked.title}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <DocumentList
        title="Travel Documents & Ticket PDFs"
        documents={travelDocs}
        familyMembers={p.familyMembers}
        onOpenDoc={p.onOpenDoc}
        onUploadClick={() => p.onOpenUpload('travel')}
        onToggleFavourite={p.onToggleFavourite}
        onArchive={p.onArchive}
        onDelete={p.onDeleteDoc}
        onBulkExport={p.onBulkExport}
      />
    </div>
  );
};

export const ExamsView: React.FC<
  CommonDocHandlers & {
    exams: ExamRecord[];
    onAddExam: () => void;
    onEditExam: (e: ExamRecord) => void;
    onDeleteExam: (e: ExamRecord) => void;
  }
> = (p) => {
  const [catFilter, setCatFilter] = useState('All');
  const examDocs = p.documents.filter((d) => !d.isTrashed && !d.isArchived && d.department === 'exams');
  const shownDocs = catFilter === 'All' ? examDocs : examDocs.filter((d) => d.category === catFilter);

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Examination Management"
        subtitle="Hall tickets, admit cards, syllabus, previous papers, results, rank cards & exam calendar."
        icon={<BookOpenCheck className="h-5 w-5" />}
        actions={
          <>
            <button onClick={() => p.onOpenUpload('exams')} className="vault-btn-secondary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload Document</button>
            <button onClick={p.onAddExam} className="vault-btn-primary py-2 text-xs"><Plus className="h-4 w-4" /> Add Exam Event</button>
          </>
        }
      />

      {p.exams.length === 0 ? (
        <div className="vault-card p-8 text-center text-xs text-slate-500">
          No exam events added yet. Track university, semester, RBI, NABARD, UPSC, KPSC, or recruitment exams here.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {p.exams.map((ex) => (
            <div key={ex.id} className="vault-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="vault-badge bg-indigo-50 text-indigo-700 capitalize dark:bg-indigo-900/40 dark:text-indigo-300">{ex.status.replace('_', ' ')}</span>
                  <h3 className="mt-1.5 text-sm font-bold text-navy-900 dark:text-white">{ex.title}</h3>
                  <p className="text-xs text-slate-500">{ex.category} {ex.conductingBody ? `· ${ex.conductingBody}` : ''}</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => p.onEditExam(ex)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><Edit3 className="h-3.5 w-3.5" /></button>
                  <button onClick={() => p.onDeleteExam(ex)} className="rounded p-1 text-slate-400 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div>Exam: <strong>{formatDate(ex.examDate)}</strong></div>
                <div>Hall Ticket: <strong>{formatDate(ex.hallTicketDate)}</strong></div>
                {ex.registrationNumber && <div className="font-mono">Reg: {ex.registrationNumber}</div>}
                {ex.center && <div className="truncate">Center: {ex.center}</div>}
              </div>
              {ex.linkedDocIds && ex.linkedDocIds.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {ex.linkedDocIds.map((id) => {
                    const doc = p.documents.find((d) => d.id === id);
                    return doc ? (
                      <button key={id} onClick={() => p.onOpenDoc(doc)} className="rounded-lg bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-100 dark:bg-teal-900/30 dark:text-teal-300">
                        {doc.title}
                      </button>
                    ) : null;
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {['All', ...EXAM_DOC_TYPES].map((c) => (
          <button key={c} onClick={() => setCatFilter(c)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${catFilter === c ? 'bg-navy-900 text-white dark:bg-teal-600' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-navy-850'}`}>
            {c}
          </button>
        ))}
      </div>

      <DocumentList
        documents={shownDocs}
        familyMembers={p.familyMembers}
        onOpenDoc={p.onOpenDoc}
        onUploadClick={() => p.onOpenUpload('exams')}
        onToggleFavourite={p.onToggleFavourite}
        onArchive={p.onArchive}
        onDelete={p.onDeleteDoc}
        onBulkExport={p.onBulkExport}
      />
    </div>
  );
};

export const GenericDeptView: React.FC<
  CommonDocHandlers & {
    department: 'finance' | 'career' | 'photos' | 'certificates' | 'handwritten';
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    warning?: string;
    categories: string[];
  }
> = (p) => {
  const [cat, setCat] = useState('All');
  const docs = p.documents.filter((d) => !d.isTrashed && !d.isArchived && d.department === p.department);
  const shown = cat === 'All' ? docs : docs.filter((d) => d.category === cat);

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title={p.title}
        subtitle={p.subtitle}
        icon={p.icon}
        actions={
          <>
            <button onClick={() => p.onNewFolder(p.department)} className="vault-btn-secondary py-2 text-xs"><FolderPlus className="h-4 w-4" /> New Folder</button>
            <button onClick={() => p.onOpenUpload(p.department, cat === 'All' ? undefined : cat)} className="vault-btn-primary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload</button>
          </>
        }
      />
      {p.warning && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{p.warning}</span>
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['All', ...p.categories].map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${cat === c ? 'bg-navy-900 text-white dark:bg-teal-600' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-navy-850'}`}>
            {c}
          </button>
        ))}
      </div>
      <DocumentList
        documents={shown}
        familyMembers={p.familyMembers}
        onOpenDoc={p.onOpenDoc}
        onUploadClick={() => p.onOpenUpload(p.department)}
        onToggleFavourite={p.onToggleFavourite}
        onArchive={p.onArchive}
        onDelete={p.onDeleteDoc}
        onBulkExport={p.onBulkExport}
      />
    </div>
  );
};

export const PropertyView: React.FC<CommonDocHandlers> = (p) => {
  const [sub, setSub] = useState<'property' | 'vehicle'>('property');
  const docs = p.documents.filter((d) => !d.isTrashed && !d.isArchived && d.department === 'property');
  const shown = docs.filter((d) =>
    sub === 'property' ? d.category.startsWith('Property:') : d.category.startsWith('Vehicle:')
  );
  const cats = sub === 'property' ? PROPERTY_CATEGORIES : VEHICLE_CATEGORIES;

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Property & Vehicles"
        subtitle="Sale deeds, khata, land & tax receipts, RC, insurance, PUC renewal reminders."
        icon={sub === 'property' ? <Home className="h-5 w-5" /> : <Car className="h-5 w-5" />}
        actions={<button onClick={() => p.onOpenUpload('property', `${sub === 'property' ? 'Property' : 'Vehicle'}: ${cats[0]}`)} className="vault-btn-primary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload Record</button>}
      />
      <div className="flex gap-2">
        <button onClick={() => setSub('property')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold ${sub === 'property' ? 'bg-navy-900 text-white dark:bg-teal-600' : 'vault-btn-secondary py-2'}`}><Home className="h-4 w-4" /> Property</button>
        <button onClick={() => setSub('vehicle')} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold ${sub === 'vehicle' ? 'bg-navy-900 text-white dark:bg-teal-600' : 'vault-btn-secondary py-2'}`}><Car className="h-4 w-4" /> Vehicles</button>
      </div>
      <DocumentList
        documents={shown}
        familyMembers={p.familyMembers}
        onOpenDoc={p.onOpenDoc}
        onUploadClick={() => p.onOpenUpload('property')}
        onToggleFavourite={p.onToggleFavourite}
        onArchive={p.onArchive}
        onDelete={p.onDeleteDoc}
        onBulkExport={p.onBulkExport}
      />
    </div>
  );
};

export const NotesPersonalView: React.FC<
  CommonDocHandlers & {
    notes: PersonalNote[];
    onAddNote: () => void;
    onEditNote: (n: PersonalNote) => void;
    onDeleteNote: (n: PersonalNote) => void;
    onTogglePin: (n: PersonalNote) => void;
  }
> = (p) => {
  const docs = p.documents.filter((d) => !d.isTrashed && !d.isArchived && d.department === 'notes');
  const sortedNotes = [...p.notes].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Notes & Personal Records"
        subtitle="Personal diary, bills, warranties, memberships, receipts & household records."
        icon={<StickyNote className="h-5 w-5" />}
        actions={
          <>
            <button onClick={() => p.onOpenUpload('notes')} className="vault-btn-secondary py-2 text-xs"><UploadCloud className="h-4 w-4" /> Upload Bill / Record</button>
            <button onClick={p.onAddNote} className="vault-btn-primary py-2 text-xs"><Plus className="h-4 w-4" /> New Note</button>
          </>
        }
      />
      {sortedNotes.length === 0 ? (
        <div className="vault-card p-6 text-center text-xs text-slate-400">No personal notes yet.</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sortedNotes.map((n) => (
            <div key={n.id} className="vault-card flex flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-sm text-navy-900 dark:text-white">{n.title}</p>
                  <div className="flex gap-1">
                    <button onClick={() => p.onTogglePin(n)} className="rounded p-1 hover:bg-slate-100"><Pin className={`h-3.5 w-3.5 ${n.isPinned ? 'text-teal-600' : 'text-slate-400'}`} /></button>
                    <button onClick={() => p.onEditNote(n)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><Edit3 className="h-3.5 w-3.5" /></button>
                    <button onClick={() => p.onDeleteNote(n)} className="rounded p-1 text-slate-400 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
                <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">{n.content}</p>
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                <span>{n.folder || 'Personal'}</span>
                <span>{formatDate(n.updatedAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <DocumentList
        title="Bills, Warranties & Personal Documents"
        documents={docs}
        familyMembers={p.familyMembers}
        onOpenDoc={p.onOpenDoc}
        onUploadClick={() => p.onOpenUpload('notes')}
        onToggleFavourite={p.onToggleFavourite}
        onArchive={p.onArchive}
        onDelete={p.onDeleteDoc}
        onBulkExport={p.onBulkExport}
      />
    </div>
  );
};

export const RemindersCalendarView: React.FC<{
  reminders: Reminder[];
  documents: DocumentRecord[];
  travelBookings: TravelBooking[];
  examRecords: ExamRecord[];
  onAddReminder: () => void;
  onToggleComplete: (r: Reminder) => void;
  onDeleteReminder: (r: Reminder) => void;
}> = ({ reminders, documents, travelBookings, examRecords, onAddReminder, onToggleComplete, onDeleteReminder }) => {
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const events = useMemo(() => {
    const map = new Map<string, Array<{ title: string; color: string }>>();
    const push = (date: string | undefined, title: string, color: string) => {
      if (!date) return;
      const key = date.slice(0, 10);
      map.set(key, [...(map.get(key) || []), { title, color }]);
    };
    reminders.filter((r) => r.status === 'upcoming').forEach((r) => push(r.dueDate, r.title, 'bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200'));
    documents.filter((d) => !d.isTrashed && d.expiryDate).forEach((d) => push(d.expiryDate, `Expiry: ${d.title}`, 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'));
    travelBookings.forEach((t) => push(t.departureDate, `Trip: ${t.title}`, 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/50 dark:text-cyan-200'));
    examRecords.forEach((e) => push(e.examDate, `Exam: ${e.title}`, 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200'));
    return map;
  }, [reminders, documents, travelBookings, examRecords]);

  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: firstDay + daysInMonth }, (_, i) => (i < firstDay ? null : i - firstDay + 1));

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Reminders & Unified Calendar"
        subtitle="Document expiries, medical follow-ups, exams, travel departures & payment due dates."
        icon={<Calendar className="h-5 w-5" />}
        actions={<button onClick={onAddReminder} className="vault-btn-primary py-2 text-xs"><Plus className="h-4 w-4" /> Add Reminder</button>}
      />

      {/* Calendar */}
      <div className="vault-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-navy-900 dark:text-white">
            {monthCursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </h2>
          <div className="flex gap-1.5">
            <button onClick={() => setMonthCursor(new Date(year, month - 1, 1))} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><ChevronLeft className="h-4 w-4" /></button>
            <button onClick={() => setMonthCursor(new Date(year, month + 1, 1))} className="rounded-lg border border-slate-200 p-1.5 dark:border-slate-700"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-slate-400">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-1">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, i) => {
            if (!day) return <div key={i} className="h-16 sm:h-20" />;
            const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayEvents = events.get(key) || [];
            const isToday = key === new Date().toISOString().slice(0, 10);
            return (
              <div key={key} className={`h-16 sm:h-20 overflow-hidden rounded-xl border p-1.5 text-left ${isToday ? 'border-teal-500 bg-teal-50/40 dark:bg-teal-950/20' : 'border-slate-100 dark:border-slate-800'}`}>
                <span className={`text-[11px] font-semibold ${isToday ? 'text-teal-700 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}>{day}</span>
                <div className="mt-0.5 space-y-0.5">
                  {dayEvents.slice(0, 2).map((ev, idx) => (
                    <div key={idx} className={`truncate rounded px-1 py-0.5 text-[9px] font-semibold ${ev.color}`}>{ev.title}</div>
                  ))}
                  {dayEvents.length > 2 && <div className="text-[9px] text-slate-400">+{dayEvents.length - 2} more</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reminders list */}
      <div className="vault-card p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Bell className="h-4 w-4 text-teal-600" /> All Reminders</h3>
        {reminders.length === 0 ? (
          <p className="text-xs text-slate-400">No reminders created yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {[...reminders].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => onToggleComplete(r)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${r.status === 'completed' ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 dark:border-slate-600'}`}
                  >
                    {r.status === 'completed' && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <p className={`font-semibold ${r.status === 'completed' ? 'line-through text-slate-400' : 'text-navy-900 dark:text-white'}`}>{r.title}</p>
                    <p className="text-[11px] text-slate-500 capitalize">{r.type} · Due {formatDate(r.dueDate)} · {r.priority} priority</p>
                  </div>
                </div>
                <button onClick={() => onDeleteReminder(r)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const HandwrittenNotesView: React.FC<
  CommonDocHandlers & {
    notes: PersonalNote[];
    onAddNote: () => void;
    onEditNote: (n: PersonalNote) => void;
    onDeleteNote: (n: PersonalNote) => void;
    onTogglePin: (n: PersonalNote) => void;
  }
> = (p) => {
  const [cat, setCat] = useState('All');
  const docs = p.documents.filter(
    (d) => !d.isTrashed && !d.isArchived && (d.department === 'handwritten' || d.department === 'notes')
  );
  const shown = cat === 'All' ? docs : docs.filter((d) => d.category === cat);
  const sortedNotes = [...p.notes].sort(
    (a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt)
  );

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Handwritten Notes & Archive"
        subtitle="Upload scanned handwritten notes, photos, and PDFs organized by subject, topic, tags, and searchable OCR text."
        icon={<PenTool className="h-5 w-5" />}
        actions={
          <>
            <button onClick={() => p.onNewFolder('handwritten')} className="vault-btn-secondary py-2 text-xs">
              <FolderPlus className="h-4 w-4" /> Subject Folder
            </button>
            <button onClick={() => p.onOpenUpload('handwritten', cat === 'All' ? undefined : cat)} className="vault-btn-primary py-2 text-xs">
              <UploadCloud className="h-4 w-4" /> Upload Scan / PDF
            </button>
            <button onClick={p.onAddNote} className="vault-btn-navy py-2 text-xs">
              <Plus className="h-4 w-4" /> Text Note
            </button>
          </>
        }
      />

      <div className="flex gap-2 overflow-x-auto pb-1">
        {['All', ...HANDWRITTEN_CATEGORIES].map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
              cat === c
                ? 'bg-navy-900 text-white dark:bg-teal-600'
                : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-navy-850'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {p.folders.filter((f) => f.department === 'handwritten').length > 0 && (
        <div className="flex flex-wrap gap-2">
          {p.folders
            .filter((f) => f.department === 'handwritten')
            .map((f) => (
              <span key={f.id} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-navy-850">
                <FolderPlus className="h-3.5 w-3.5 text-teal-600" /> {f.name}
              </span>
            ))}
        </div>
      )}

      <DocumentList
        title="Scanned Handwritten Notes & PDFs"
        documents={shown}
        familyMembers={p.familyMembers}
        onOpenDoc={p.onOpenDoc}
        onUploadClick={() => p.onOpenUpload('handwritten')}
        onToggleFavourite={p.onToggleFavourite}
        onArchive={p.onArchive}
        onDelete={p.onDeleteDoc}
        onBulkExport={p.onBulkExport}
      />

      {sortedNotes.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">Personal Quick Notes</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sortedNotes.map((n) => (
              <div key={n.id} className="vault-card flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-navy-900 dark:text-white">{n.title}</p>
                    <div className="flex gap-1">
                      <button onClick={() => p.onTogglePin(n)} className="rounded p-1 hover:bg-slate-100"><Pin className={`h-3.5 w-3.5 ${n.isPinned ? 'text-teal-600' : 'text-slate-400'}`} /></button>
                      <button onClick={() => p.onEditNote(n)} className="rounded p-1 text-slate-400 hover:bg-slate-100"><Edit3 className="h-3.5 w-3.5" /></button>
                      <button onClick={() => p.onDeleteNote(n)} className="rounded p-1 text-slate-400 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-xs text-slate-600 dark:text-slate-300">{n.content}</p>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{n.folder || 'Personal'}</span>
                  <span>{formatDate(n.updatedAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export {
  CAREER_CATEGORIES,
  CERTIFICATES_CATEGORIES,
  FINANCE_CATEGORIES,
  HANDWRITTEN_CATEGORIES,
  PERSONAL_CATEGORIES,
  PHOTOS_CATEGORIES,
  Award,
  Briefcase,
  ImageIcon,
  Landmark,
  PenTool,
};
