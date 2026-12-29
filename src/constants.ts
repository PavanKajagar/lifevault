import type { NavSection } from './types';

export const APP_NAME = 'MY DIGITAL LIFE VAULT';
export const APP_TAGLINE = 'Everything Important in Your Life. One Secure Place.';

export interface NavItem {
  id: NavSection;
  label: string;
  shortLabel?: string;
  icon: string;
  group: 'main';
}

// Exact 16-item left navigation menu
export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: 'LayoutDashboard', group: 'main' },
  { id: 'education', label: 'My Education', shortLabel: 'Education', icon: 'GraduationCap', group: 'main' },
  { id: 'identity', label: 'Identity & Personal Documents', shortLabel: 'Identity', icon: 'ShieldCheck', group: 'main' },
  { id: 'family', label: 'Family Documents', shortLabel: 'Family', icon: 'Users', group: 'main' },
  { id: 'medical', label: 'Medical Records', shortLabel: 'Medical', icon: 'HeartPulse', group: 'main' },
  { id: 'finance', label: 'Financial & Banking Documents', shortLabel: 'Finance', icon: 'Landmark', group: 'main' },
  { id: 'travel', label: 'Travel & Bookings', shortLabel: 'Travel', icon: 'Plane', group: 'main' },
  { id: 'exams', label: 'Examination Centre', shortLabel: 'Exams', icon: 'BookOpenCheck', group: 'main' },
  { id: 'career', label: 'Professional & Career', shortLabel: 'Career', icon: 'Briefcase', group: 'main' },
  { id: 'photos', label: 'Photos, Signatures & Media', shortLabel: 'Media', icon: 'Image', group: 'main' },
  { id: 'handwritten', label: 'Handwritten Notes', shortLabel: 'Notes', icon: 'PenTool', group: 'main' },
  { id: 'property', label: 'Property & Legal Documents', shortLabel: 'Property', icon: 'Home', group: 'main' },
  { id: 'certificates', label: 'Important Certificates', shortLabel: 'Certificates', icon: 'Award', group: 'main' },
  { id: 'documents', label: 'Other Documents', shortLabel: 'Other', icon: 'FolderOpen', group: 'main' },
  { id: 'archive', label: 'Archive', shortLabel: 'Archive', icon: 'Archive', group: 'main' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: 'Settings', group: 'main' },
];

export interface QuickCardDef {
  id: NavSection;
  label: string;
  subtitle: string;
  icon: string;
  filterDepartment?: string;
  accent: string;
}

export const DASHBOARD_QUICK_CARDS: QuickCardDef[] = [
  { id: 'education', label: 'My Education', subtitle: '10th, PUC, UG, PG & certs', icon: 'GraduationCap', filterDepartment: 'education', accent: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300' },
  { id: 'identity', label: 'Identity & Personal', subtitle: 'Aadhaar, PAN, Passport', icon: 'ShieldCheck', filterDepartment: 'identity', accent: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300' },
  { id: 'family', label: 'Family Documents', subtitle: 'Profiles & role sharing', icon: 'Users', filterDepartment: 'family', accent: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  { id: 'medical', label: 'Medical Records', subtitle: 'Reports, Rx & timeline', icon: 'HeartPulse', filterDepartment: 'medical', accent: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' },
  { id: 'finance', label: 'Financial & Banking', subtitle: 'Banks, ITR, policies', icon: 'Landmark', filterDepartment: 'finance', accent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  { id: 'travel', label: 'Travel & Bookings', subtitle: 'Train, flight, bus & stays', icon: 'Plane', filterDepartment: 'travel', accent: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300' },
  { id: 'exams', label: 'Examination Centre', subtitle: 'Hall tickets, results & ranks', icon: 'BookOpenCheck', filterDepartment: 'exams', accent: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' },
  { id: 'career', label: 'Professional & Career', subtitle: 'Resumes, offers & slips', icon: 'Briefcase', filterDepartment: 'career', accent: 'bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300' },
  { id: 'photos', label: 'Photos & Media', subtitle: 'Photos, signs & videos', icon: 'Image', filterDepartment: 'photos', accent: 'bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-900/30 dark:text-fuchsia-300' },
  { id: 'handwritten', label: 'Handwritten Notes', subtitle: 'Scans, subjects & OCR', icon: 'PenTool', filterDepartment: 'handwritten', accent: 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' },
  { id: 'property', label: 'Property & Legal', subtitle: 'Deeds, RC & agreements', icon: 'Home', filterDepartment: 'property', accent: 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' },
  { id: 'certificates', label: 'Important Certificates', subtitle: 'Awards, training & skills', icon: 'Award', filterDepartment: 'certificates', accent: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
];

export const EDUCATION_TREE: Record<string, string[]> = {
  'School Education': [
    '10th Standard Marks Card',
    'SSLC Certificate',
    'Transfer Certificate',
    'Study Certificate',
    'Conduct Certificate',
    'School Identity Card',
    'School Photographs',
    'Other School Documents',
  ],
  'Pre-University Education': [
    '1st PUC Marks Card',
    '2nd PUC Marks Card',
    'PUC Certificate',
    'Transfer Certificate',
    'Migration Certificate',
    'Other PUC Documents',
  ],
  'Undergraduate Education': [
    'Degree Certificates',
    'Semester-wise Marks Cards',
    'Consolidated Marks Card',
    'Provisional Certificate',
    'Internship Certificates',
    'Project Reports',
    'University Identity Card',
    'Industrial Visit Certificates',
    'Other UG Documents',
  ],
  'Postgraduate Education': [
    'PG Admission Documents',
    'Semester-wise Marks Cards',
    'Consolidated Marks Card',
    'Degree Certificate',
    'Provisional Certificate',
    'Internship Documents',
    'Project Reports',
    'Dissertation',
    'University Identity Card',
    'Research Papers',
    'Other PG Documents',
  ],
  'Additional Qualifications': [
    'Online Course Certificates',
    'Government Training Certificates',
    'Skill Development Certificates',
    'Workshop Certificates',
    'Seminar Certificates',
    'Competition Certificates',
    'Other Achievements',
  ],
};

export const IDENTITY_CATEGORIES = [
  'Aadhaar Card',
  'PAN Card',
  'Driving Licence',
  'Passport',
  'Voter ID',
  'Ration Card',
  'Birth Certificate',
  'Caste Certificate',
  'Income Certificate',
  'Residence Certificate',
  'Domicile Certificate',
  'EWS Certificate',
  'Passport-size Photographs',
  'Digital Signature',
  'Scanned Handwritten Signature',
  'Other Identity Documents',
];

export const MEDICAL_CATEGORIES = [
  'Blood Test Reports',
  'Complete Blood Count (CBC)',
  'Lipid Profile',
  'Thyroid Reports',
  'Diabetes Reports',
  'Urine Test Reports',
  'Scanning Reports',
  'X-ray Reports',
  'MRI Reports',
  'CT Scan Reports',
  'Ultrasound Reports',
  'ECG Reports',
  'Hospital Discharge Summaries',
  'Doctor Prescriptions',
  'Medical Bills',
  'Vaccination Certificates',
  'Health Insurance Documents',
  'Surgery Records',
  'Dental Records',
  'Eye Examination Records',
  'Other Medical Documents',
];

export const TRAVEL_MODES = [
  { id: 'train', label: 'Train Travel', desc: 'IRCTC tickets, PNR, cancellations & refunds' },
  { id: 'bus', label: 'Bus Travel', desc: 'KSRTC & private bus tickets & operators' },
  { id: 'flight', label: 'Flight Travel', desc: 'Flight tickets, boarding passes & itineraries' },
  { id: 'other', label: 'Other Travel', desc: 'Hotels, resorts, tours, visas & rentals' },
] as const;

export const EXAM_CATEGORIES = [
  'Competitive Examinations',
  'Government Examinations',
  'University Examinations',
  'Semester Examinations',
  'Entrance Examinations',
  'Recruitment Examinations',
  'Certification Examinations',
];

export const EXAM_DOC_TYPES = [
  'Examination Application Form',
  'Registration Confirmation',
  'Hall Ticket / Admit Card',
  'Examination Schedule',
  'Examination Fee Receipt',
  'Answer Key',
  'Result',
  'Scorecard',
  'Rank Card',
  'Interview Call Letter',
  'Document Verification Letter',
  'Syllabus PDF',
  'Previous Question Papers',
];

export const FINANCE_CATEGORIES = [
  'Bank Passbooks',
  'Bank Statements',
  'Cheque-related Documents',
  'Fixed Deposit Receipts',
  'Recurring Deposit Records',
  'Loan Documents',
  'Insurance Policies',
  'LIC Documents',
  'Tax Documents',
  'Income Tax Returns',
  'Form 16',
  'Investment Statements',
  'Mutual Fund Statements',
  'Demat Statements',
  'Financial Receipts',
  'Other Financial Records',
];

export const CAREER_CATEGORIES = [
  'Resume',
  'CV',
  'Cover Letters',
  'Internship Certificates',
  'Experience Letters',
  'Offer Letters',
  'Appointment Letters',
  'Relieving Letters',
  'Salary Slips',
  'Professional Certificates',
  'Training Documents',
  'Interview Call Letters',
  'Job Application Records',
];

export const PROPERTY_CATEGORIES = [
  'Property Records',
  'Sale Deeds',
  'Rental Agreements',
  'Land Documents',
  'Property Tax Receipts',
  'Khata Documents',
  'Legal Agreements',
  'Court-related Documents',
  'Utility Bills',
  'Important Receipts',
];

export const VEHICLE_CATEGORIES = [
  'Vehicle RC',
  'Vehicle Insurance',
  'Driving-related Documents',
  'Pollution Certificate (PUC)',
  'Service Records',
  'Road Tax Receipts',
];

export const PHOTOS_CATEGORIES = [
  'Personal Photographs',
  'Family Photographs',
  'Passport-size Photos',
  'Signature Images',
  'Handwriting Samples',
  'Scanned Handwritten Notes',
  'Important Screenshots',
  'Certificates as Images',
  'Videos & Clips',
  'Other Personal Media',
];

export const HANDWRITTEN_CATEGORIES = [
  'Subject Notes',
  'Exam Preparation Notes',
  'Lecture & Class Notes',
  'Study Material Scans',
  'Personal Diary Pages',
  'Important Handwritten Records',
  'Notebooks',
  'Quick Sketches & Diagrams',
];

export const CERTIFICATES_CATEGORIES = [
  'Birth Certificate',
  'Marriage Certificate',
  'Caste & Income Certificates',
  'Online Course Certificates',
  'Government Training Certificates',
  'Skill Development Certificates',
  'Workshop & Seminar Certificates',
  'Competition & Award Certificates',
  'Sports & Cultural Certificates',
  'Participation Certificates',
  'Other Important Certificates',
];

export const PERSONAL_CATEGORIES = [
  'Marriage Certificates',
  'Family Event Records',
  'Important Agreements',
  'Membership Cards',
  'Subscription Records',
  'Utility Bills',
  'Receipts & Invoices',
  'Warranty Cards',
  'Product Purchase Bills',
  'Important Correspondence',
  'Other Personal Records',
];

export const FAMILY_RELATIONS = [
  'Myself',
  'Father',
  'Mother',
  'Spouse',
  'Brother',
  'Sister',
  'Child',
  'Grandparent',
  'Other Family Member',
];

export const FAMILY_PROFILE_FOLDERS = [
  { id: 'identity', label: 'Identity Documents', dept: 'identity' },
  { id: 'education', label: 'Educational Certificates', dept: 'education' },
  { id: 'medical', label: 'Medical Reports', dept: 'medical' },
  { id: 'prescriptions', label: 'Prescriptions', dept: 'medical' },
  { id: 'insurance', label: 'Insurance Documents', dept: 'finance' },
  { id: 'finance', label: 'Bank-related Records', dept: 'finance' },
  { id: 'photos', label: 'Photographs', dept: 'photos' },
  { id: 'travel', label: 'Travel Documents', dept: 'travel' },
  { id: 'certificates', label: 'Important Certificates', dept: 'certificates' },
  { id: 'other', label: 'Other Important Records', dept: 'documents' },
];

export const DEPARTMENT_OPTIONS = [
  { id: 'education', label: 'My Education' },
  { id: 'identity', label: 'Identity & Personal Documents' },
  { id: 'medical', label: 'Medical Records' },
  { id: 'finance', label: 'Financial & Banking Documents' },
  { id: 'travel', label: 'Travel & Bookings' },
  { id: 'exams', label: 'Examination Centre' },
  { id: 'career', label: 'Professional & Career' },
  { id: 'photos', label: 'Photos, Signatures & Media' },
  { id: 'handwritten', label: 'Handwritten Notes' },
  { id: 'property', label: 'Property & Legal Documents' },
  { id: 'certificates', label: 'Important Certificates' },
  { id: 'notes', label: 'Personal Notes & Bills' },
  { id: 'documents', label: 'Other Documents' },
];

export function getCategoriesForDepartment(dept: string): string[] {
  switch (dept) {
    case 'education':
      return Object.keys(EDUCATION_TREE);
    case 'identity':
      return IDENTITY_CATEGORIES;
    case 'medical':
      return MEDICAL_CATEGORIES;
    case 'travel':
      return ['Train Travel', 'Bus Travel', 'Flight Travel', 'Other Travel'];
    case 'exams':
      return EXAM_DOC_TYPES;
    case 'finance':
      return FINANCE_CATEGORIES;
    case 'career':
      return CAREER_CATEGORIES;
    case 'property':
      return [...PROPERTY_CATEGORIES.map((c) => `Property: ${c}`), ...VEHICLE_CATEGORIES.map((c) => `Vehicle: ${c}`)];
    case 'photos':
      return PHOTOS_CATEGORIES;
    case 'handwritten':
      return HANDWRITTEN_CATEGORIES;
    case 'certificates':
      return CERTIFICATES_CATEGORIES;
    case 'notes':
      return PERSONAL_CATEGORIES;
    default:
      return ['General Document', 'Important Record', 'Receipt / Invoice', 'Warranty Card', 'Other'];
  }
}

// Configurable scalable storage constants (NO arbitrary 500 MB cap!)
export const DEFAULT_VAULT_QUOTA_BYTES = 100 * 1024 * 1024 * 1024; // 100 GB default display budget (adjustable up to 5 TB+)
export const FIRESTORE_FREE_TIER_BYTES = 1 * 1024 * 1024 * 1024; // 1 GiB real Firestore free-tier database limit
export const MAX_VAULT_DB_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB per file in private chunked Vault DB (52 chunks × 500 KB)
export const MAX_GDRIVE_FILE_SIZE_BYTES = 100 * 1024 * 1024 * 1024; // 100 GB per file via Google Drive resumable upload
export const MAX_FILE_SIZE_BYTES = MAX_VAULT_DB_FILE_SIZE_BYTES; // Backward-compat alias for Vault DB engine
export const CHUNK_RAW_BYTES = 500 * 1024; // 500 KB binary -> ~667 KB base64 (< 1 MiB Firestore doc limit)

export const STORAGE_QUOTA_PRESETS = [
  { label: '1 GB (Free Database Tier)', bytes: 1 * 1024 * 1024 * 1024 },
  { label: '10 GB', bytes: 10 * 1024 * 1024 * 1024 },
  { label: '15 GB (Google Drive Standard)', bytes: 15 * 1024 * 1024 * 1024 },
  { label: '50 GB', bytes: 50 * 1024 * 1024 * 1024 },
  { label: '100 GB (Default Vault Budget)', bytes: 100 * 1024 * 1024 * 1024 },
  { label: '200 GB (Google One Plan)', bytes: 200 * 1024 * 1024 * 1024 },
  { label: '500 GB', bytes: 500 * 1024 * 1024 * 1024 },
  { label: '1 TB', bytes: 1024 * 1024 * 1024 * 1024 },
  { label: '2 TB (Google One Premium)', bytes: 2 * 1024 * 1024 * 1024 * 1024 },
  { label: '5 TB (5,000 GB Pro Plan)', bytes: 5 * 1024 * 1024 * 1024 * 1024 },
];

export function containsProhibitedFinancialSecret(text: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return /\b(cvv|cvc|atm\s*pin|mpin|tpin|netbanking\s*password|internet\s*banking\s*password|otp\s*[:=]|card\s*pin)\b/.test(lower);
}
