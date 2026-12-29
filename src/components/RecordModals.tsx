import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  DEPARTMENT_OPTIONS,
  EXAM_CATEGORIES,
  FAMILY_RELATIONS,
} from '../constants';
import type {
  DocumentRecord,
  ExamRecord,
  FamilyMember,
  Folder,
  PersonalNote,
  Reminder,
  TravelBooking,
  Visibility,
} from '../types';

const ModalFrame: React.FC<{ title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }> = ({
  title,
  subtitle,
  onClose,
  children,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-3 backdrop-blur-sm">
    <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-navy-850">
      <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-navy-900 dark:text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-5">{children}</div>
    </div>
  </div>
);

export const FamilyMemberModal: React.FC<{
  initial?: FamilyMember | null;
  onClose: () => void;
  onSave: (data: Omit<FamilyMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}> = ({ initial, onClose, onSave }) => {
  const [name, setName] = useState(initial?.name || '');
  const [relation, setRelation] = useState(initial?.relation || 'Mother');
  const [dateOfBirth, setDateOfBirth] = useState(initial?.dateOfBirth || '');
  const [bloodGroup, setBloodGroup] = useState(initial?.bloodGroup || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [visibility, setVisibility] = useState<Visibility>(initial?.visibility === 'restricted' ? 'restricted' : 'private');
  const [saving, setSaving] = useState(false);

  return (
    <ModalFrame title={initial ? 'Edit Family Profile' : 'Add Family Member'} subtitle="Independent profile — profile metadata is private to the vault owner." onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave({
              name: name.trim(),
              relation,
              dateOfBirth,
              bloodGroup: bloodGroup.trim(),
              email: email.trim(),
              phone: phone.trim(),
              notes: notes.trim(),
              visibility: visibility === 'restricted' ? 'restricted' : 'private',
              sharedWithEmails: [],
            });
            onClose();
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="vault-label">Full Name *</label><input required value={name} onChange={(e) => setName(e.target.value)} className="vault-input" /></div>
          <div>
            <label className="vault-label">Relation</label>
            <select value={relation} onChange={(e) => setRelation(e.target.value)} className="vault-input">
              {FAMILY_RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div><label className="vault-label">Date of Birth</label><input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Blood Group</label><input value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="e.g., O+" className="vault-input" /></div>
          <div><label className="vault-label">Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Phone</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="vault-input" /></div>
        </div>
        <div>
          <label className="vault-label">Profile Protection</label>
          <select value={visibility === 'restricted' ? 'restricted' : 'private'} onChange={(e) => setVisibility(e.target.value as Visibility)} className="vault-input">
            <option value="private">Private (Owner only)</option>
            <option value="restricted">Restricted (Owner only — flagged)</option>
          </select>
          <p className="mt-1 text-[11px] text-slate-500">Profile details stay owner-only. Share individual documents from each document&apos;s Edit panel.</p>
        </div>
        <div><label className="vault-label">Notes</label><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="vault-input" /></div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="vault-btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="vault-btn-primary">{saving ? 'Saving...' : 'Save Profile'}</button>
        </div>
      </form>
    </ModalFrame>
  );
};

export const TravelModal: React.FC<{
  initial?: TravelBooking | null;
  defaultMode?: TravelBooking['mode'];
  familyMembers: FamilyMember[];
  documents: DocumentRecord[];
  onClose: () => void;
  onSave: (data: Omit<TravelBooking, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}> = ({ initial, defaultMode = 'train', familyMembers, documents, onClose, onSave }) => {
  const [mode, setMode] = useState<TravelBooking['mode']>(initial?.mode || defaultMode);
  const [title, setTitle] = useState(initial?.title || '');
  const [bookingRef, setBookingRef] = useState(initial?.bookingRef || '');
  const [carrierName, setCarrierName] = useState(initial?.carrierName || '');
  const [carrierNumber, setCarrierNumber] = useState(initial?.carrierNumber || '');
  const [origin, setOrigin] = useState(initial?.origin || '');
  const [destination, setDestination] = useState(initial?.destination || '');
  const [departureDate, setDepartureDate] = useState(initial?.departureDate || new Date().toISOString().slice(0, 10));
  const [arrivalDate, setArrivalDate] = useState(initial?.arrivalDate || '');
  const [coachOrSeat, setCoachOrSeat] = useState(initial?.coachOrSeat || '');
  const [passengers, setPassengers] = useState(initial?.passengers || '');
  const [baggage, setBaggage] = useState(initial?.baggage || '');
  const [status, setStatus] = useState<NonNullable<TravelBooking['status']>>(initial?.status || 'upcoming');
  const [cancellationInfo, setCancellationInfo] = useState(initial?.cancellationInfo || '');
  const [refundDetails, setRefundDetails] = useState(initial?.refundDetails || '');
  const [familyMemberId, setFamilyMemberId] = useState(initial?.familyMemberId || '');
  const [linkedDocId, setLinkedDocId] = useState(initial?.linkedDocId || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);

  return (
    <ModalFrame title={initial ? 'Edit Travel Record' : 'Add Travel Booking'} subtitle="Manual booking record — train, bus, flight, hotel, visa & refunds." onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave({
              mode, title: title.trim(), bookingRef: bookingRef.trim(), carrierName: carrierName.trim(),
              carrierNumber: carrierNumber.trim(), origin: origin.trim(), destination: destination.trim(),
              departureDate, arrivalDate, coachOrSeat: coachOrSeat.trim(), passengers: passengers.trim(),
              baggage: baggage.trim(), status, cancellationInfo: cancellationInfo.trim(),
              refundDetails: refundDetails.trim(), notes: notes.trim(),
              familyMemberId, linkedDocId,
            });
            onClose();
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="vault-label">Mode</label>
            <select value={mode} onChange={(e) => setMode(e.target.value as TravelBooking['mode'])} className="vault-input">
              <option value="train">Train (IRCTC)</option>
              <option value="flight">Flight</option>
              <option value="bus">Bus (KSRTC / Private)</option>
              <option value="other">Other (Hotel / Visa / Tour)</option>
            </select>
          </div>
          <div>
            <label className="vault-label">Booking Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as NonNullable<TravelBooking['status']>)} className="vault-input">
              <option value="upcoming">Upcoming</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>
          <div><label className="vault-label">PNR / Booking Ref</label><input value={bookingRef} onChange={(e) => setBookingRef(e.target.value)} className="vault-input font-mono" /></div>
          <div><label className="vault-label">Journey / Booking Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Bengaluru to Mysuru Express" className="vault-input" /></div>
          <div><label className="vault-label">{mode === 'flight' ? 'Airline' : mode === 'train' ? 'Train Name' : 'Operator / Hotel'}</label><input value={carrierName} onChange={(e) => setCarrierName(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">{mode === 'flight' ? 'Flight No.' : mode === 'train' ? 'Train No.' : 'Ref / Room No.'}</label><input value={carrierNumber} onChange={(e) => setCarrierNumber(e.target.value)} className="vault-input font-mono" /></div>
          <div><label className="vault-label">Boarding / Origin</label><input value={origin} onChange={(e) => setOrigin(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Destination / Drop</label><input value={destination} onChange={(e) => setDestination(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Departure / Check-in *</label><input type="date" required value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Arrival / Check-out</label><input type="date" value={arrivalDate} onChange={(e) => setArrivalDate(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Coach / Seat</label><input value={coachOrSeat} onChange={(e) => setCoachOrSeat(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Passengers</label><input value={passengers} onChange={(e) => setPassengers(e.target.value)} className="vault-input" /></div>
          {mode === 'flight' && <div><label className="vault-label">Baggage</label><input value={baggage} onChange={(e) => setBaggage(e.target.value)} placeholder="15 kg check-in + 7 kg cabin" className="vault-input" /></div>}
          <div>
            <label className="vault-label">Family Member</label>
            <select value={familyMemberId} onChange={(e) => setFamilyMemberId(e.target.value)} className="vault-input">
              <option value="">Myself</option>
              {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="vault-label">Linked Ticket Document</label>
            <select value={linkedDocId} onChange={(e) => setLinkedDocId(e.target.value)} className="vault-input">
              <option value="">None linked</option>
              {documents.filter((d) => !d.isTrashed).map((d) => <option key={d.id} value={d.id}>{d.title} ({d.department})</option>)}
            </select>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="vault-label">Cancellation Info</label><input value={cancellationInfo} onChange={(e) => setCancellationInfo(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Refund Details</label><input value={refundDetails} onChange={(e) => setRefundDetails(e.target.value)} placeholder="e.g., ₹840 credited" className="vault-input" /></div>
        </div>
        <div><label className="vault-label">Notes</label><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="vault-input" /></div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="vault-btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="vault-btn-primary">{saving ? 'Saving...' : 'Save Booking'}</button>
        </div>
      </form>
    </ModalFrame>
  );
};

export const ExamModal: React.FC<{
  initial?: ExamRecord | null;
  familyMembers: FamilyMember[];
  documents: DocumentRecord[];
  onClose: () => void;
  onSave: (data: Omit<ExamRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}> = ({ initial, familyMembers, documents, onClose, onSave }) => {
  const [category, setCategory] = useState(initial?.category || EXAM_CATEGORIES[3]);
  const [title, setTitle] = useState(initial?.title || '');
  const [conductingBody, setConductingBody] = useState(initial?.conductingBody || '');
  const [examDate, setExamDate] = useState(initial?.examDate || '');
  const [hallTicketDate, setHallTicketDate] = useState(initial?.hallTicketDate || '');
  const [registrationNumber, setRegistrationNumber] = useState(initial?.registrationNumber || '');
  const [center, setCenter] = useState(initial?.center || '');
  const [feePaid, setFeePaid] = useState(initial?.feePaid || '');
  const [status, setStatus] = useState<ExamRecord['status']>(initial?.status || 'upcoming');
  const [familyMemberId, setFamilyMemberId] = useState(initial?.familyMemberId || '');
  const [linkedDocIds, setLinkedDocIds] = useState<string[]>(initial?.linkedDocIds || []);
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);

  const toggleDoc = (id: string) => {
    setLinkedDocIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <ModalFrame title={initial ? 'Edit Exam Event' : 'Add Examination Event'} subtitle="Link hall tickets, admit cards, fee receipts, and results." onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave({
              category, title: title.trim(), conductingBody: conductingBody.trim(),
              examDate, hallTicketDate, registrationNumber: registrationNumber.trim(),
              center: center.trim(), feePaid: feePaid.trim(), status, familyMemberId,
              linkedDocIds: linkedDocIds.slice(0, 15), notes: notes.trim(),
            });
            onClose();
          } finally {
            setSaving(false);
          }
        }}
      >
        <div><label className="vault-label">Exam Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., RBI Grade B Phase I" className="vault-input" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="vault-label">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="vault-input">
              {EXAM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="vault-label">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as ExamRecord['status'])} className="vault-input">
              <option value="upcoming">Upcoming</option>
              <option value="appeared">Appeared</option>
              <option value="result_out">Result Out</option>
              <option value="selected">Selected</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div><label className="vault-label">Conducting Body</label><input value={conductingBody} onChange={(e) => setConductingBody(e.target.value)} placeholder="UPSC / RBI / KPSC / University" className="vault-input" /></div>
          <div><label className="vault-label">Reg / Roll No.</label><input value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} className="vault-input font-mono" /></div>
          <div><label className="vault-label">Exam Date</label><input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Hall Ticket Date</label><input type="date" value={hallTicketDate} onChange={(e) => setHallTicketDate(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Center</label><input value={center} onChange={(e) => setCenter(e.target.value)} className="vault-input" /></div>
          <div><label className="vault-label">Fee Paid</label><input value={feePaid} onChange={(e) => setFeePaid(e.target.value)} placeholder="₹850" className="vault-input" /></div>
        </div>
        <div>
          <label className="vault-label">Family Member</label>
          <select value={familyMemberId} onChange={(e) => setFamilyMemberId(e.target.value)} className="vault-input">
            <option value="">Myself</option>
            {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <div>
          <label className="vault-label">Link Documents (Hall Ticket, Receipt, Result)</label>
          <div className="max-h-28 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
            {documents.filter((d) => !d.isTrashed).length === 0 ? (
              <p className="text-xs text-slate-400">Upload documents first to link them.</p>
            ) : (
              documents.filter((d) => !d.isTrashed).map((d) => (
                <label key={d.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-slate-50 dark:hover:bg-navy-800">
                  <input type="checkbox" checked={linkedDocIds.includes(d.id)} onChange={() => toggleDoc(d.id)} className="accent-teal-600" />
                  <span className="truncate">{d.title}</span>
                </label>
              ))
            )}
          </div>
        </div>
        <div><label className="vault-label">Notes</label><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="vault-input" /></div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="vault-btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="vault-btn-primary">{saving ? 'Saving...' : 'Save Exam'}</button>
        </div>
      </form>
    </ModalFrame>
  );
};

export const ReminderModal: React.FC<{
  initial?: Partial<Reminder> | null;
  familyMembers: FamilyMember[];
  onClose: () => void;
  onSave: (data: Omit<Reminder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}> = ({ initial, familyMembers, onClose, onSave }) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [type, setType] = useState<Reminder['type']>(initial?.type || 'expiry');
  const [dueDate, setDueDate] = useState(initial?.dueDate || new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<Reminder['priority']>(initial?.priority || 'medium');
  const [familyMemberId, setFamilyMemberId] = useState(initial?.familyMemberId || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);

  return (
    <ModalFrame title={initial?.id ? 'Edit Reminder' : 'Create Reminder'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave({
              title: title.trim(),
              type,
              dueDate,
              remindAt: dueDate,
              status: 'upcoming',
              priority,
              familyMemberId,
              department: initial?.department || '',
              linkedDocId: initial?.linkedDocId || '',
              notes: notes.trim(),
            });
            onClose();
          } finally {
            setSaving(false);
          }
        }}
      >
        <div><label className="vault-label">Reminder Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Renew Vehicle Insurance" className="vault-input" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="vault-label">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as Reminder['type'])} className="vault-input">
              <option value="expiry">Document Expiry</option>
              <option value="medical">Medical Appointment / Follow-up</option>
              <option value="exam">Examination / Hall Ticket</option>
              <option value="travel">Travel Departure</option>
              <option value="finance">Insurance / Loan Payment</option>
              <option value="vehicle">Vehicle / PUC Renewal</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div><label className="vault-label">Due Date *</label><input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="vault-input" /></div>
          <div>
            <label className="vault-label">Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as Reminder['priority'])} className="vault-input">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label className="vault-label">Family Member</label>
            <select value={familyMemberId} onChange={(e) => setFamilyMemberId(e.target.value)} className="vault-input">
              <option value="">Myself</option>
              {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
        </div>
        <div><label className="vault-label">Notes</label><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="vault-input" /></div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="vault-btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="vault-btn-primary">{saving ? 'Saving...' : 'Save Reminder'}</button>
        </div>
      </form>
    </ModalFrame>
  );
};

export const NoteModal: React.FC<{
  initial?: PersonalNote | null;
  familyMembers: FamilyMember[];
  onClose: () => void;
  onSave: (data: Omit<PersonalNote, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}> = ({ initial, familyMembers, onClose, onSave }) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [content, setContent] = useState(initial?.content || '');
  const [folder, setFolder] = useState(initial?.folder || 'Personal');
  const [tagsInput, setTagsInput] = useState((initial?.tags || []).join(', '));
  const [familyMemberId, setFamilyMemberId] = useState(initial?.familyMemberId || '');
  const [isPinned, setIsPinned] = useState(initial?.isPinned || false);
  const [saving, setSaving] = useState(false);

  return (
    <ModalFrame title={initial ? 'Edit Note' : 'New Personal Note'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave({
              title: title.trim(),
              content,
              folder: folder.trim() || 'Personal',
              category: 'Personal Note',
              tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 15),
              familyMemberId,
              isPinned,
            });
            onClose();
          } finally {
            setSaving(false);
          }
        }}
      >
        <div><label className="vault-label">Title *</label><input required value={title} onChange={(e) => setTitle(e.target.value)} className="vault-input" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="vault-label">Folder</label><input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="Diary / Study / Home" className="vault-input" /></div>
          <div>
            <label className="vault-label">Family Member</label>
            <select value={familyMemberId} onChange={(e) => setFamilyMemberId(e.target.value)} className="vault-input">
              <option value="">Myself</option>
              {familyMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
        </div>
        <div><label className="vault-label">Note Content *</label><textarea rows={6} required value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write personal notes, diary entries, checklist items (never store passwords/PINs/OTPs)..." className="vault-input" /></div>
        <div><label className="vault-label">Tags</label><input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="family, checklist, important" className="vault-input" /></div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium"><input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} className="accent-teal-600" /> Pin this note</label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="vault-btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="vault-btn-primary">{saving ? 'Saving...' : 'Save Note'}</button>
        </div>
      </form>
    </ModalFrame>
  );
};

export const FolderModal: React.FC<{
  defaultDepartment?: string;
  isCustomCategory?: boolean;
  onClose: () => void;
  onSave: (data: Omit<Folder, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
}> = ({ defaultDepartment = 'documents', isCustomCategory = false, onClose, onSave }) => {
  const [name, setName] = useState('');
  const [department, setDepartment] = useState(defaultDepartment);
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [saving, setSaving] = useState(false);

  return (
    <ModalFrame title={isCustomCategory ? 'New Custom Category' : 'New Folder'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave({
              name: name.trim(),
              department,
              description: description.trim(),
              visibility,
              isCustomCategory,
            });
            onClose();
          } finally {
            setSaving(false);
          }
        }}
      >
        <div><label className="vault-label">Name *</label><input required value={name} onChange={(e) => setName(e.target.value)} placeholder={isCustomCategory ? 'e.g., PhD Applications' : 'e.g., 2026 Tax Proofs'} className="vault-input" /></div>
        <div>
          <label className="vault-label">Department</label>
          <select value={department} onChange={(e) => setDepartment(e.target.value)} className="vault-input">
            {DEPARTMENT_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="vault-label">Visibility</label>
          <select value={visibility === 'restricted' ? 'restricted' : 'private'} onChange={(e) => setVisibility(e.target.value as Visibility)} className="vault-input">
            <option value="private">Private (Owner only)</option>
            <option value="restricted">Restricted (Owner only — flagged)</option>
          </select>
        </div>
        <div><label className="vault-label">Description</label><input value={description} onChange={(e) => setDescription(e.target.value)} className="vault-input" /></div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="vault-btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="vault-btn-primary">{saving ? 'Creating...' : 'Create'}</button>
        </div>
      </form>
    </ModalFrame>
  );
};
