import type { RecordKind } from '../types/records';
import { normalizeLabel } from '../utils/text';

interface KindLabels {
  /** The field whose label marks one record of this kind. */
  anchor: string;
  /** Labels that can only mean this field. */
  fields: Record<string, string[]>;
  /** Generic labels, used only where the kind is already certain. */
  generic: Record<string, string[]>;
  /** Labels that belong to this kind but have no column in the CSV schema. */
  unmapped: string[];
}

/**
 * Visible Arabic labels, matched exactly. To support another wording, add it here.
 *
 * SEEN: in the Ministry's remote litigation manual, https://moj.gov.sa/Documents/ManualForRemoteLitigation.pdf
 * (pages 5 and 6). All others are standard court terms that still have to be confirmed on
 * a live page. A wrong guess here means a field is not found, never a wrong value.
 */
export const LABELS: Record<RecordKind, KindLabels> = {
  cases: {
    anchor: 'caseNumber',
    fields: {
      caseNumber: ['رقم القضية' /* SEEN */],
      caseTitle: ['عنوان القضية', 'عنوان الدعوى'],
      caseType: ['نوع القضية' /* SEEN */],
      caseDate: ['تاريخ القضية' /* SEEN */],
      plaintiff: ['المدعي', 'المدعون', 'اسم المدعي'],
      defendant: ['المدعى عليه', 'المدعى عليهم', 'اسم المدعى عليه'],
      clientName: ['اسم الموكل', 'الموكل'],
      clientRole: ['صفة الموكل'],
      // Can be the lawyer's own capacity ("ممثل"), so it is kept apart from the client's role.
      capacity: ['الصفة' /* SEEN */],
      court: ['المحكمة' /* SEEN */, 'اسم المحكمة'],
      courtDegree: ['درجة التقاضي', 'درجة المحكمة'],
      circuitNumber: ['الدائرة' /* SEEN */, 'رقم الدائرة', 'اسم الدائرة', 'الدائرة القضائية'],
      caseStatus: ['حالة القضية', 'حالة الدعوى'],
      judgmentResult: ['منطوق الحكم', 'نص الحكم', 'نتيجة الحكم'],
      description: ['موضوع الدعوى', 'موضوع القضية', 'وصف القضية', 'وصف الدعوى'],
    },
    generic: { caseStatus: ['الحالة'] },
    unmapped: ['تصنيف القضية'],
  },
  sessions: {
    anchor: 'sessionDate',
    fields: {
      sessionDate: ['تاريخ الجلسة', 'موعد الجلسة'],
      sessionTime: ['وقت الجلسة'],
      sessionStatus: ['حالة الجلسة'],
      sessionType: ['نوع الجلسة'],
      sessionMinutes: ['محضر الجلسة', 'ضبط الجلسة'],
    },
    generic: { sessionDate: ['التاريخ'], sessionTime: ['الوقت'], sessionStatus: ['الحالة'], sessionType: ['النوع'] },
    unmapped: ['طريقة انعقاد الجلسة' /* SEEN */],
  },
  documents: {
    anchor: 'documentName',
    fields: {
      documentName: ['اسم المستند', 'اسم المرفق', 'اسم الملف', 'اسم الوثيقة'],
      documentType: ['نوع المستند', 'نوع المرفق', 'نوع الملف', 'نوع الوثيقة'],
      documentUrl: ['رابط المستند'],
    },
    generic: { documentType: ['النوع'], documentUrl: ['الرابط', 'المستند', 'المرفق', 'الملف', 'عرض', 'تحميل'] },
    unmapped: [],
  },
};

/** Counted headings. SEEN: "قائمة القضايا(1136)" and "الجلسات(1)". */
export const COUNTED_HEADINGS: Record<RecordKind, string[]> = {
  cases: ['قائمة القضايا', 'القضايا'],
  sessions: ['الجلسات', 'قائمة الجلسات'],
  documents: ['المستندات', 'المرفقات'],
};

/** Other case page sections. SEEN: the first three. They mark where a sessions section ends. */
export const OTHER_SECTIONS = ['طلبات الخبرة', 'الأحكام', 'الطلبات', 'المستندات', 'المرفقات', 'الأطراف'].map(
  normalizeLabel,
);

/** Labels whose value is itself a party word, e.g. الصفة: المدعي. */
const ROLE_LABELS = new Set(['الصفة', 'صفة الموكل'].map(normalizeLabel));

const KNOWN = new Set(
  Object.values(LABELS)
    .flatMap(({ fields, generic, unmapped }) => [...Object.values(fields), ...Object.values(generic), unmapped])
    .flat()
    .map(normalizeLabel),
);

export const isKnownLabel = (label: string) => KNOWN.has(label);
export const isRoleLabel = (label: string) => ROLE_LABELS.has(label);

/** The field a normalized label stands for, within one kind of record. */
export function fieldFor(kind: RecordKind, label: string, allowGeneric: boolean): string | null {
  const { fields, generic } = LABELS[kind];
  const find = (names: Record<string, string[]>) =>
    Object.entries(names).find(([, labels]) => labels.some((name) => normalizeLabel(name) === label))?.[0];
  return find(fields) ?? (allowGeneric ? find(generic) : undefined) ?? null;
}

export function isUnmapped(kind: RecordKind, label: string): boolean {
  return LABELS[kind].unmapped.some((name) => normalizeLabel(name) === label);
}
