import { getIdTokenOrNull } from '../firebase';

export interface ClassificationSuggestion {
  provider: string;
  department: string;
  category: string;
  subCategory?: string;
  title: string;
  isSensitive: boolean;
  documentDate?: string;
  expiryDate?: string;
  issuingAuthority?: string;
  confidence?: number;
}

function clientFallbackClassify(fileName: string, ocrText: string): ClassificationSuggestion {
  const t = `${fileName} ${ocrText}`.toLowerCase();
  const map: Array<{ re: RegExp; department: string; category: string; title: string; isSensitive?: boolean }> = [
    { re: /aadhaar|aadhar|uidai/, department: 'identity', category: 'Aadhaar Card', title: 'Aadhaar Card', isSensitive: true },
    { re: /\bpan\b|permanent account/, department: 'identity', category: 'PAN Card', title: 'PAN Card', isSensitive: true },
    { re: /voter|epic/, department: 'identity', category: 'Voter ID', title: 'Voter ID', isSensitive: true },
    { re: /driving|licence|\bdl\b/, department: 'identity', category: 'Driving Licence', title: 'Driving Licence', isSensitive: true },
    { re: /passport/, department: 'identity', category: 'Passport', title: 'Passport', isSensitive: true },
    { re: /sslc|10th/, department: 'education', category: 'School Education', title: '10th / SSLC Marks Card' },
    { re: /puc|12th|11th/, department: 'education', category: 'Pre-University Education', title: '12th / PUC Certificate' },
    { re: /degree|semester|b\.?e|b\.?tech|b\.?sc|b\.?com/, department: 'education', category: 'Undergraduate Education', title: 'Undergraduate Record' },
    { re: /m\.?tech|m\.?sc|mba|postgraduate/, department: 'education', category: 'Postgraduate Education', title: 'Postgraduate Record' },
    { re: /irctc|pnr|train/, department: 'travel', category: 'Train Travel', title: 'Train Ticket' },
    { re: /flight|boarding|indigo|airline/, department: 'travel', category: 'Flight Travel', title: 'Flight Ticket' },
    { re: /ksrtc|bus|redbus/, department: 'travel', category: 'Bus Travel', title: 'Bus Ticket' },
    { re: /hall.?ticket|admit.?card|upsc|rbi|nabard|kpsc/, department: 'exams', category: 'Examination Hall Ticket', title: 'Examination Hall Ticket' },
    { re: /blood|cbc|thyroid|mri|x-?ray|ecg|prescription|hospital|lab/, department: 'medical', category: 'Blood Test Reports', title: 'Medical Report' },
    { re: /itr|form.?16|bank|statement|fd|insurance|lic/, department: 'finance', category: 'Bank Statements', title: 'Financial Record' },
    { re: /resume|cv|offer|salary|payslip|experience/, department: 'career', category: 'Resume / CV Versions', title: 'Career Document' },
    { re: /sale.?deed|khata|rental|electricity|water/, department: 'property', category: 'Property: Sale Deeds', title: 'Property Record' },
    { re: /rc|pollution|vehicle/, department: 'property', category: 'Vehicle: Registration Certificate (RC)', title: 'Vehicle Document' },
    { re: /signature/, department: 'photos', category: 'Scanned Signatures', title: 'Signature Image' },
    { re: /handwritten|diary|note/, department: 'photos', category: 'Handwritten Notes', title: 'Handwritten Note' },
  ];
  const hit = map.find((m) => m.re.test(t));
  return {
    provider: 'local-heuristics',
    department: hit?.department || 'documents',
    category: hit?.category || 'General Document',
    title: hit?.title || fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Document',
    isSensitive: Boolean(hit?.isSensitive),
    confidence: hit ? 0.72 : 0.3,
  };
}

export async function classifyDocument(params: {
  fileName: string;
  mimeType: string;
  ocrText: string;
}): Promise<ClassificationSuggestion> {
  if (!window.location.hostname.endsWith('.github.io')) {
    const token = await getIdTokenOrNull();
    if (token) {
      try {
        const res = await fetch('/api/ai/classify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(params),
        });
        if (res.ok) {
          return (await res.json()) as ClassificationSuggestion;
        }
      } catch {
        // Fallback below
      }
    }
  }
  return clientFallbackClassify(params.fileName, params.ocrText);
}
