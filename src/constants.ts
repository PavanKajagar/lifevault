import type { NavSection } from './types';

export interface NavItem {
  id: NavSection;
  label: string;
  shortLabel?: string;
  icon: string;
  group: 'core' | 'departments' | 'system';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: 'LayoutDashboard', group: 'core' },
  { id: 'documents', label: 'My Documents', shortLabel: 'Files', icon: 'FolderOpen', group: 'core' },
  { id: 'education', label: 'Education', icon: 'GraduationCap', group: 'departments' },
  { id: 'identity', label: 'Identity & Government IDs', shortLabel: 'Identity', icon: 'ShieldCheck', group: 'departments' },
  { id: 'medical', label: 'Medical & Health', shortLabel: 'Medical', icon: 'HeartPulse', group: 'departments' },
  { id: 'family', label: 'Family', icon: 'Users', group: 'departments' },
  { id: 'travel', label: 'Travel', icon: 'Plane', group: 'departments' },
  { id: 'exams', label: 'Examinations', shortLabel: 'Exams', icon: 'BookOpenCheck', group: 'departments' },
  { id: 'finance', label: 'Finance', icon: 'Landmark', group: 'departments' },
  { id: 'career', label: 'Career & Employment', shortLabel: 'Career', icon: 'Briefcase', group: 'departments' },
  { id: 'property', label: 'Property & Vehicles', shortLabel: 'Property', icon: 'Home', group: 'departments' },
  { id: 'photos', label: 'Photos & Handwriting', shortLabel: 'Photos', icon: 'Image', group: 'departments' },
  { id: 'notes', label: 'Notes & Personal Records', shortLabel: 'Notes', icon: 'StickyNote', group: 'departments' },
  { id: 'reminders', label: 'Reminders & Calendar', shortLabel: 'Reminders', icon: 'Bell', group: 'system' },
  { id: 'favourites', label: 'Favourites', icon: 'Star', group: 'system' },
  { id: 'archive', label: 'Archive', icon: 'Archive', group: 'system' },
  { id: 'settings', label: 'Settings & Security', shortLabel: 'Settings', icon: 'Settings', group: 'system' },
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
  { id: 'identity', label: 'My Identity', subtitle: 'Aadhaar, PAN, Passport', icon: 'ShieldCheck', filterDepartment: 'identity', accent: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300' },
  { id: 'documents', label: 'My Personal Documents', subtitle: 'All vault records', icon: 'FolderOpen', filterDepartment: 'documents', accent: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  { id: 'medical', label: 'My Medical Records', subtitle: 'Reports, Rx & timeline', icon: 'HeartPulse', filterDepartment: 'medical', accent: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' },
  { id: 'family', label: 'My Family', subtitle: 'Profiles & sharing', icon: 'Users', filterDepartment: 'family', accent: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  { id: 'travel', label: 'My Travel', subtitle: 'Train, flight, bus & stays', icon: 'Plane', filterDepartment: 'travel', accent: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300' },
  { id: 'finance', label: 'My Financial Records', subtitle: 'Banks, ITR, policies', icon: 'Landmark', filterDepartment: 'finance', accent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  { id: 'career', label: 'My Employment & Career', subtitle: 'Resumes, offers & slips', icon: 'Briefcase', filterDepartment: 'career', accent: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' },
  { id: 'property', label: 'My Property & Assets', subtitle: 'Deeds, khata & vehicles', icon: 'Home', filterDepartment: 'property', accent: 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' },
  { id: 'notes', label: 'My Important Notes', subtitle: 'Diary, bills & records', icon: 'StickyNote', filterDepartment: 'notes', accent: 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' },
  { id: 'photos', label: 'My Photos & Memories', subtitle: 'Photos, signs & handwriting', icon: 'Image', filterDepartment: 'photos', accent: 'bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-900/30 dark:text-fuchsia-300' },
  { id: 'identity', label: 'My Government Documents', subtitle: 'Issued certificates & IDs', icon: 'FileBadge2', filterDepartment: 'identity', accent: 'bg-navy-900/10 text-navy-800 dark:bg-teal-900/30 dark:text-teal-200' },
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
  ],
  'Pre-University Education': [
    '11th Standard Records',
    '12th Standard Marks Card',
    'PUC Certificate',
    'Transfer Certificate',
    'Migration Certificate',
  ],
  'Undergraduate Education': [
    'Semester Marks Cards',
    'Consolidated Marks Card',
    'Degree Certificate',
    'Provisional Degree Certificate',
    'Internship Certificates',
    'Project Reports',
    'Industrial Visit Certificates',
    'Workshop Certificates',
    'Achievement Certificates',
  ],
  'Postgraduate Education': [
    'Semester Marks Cards',
    'Examination Hall Tickets',
    'Attendance Records',
    'Internal Assessment Records',
    'Final Degree Certificate',
    'Project Reports',
    'Internship Documents',
    'Research Papers',
    'Seminar Certificates',
    'Placement Documents',
  ],
  'Additional Education': [
    'Competitive Examination Certificates',
    'RBI / NABARD / UPSC / KPSC Records',
    'Online Course Certificates',
    'Skill Development Certificates',
    'Professional Training Certificates',
    'Workshop & Webinar Certificates',
  ],
};

export const IDENTITY_CATEGORIES = [
  'Aadhaar Card',
  'PAN Card',
  'Voter ID',
  'Driving Licence',
  'Passport',
  'Ration Card',
  'Birth Certificate',
  'Caste Certificate',
  'Income Certificate',
  'Residence Certificate',
  'Domicile Certificate',
  'EWS Certificate',
  'Passport-size Photographs',
  'Signature Images',
  'Handwriting Samples',
  'Digital Identity Cards',
  'Other Government Document',
];

export const MEDICAL_CATEGORIES = [
  'Blood Test Reports',
  'Complete Blood Count (CBC)',
  'Thyroid Reports',
  'Diabetes Reports',
  'Lipid Profile',
  'Liver Function Tests',
  'Kidney Function Tests',
  'X-ray Reports',
  'MRI Reports',
  'CT Scan Reports',
  'Ultrasound Reports',
  'ECG & Cardiac Reports',
  'Hospital Discharge Summaries',
  'Doctor Prescriptions',
  'Medicine Records',
  'Vaccination Certificates',
  'Medical Insurance Documents',
  'Surgery Records',
  'Dental Records',
  'Eye Examination Records',
  'Health Check-up Reports',
  'Emergency Medical Information',
];

export const TRAVEL_MODES = [
  { id: 'train', label: 'Train Travel', desc: 'IRCTC tickets, PNR, coach & seat' },
  { id: 'flight', label: 'Flight Travel', desc: 'Tickets, boarding passes & baggage' },
  { id: 'bus', label: 'Bus Travel', desc: 'KSRTC & private bus tickets' },
  { id: 'other', label: 'Other Travel', desc: 'Hotels, visas, tours & rentals' },
] as const;

export const EXAM_CATEGORIES = [
  'University Examinations',
  'Semester Examinations',
  'Internal Assessments',
  'Competitive Examinations',
  'Government Examinations',
  'Entrance Examinations',
  'Recruitment Examinations',
  'Online Examinations',
];

export const EXAM_DOC_TYPES = [
  'Examination Hall Ticket',
  'Admit Card',
  'Application Form',
  'Application Confirmation Receipt',
  'Fee Payment Receipt',
  'Examination Schedule',
  'Syllabus PDF',
  'Previous Question Papers',
  'Answer Key',
  'Result',
  'Rank Card',
  'Interview Call Letter',
  'Selection Letter',
];

export const FINANCE_CATEGORIES = [
  'Bank Passbooks',
  'Bank Statements',
  'Fixed Deposit Receipts',
  'Recurring Deposit Records',
  'Loan Documents',
  'EMI Schedules',
  'Credit Card Statements',
  'Insurance Policies',
  'Life Insurance',
  'Health Insurance',
  'Tax Documents',
  'Income Tax Returns',
  'Form 16',
  'Investment Statements',
  'Mutual Fund Statements',
  'Demat Account Statements',
  'Property Financial Records',
  'Payment Receipts',
];

export const CAREER_CATEGORIES = [
  'Resume / CV Versions',
  'Cover Letters',
  'Educational Qualifications',
  'Internship Certificates',
  'Experience Certificates',
  'Offer Letters',
  'Appointment Letters',
  'Relieving Letters',
  'Salary Slips',
  'Promotion Letters',
  'Performance Certificates',
  'Job Application Records',
  'Interview Call Letters',
  'Professional Photographs',
  'Training Certificates',
];

export const PROPERTY_CATEGORIES = [
  'Sale Deeds',
  'Rental Agreements',
  'Land Records',
  'Property Tax Receipts',
  'Khata Documents',
  'Building Plans',
  'Electricity Bills',
  'Water Bills',
  'Ownership Documents',
];

export const VEHICLE_CATEGORIES = [
  'Registration Certificate (RC)',
  'Driving Licence',
  'Vehicle Insurance',
  'Pollution Certificate (PUC)',
  'Service Records',
  'Road Tax Receipts',
  'Vehicle Photographs',
];

export const PHOTOS_CATEGORIES = [
  'Passport-size Photographs',
  'Profile Photographs',
  'Family Photographs',
  'Scanned Signatures',
  'Handwritten Notes',
  'Handwritten Study Material',
  'Personal Diary Pages',
  'Important Handwritten Documents',
  'Scanned Notebooks',
  'Important Personal Records',
];

export const PERSONAL_CATEGORIES = [
  'Marriage Certificates',
  'Birth Certificates',
  'Family Event Records',
  'Important Agreements',
  'Membership Cards',
  'Subscription Records',
  'Utility Bills',
  'Electricity Bills',
  'Gas Bills',
  'Water Bills',
  'Receipts & Invoices',
  'Warranty Cards',
  'Product Purchase Bills',
  'Important Correspondence',
  'Personal Diary',
  'Other Important Records',
];

export const FAMILY_RELATIONS = [
  'Myself',
  'Mother',
  'Father',
  'Brother',
  'Sister',
  'Spouse',
  'Child',
  'Grandparent',
  'Other Family Member',
];

export const FAMILY_PROFILE_FOLDERS = [
  { id: 'personal', label: 'Personal Information', dept: 'notes' },
  { id: 'identity', label: 'Identity Documents', dept: 'identity' },
  { id: 'education', label: 'Education Records', dept: 'education' },
  { id: 'medical', label: 'Medical Records', dept: 'medical' },
  { id: 'photos', label: 'Photographs', dept: 'photos' },
  { id: 'travel', label: 'Travel Records', dept: 'travel' },
  { id: 'finance', label: 'Financial Records', dept: 'finance' },
  { id: 'insurance', label: 'Insurance Documents', dept: 'finance' },
  { id: 'property', label: 'Property Documents', dept: 'property' },
  { id: 'certificates', label: 'Important Certificates', dept: 'education' },
  { id: 'notes', label: 'Personal Notes', dept: 'notes' },
  { id: 'other', label: 'Other Documents', dept: 'documents' },
];

export const DEPARTMENT_OPTIONS = [
  { id: 'documents', label: 'My Documents' },
  { id: 'education', label: 'Education' },
  { id: 'identity', label: 'Identity & Government IDs' },
  { id: 'medical', label: 'Medical & Health' },
  { id: 'travel', label: 'Travel' },
  { id: 'exams', label: 'Examinations' },
  { id: 'finance', label: 'Finance' },
  { id: 'career', label: 'Career & Employment' },
  { id: 'property', label: 'Property & Vehicles' },
  { id: 'photos', label: 'Photos & Handwriting' },
  { id: 'notes', label: 'Notes & Personal Records' },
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
      return ['Train Travel', 'Flight Travel', 'Bus Travel', 'Other Travel'];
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
    case 'notes':
      return PERSONAL_CATEGORIES;
    default:
      return ['General Document', 'Certificate', 'Receipt / Invoice', 'Personal Record', 'Other'];
  }
}

export const DEFAULT_VAULT_QUOTA_BYTES = 500 * 1024 * 1024; // 500 MB soft vault quota display
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per document (lossless chunked storage)
export const CHUNK_RAW_BYTES = 500 * 1024; // 500 KB binary -> ~667 KB base64 (< 1 MiB Firestore limit)

export function containsProhibitedFinancialSecret(text: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return /\b(cvv|cvc|atm\s*pin|mpin|tpin|netbanking\s*password|internet\s*banking\s*password|otp\s*[:=]|card\s*pin)\b/.test(lower);
}
