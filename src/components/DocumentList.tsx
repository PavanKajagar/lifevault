import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckSquare,
  Cloud,
  Download,
  FileImage,
  FileText,
  Film,
  Filter,
  Grid,
  List,
  Lock,
  RotateCcw,
  ShieldCheck,
  Square,
  Star,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { DocumentRecord, FamilyMember } from '../types';
import {
  downloadDocumentOriginal,
  formatBytes,
  formatDate,
  getExpiryBadge,
  maskSensitiveNumber,
} from '../utils/fileStorage';
import { toUserFriendlyMessage } from '../utils/errors';

interface Props {
  documents: DocumentRecord[];
  familyMembers: FamilyMember[];
  title?: string;
  emptyTitle?: string;
  emptySubtitle?: string;
  showDepartmentFilter?: boolean;
  isTrashView?: boolean;
  onOpenDoc: (d: DocumentRecord) => void;
  onUploadClick?: () => void;
  onToggleFavourite: (d: DocumentRecord) => void;
  onArchive?: (d: DocumentRecord) => void;
  onRestore?: (d: DocumentRecord) => void;
  onDelete: (d: DocumentRecord, permanent: boolean) => void;
  onBulkExport?: (docs: DocumentRecord[]) => void;
  onToast?: (msg: string) => void;
}

export const DocumentList: React.FC<Props> = ({
  documents,
  familyMembers,
  title,
  emptyTitle = 'No documents here yet',
  emptySubtitle = 'Upload your first document to keep it securely organized and searchable.',
  showDepartmentFilter = false,
  isTrashView = false,
  onOpenDoc,
  onUploadClick,
  onToggleFavourite,
  onArchive,
  onRestore,
  onDelete,
  onBulkExport,
  onToast,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'alpha' | 'accessed' | 'largest'>('newest');
  const [memberFilter, setMemberFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [formatFilter, setFormatFilter] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const memberMap = useMemo(() => new Map(familyMembers.map((m) => [m.id, m.name])), [familyMembers]);

  const filtered = useMemo(() => {
    const out = documents.filter((d) => {
      if (memberFilter !== 'all') {
        if (memberFilter === 'primary' ? Boolean(d.familyMemberId) : d.familyMemberId !== memberFilter) {
          return false;
        }
      }
      if (showDepartmentFilter && deptFilter !== 'all' && d.department !== deptFilter) return false;
      if (formatFilter === 'pdf' && d.mimeType !== 'application/pdf') return false;
      if (formatFilter === 'image' && !d.mimeType.startsWith('image/')) return false;
      if (formatFilter === 'video' && !d.mimeType.startsWith('video/')) return false;
      if (expiryFilter === 'expiring') {
        const badge = getExpiryBadge(d.expiryDate);
        if (!badge) return false;
      }
      return true;
    });

    return out.sort((a, b) => {
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (sortBy === 'alpha') return a.title.localeCompare(b.title);
      if (sortBy === 'accessed') return (b.lastAccessedAt || '').localeCompare(a.lastAccessedAt || '');
      if (sortBy === 'largest') return (b.sizeBytes || 0) - (a.sizeBytes || 0);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [documents, memberFilter, deptFilter, formatFilter, expiryFilter, sortBy, showDepartmentFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDownloadSafe = async (d: DocumentRecord) => {
    try {
      await downloadDocumentOriginal(d, 'front');
    } catch (err) {
      onToast?.(toUserFriendlyMessage(err, 'download'));
    }
  };

  const selectedDocs = filtered.filter((d) => selectedIds.includes(d.id));

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {title && <h3 className="text-sm font-bold text-navy-900 dark:text-white">{title}</h3>}
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-navy-800 dark:text-slate-300">
            {filtered.length}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedDocs.length > 0 && onBulkExport && (
            <button onClick={() => onBulkExport(selectedDocs)} className="vault-btn-primary py-1.5 px-3 text-xs">
              <Download className="h-3.5 w-3.5" /> Export {selectedDocs.length} Selected
            </button>
          )}
          <button onClick={() => setShowFilters((v) => !v)} className={`vault-btn-secondary py-1.5 px-3 text-xs ${showFilters ? 'border-teal-500 text-teal-700' : ''}`}>
            <Filter className="h-3.5 w-3.5" /> Filters
          </button>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-navy-800">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="alpha">Alphabetical</option>
            <option value="accessed">Recently viewed</option>
            <option value="largest">Largest size</option>
          </select>
          <div className="flex rounded-xl border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-navy-800">
            <button onClick={() => setViewMode('grid')} className={`rounded-lg p-1.5 ${viewMode === 'grid' ? 'bg-navy-900 text-white dark:bg-teal-600' : 'text-slate-500'}`} title="Grid view"><Grid className="h-3.5 w-3.5" /></button>
            <button onClick={() => setViewMode('list')} className={`rounded-lg p-1.5 ${viewMode === 'list' ? 'bg-navy-900 text-white dark:bg-teal-600' : 'text-slate-500'}`} title="List view"><List className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </div>

      {/* Collapsible Filter Bar */}
      {showFilters && (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-slate-700 dark:bg-navy-900/50">
          <select value={memberFilter} onChange={(e) => setMemberFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-850">
            <option value="all">All family members</option>
            <option value="primary">Primary Owner (Myself)</option>
            {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          {showDepartmentFilter && (
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-850">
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
              <option value="documents">Other Documents</option>
            </select>
          )}
          <select value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-850">
            <option value="all">All formats</option>
            <option value="pdf">PDF only</option>
            <option value="image">Images only</option>
            <option value="video">Videos only</option>
          </select>
          <select value={expiryFilter} onChange={(e) => setExpiryFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-navy-850">
            <option value="all">Any expiry</option>
            <option value="expiring">Expiring / Due soon</option>
          </select>
          <button onClick={() => { setMemberFilter('all'); setDeptFilter('all'); setFormatFilter('all'); setExpiryFilter('all'); }} className="ml-auto font-semibold text-teal-700 hover:underline dark:text-teal-400">
            Reset
          </button>
        </div>
      )}

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="vault-card flex flex-col items-center justify-center p-10 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-navy-800">
            <FileText className="h-6 w-6" />
          </div>
          <p className="text-sm font-bold text-navy-900 dark:text-white">{emptyTitle}</p>
          <p className="mt-1 max-w-md text-xs text-slate-500">{emptySubtitle}</p>
          {onUploadClick && !isTrashView && (
            <button onClick={onUploadClick} className="mt-4 vault-btn-primary py-2 text-xs">
              <UploadCloud className="h-4 w-4" /> Upload Document
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((docRec) => {
            const isImg = docRec.mimeType.startsWith('image/');
            const isVid = docRec.mimeType.startsWith('video/');
            const badge = getExpiryBadge(docRec.expiryDate);
            const selected = selectedIds.includes(docRec.id);
            return (
              <div
                key={docRec.id}
                className={`vault-card group flex flex-col justify-between overflow-hidden ${selected ? 'border-teal-500 ring-2 ring-teal-500/20' : ''}`}
              >
                {docRec.thumbnailDataUrl && (
                  <button onClick={() => onOpenDoc(docRec)} className="block h-36 w-full overflow-hidden bg-slate-100 dark:bg-navy-900">
                    <img src={docRec.thumbnailDataUrl} alt={docRec.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  </button>
                )}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button onClick={() => onOpenDoc(docRec)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                        {!docRec.thumbnailDataUrl && (
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            isVid
                              ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300'
                              : isImg
                                ? 'bg-fuchsia-50 text-fuchsia-600 dark:bg-fuchsia-900/30 dark:text-fuchsia-300'
                                : 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300'
                          }`}>
                            {isVid ? <Film className="h-5 w-5" /> : isImg ? <FileImage className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-navy-900 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-400">
                            {docRec.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">{docRec.category}</p>
                        </div>
                      </button>
                      <button onClick={() => toggleSelect(docRec.id)} className="text-slate-300 hover:text-teal-600 dark:text-slate-600">
                        {selected ? <CheckSquare className="h-4 w-4 text-teal-600" /> : <Square className="h-4 w-4" />}
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="vault-badge bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                        {memberMap.get(docRec.familyMemberId || '') || 'Myself'}
                      </span>
                      {docRec.storageProvider === 'gdrive' && (
                        <span className="vault-badge bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300">
                          <Cloud className="h-2.5 w-2.5" /> Drive
                        </span>
                      )}
                      {docRec.isSensitive && (
                        <span className="vault-badge bg-navy-900 text-teal-300"><ShieldCheck className="h-3 w-3" /> Sensitive</span>
                      )}
                      {docRec.visibility !== 'private' && (
                        <span className="vault-badge bg-sky-50 text-sky-700 capitalize dark:bg-sky-900/30 dark:text-sky-300"><Lock className="h-2.5 w-2.5" /> {docRec.visibility}</span>
                      )}
                      {badge && <span className={`vault-badge ${badge.className}`}>{badge.label}</span>}
                      {(docRec.backChunkCount || docRec.driveBackFileId) ? (
                        <span className="vault-badge bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">Front + Back</span>
                      ) : null}
                    </div>

                    {docRec.sensitiveNumber && (
                      <p className="mt-2 font-mono text-[11px] text-slate-500">
                        ID: {maskSensitiveNumber(docRec.sensitiveNumber)}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800">
                    <span>{formatBytes((docRec.sizeBytes || 0) + (docRec.backSizeBytes || 0))} · {formatDate(docRec.documentDate || docRec.createdAt)}</span>
                    <div className="flex items-center gap-1">
                      {isTrashView ? (
                        <>
                          {onRestore && (
                            <button onClick={() => onRestore(docRec)} className="rounded p-1 text-teal-600 hover:bg-teal-50" title="Restore">
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button onClick={() => onDelete(docRec, true)} className="rounded p-1 text-rose-600 hover:bg-rose-50" title="Delete permanently">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => onToggleFavourite(docRec)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-navy-800" title="Favourite">
                            <Star className={`h-3.5 w-3.5 ${docRec.isFavourite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
                          </button>
                          <button onClick={() => handleDownloadSafe(docRec)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-teal-600 dark:hover:bg-navy-800" title="Download">
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          {onArchive && (
                            <button onClick={() => onArchive(docRec)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900 dark:hover:bg-navy-800" title="Archive">
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button onClick={() => onDelete(docRec, false)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30" title="Trash">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="vault-card overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-navy-900/60">
              <tr>
                <th className="w-8 p-3" />
                <th className="p-3">Document</th>
                <th className="p-3">Category</th>
                <th className="p-3">Member</th>
                <th className="p-3">Date / Expiry</th>
                <th className="p-3">Size</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((d) => {
                const badge = getExpiryBadge(d.expiryDate);
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40">
                    <td className="p-3">
                      <button onClick={() => toggleSelect(d.id)}>
                        {selectedIds.includes(d.id) ? <CheckSquare className="h-4 w-4 text-teal-600" /> : <Square className="h-4 w-4 text-slate-300" />}
                      </button>
                    </td>
                    <td className="p-3">
                      <button onClick={() => onOpenDoc(d)} className="font-semibold text-navy-900 hover:text-teal-700 dark:text-white">
                        {d.title}
                      </button>
                      {d.sensitiveNumber && <span className="ml-2 font-mono text-[10px] text-slate-400">{maskSensitiveNumber(d.sensitiveNumber)}</span>}
                    </td>
                    <td className="p-3 text-slate-500">{d.category}</td>
                    <td className="p-3">{memberMap.get(d.familyMemberId || '') || 'Myself'}</td>
                    <td className="p-3">
                      <div>{formatDate(d.documentDate || d.createdAt)}</div>
                      {badge && <span className={`vault-badge mt-0.5 ${badge.className}`}>{badge.label}</span>}
                    </td>
                    <td className="p-3 font-mono text-slate-500">{formatBytes((d.sizeBytes || 0) + (d.backSizeBytes || 0))}</td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {isTrashView && onRestore ? (
                          <button onClick={() => onRestore(d)} className="rounded p-1.5 text-teal-600 hover:bg-teal-50"><RotateCcw className="h-3.5 w-3.5" /></button>
                        ) : (
                          <>
                            <button onClick={() => onToggleFavourite(d)} className="rounded p-1.5 hover:bg-slate-100"><Star className={`h-3.5 w-3.5 ${d.isFavourite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} /></button>
                            <button onClick={() => handleDownloadSafe(d)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><Download className="h-3.5 w-3.5" /></button>
                          </>
                        )}
                        <button onClick={() => onDelete(d, isTrashView)} className="rounded p-1.5 text-rose-500 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
