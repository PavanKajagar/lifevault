export type NavSection =
  | 'dashboard'
  | 'education'
  | 'identity'
  | 'family'
  | 'medical'
  | 'finance'
  | 'travel'
  | 'exams'
  | 'career'
  | 'photos'
  | 'handwritten'
  | 'property'
  | 'certificates'
  | 'documents'
  | 'notes'
  | 'reminders'
  | 'favourites'
  | 'archive'
  | 'settings';

export type Visibility = 'private' | 'shared' | 'restricted';

export type StorageProvider = 'firestore' | 'gdrive';

export type DepartmentKey =
  | 'documents'
  | 'education'
  | 'identity'
  | 'medical'
  | 'family'
  | 'travel'
  | 'exams'
  | 'finance'
  | 'career'
  | 'property'
  | 'photos'
  | 'handwritten'
  | 'certificates'
  | 'notes';

export interface UserSettings {
  ownerId: string;
  displayName?: string;
  email?: string;
  autoLockMinutes: number;
  maskSensitiveDefault: boolean;
  revealSeconds: number;
  theme: 'light' | 'dark' | 'system';
  storageQuotaBytes: number;
  preferredStorageProvider?: StorageProvider;
  updatedAt: string;
}

export interface FamilyMember {
  id: string;
  ownerId: string;
  name: string;
  relation: string;
  dateOfBirth?: string;
  bloodGroup?: string;
  email?: string;
  phone?: string;
  notes?: string;
  visibility: Visibility;
  sharedWithEmails?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  ownerId: string;
  name: string;
  department: string;
  parentFolderId?: string;
  familyMemberId?: string;
  visibility: Visibility;
  description?: string;
  isCustomCategory?: boolean;
  createdAt: string;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256?: string;
  department: string;
  category: string;
  subCategory?: string;
  familyMemberId?: string;
  folderId?: string;
  documentDate?: string;
  issueDate?: string;
  expiryDate?: string;
  followUpDate?: string;
  issuingAuthority?: string;
  sensitiveNumber?: string;
  isSensitive?: boolean;
  remarks?: string;
  tags?: string[];
  ocrText?: string;
  storageProvider?: StorageProvider;
  driveFileId?: string;
  driveBackFileId?: string;
  driveWebViewLink?: string;
  thumbnailDataUrl?: string;
  chunkCount: number;
  backFileName?: string;
  backMimeType?: string;
  backSizeBytes?: number;
  backChunkCount?: number;
  version: number;
  isFavourite: boolean;
  isArchived: boolean;
  isTrashed: boolean;
  trashedAt?: string;
  visibility: Visibility;
  sharedWithEmails?: string[];
  sharedWithEditorEmails?: string[];
  hospitalOrLab?: string;
  doctorName?: string;
  companyName?: string;
  vehicleNumber?: string;
  academicYear?: string;
  linkedEventId?: string;
  lastAccessedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersion {
  id: string;
  ownerId: string;
  docId: string;
  versionNumber: number;
  fileName: string;
  mimeType?: string;
  sizeBytes: number;
  sha256?: string;
  note?: string;
  createdAt: string;
}

export type TravelBookingStatus = 'upcoming' | 'confirmed' | 'completed' | 'cancelled' | 'refunded';

export interface TravelBooking {
  id: string;
  ownerId: string;
  mode: 'train' | 'flight' | 'bus' | 'other';
  title: string;
  bookingRef?: string;
  carrierName?: string;
  carrierNumber?: string;
  origin?: string;
  destination?: string;
  departureDate: string;
  arrivalDate?: string;
  coachOrSeat?: string;
  passengers?: string;
  baggage?: string;
  status?: TravelBookingStatus;
  cancellationInfo?: string;
  refundDetails?: string;
  notes?: string;
  familyMemberId?: string;
  linkedDocId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExamRecord {
  id: string;
  ownerId: string;
  category: string;
  title: string;
  conductingBody?: string;
  examDate?: string;
  hallTicketDate?: string;
  registrationNumber?: string;
  center?: string;
  feePaid?: string;
  status: 'upcoming' | 'appeared' | 'result_out' | 'selected' | 'archived';
  notes?: string;
  familyMemberId?: string;
  linkedDocIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  id: string;
  ownerId: string;
  title: string;
  type: 'expiry' | 'medical' | 'exam' | 'travel' | 'finance' | 'vehicle' | 'custom';
  dueDate: string;
  remindAt?: string;
  status: 'upcoming' | 'completed' | 'dismissed';
  priority: 'low' | 'medium' | 'high';
  notes?: string;
  familyMemberId?: string;
  department?: string;
  linkedDocId?: string;
  linkedEventId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PersonalNote {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  folder?: string;
  category?: string;
  tags?: string[];
  familyMemberId?: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  action: string;
  targetType: string;
  targetTitle: string;
  department?: string;
  details?: string;
  createdAt: string;
}

export interface Capabilities {
  ocr: string;
  aiClassifier: string;
  geminiConfigured: boolean;
  scheduledCloudBackupConfigured: boolean;
  livePnrApiConfigured: boolean;
  signedDownloadLinksReady: boolean;
  storageEngine: string;
  maxFileSizeBytes: number;
  driveMaxFileSizeBytes?: number;
}
