import type { FailureCode, PageType } from '../../src/types/messages';
import type { RecordKind } from '../../src/types/records';

export const KIND_LABELS: Record<RecordKind, string> = {
  cases: 'القضايا',
  sessions: 'الجلسات',
  documents: 'المستندات',
};

export const PAGE_LABELS: Record<PageType, string> = {
  CASES_LIST: 'قائمة القضايا',
  CASE_DETAILS: 'تفاصيل القضية',
  SESSIONS_LIST: 'قائمة الجلسات',
  SESSION_DETAILS: 'تفاصيل الجلسة',
  DOCUMENTS: 'المستندات',
  UNKNOWN: 'صفحة غير مدعومة',
};

export const UNKNOWN_PAGE =
  'لم نتعرف على بيانات قضايا أو جلسات أو مستندات في هذه الصفحة. افتح قائمة القضايا أو تفاصيل قضية، وانتظر ظهور البيانات، ثم أعد الفحص.';

export const FAILURES: Record<FailureCode | 'NO_CONNECTION', string> = {
  PAGE_NOT_SUPPORTED: 'هذه الصفحة لا تعرض هذا النوع من البيانات. أعد فحص الصفحة.',
  TIMEOUT: 'لم يكتمل تحميل الصفحة في الوقت المحدد. انتظر ظهور البيانات ثم أعد المحاولة.',
  NAVIGATED: 'تغيّرت الصفحة أثناء الاستخراج. أعد فحص الصفحة ثم حاول مجددًا.',
  UNEXPECTED: 'حدث خطأ غير متوقع أثناء الاستخراج.',
  NO_CONNECTION:
    'لا يمكن الوصول إلى هذه الصفحة. تأكد أنها من صفحات ناجز، وإن كانت مفتوحة قبل تثبيت الإضافة فأعد تحميلها.',
};

export const FIELD_LABELS: Record<string, string> = {
  caseNumber: 'رقم القضية',
  caseTitle: 'عنوان القضية',
  caseType: 'نوع القضية',
  caseDate: 'تاريخ القضية',
  plaintiff: 'المدعي',
  defendant: 'المدعى عليه',
  clientName: 'اسم الموكل',
  clientRole: 'صفة الموكل',
  capacity: 'الصفة',
  court: 'المحكمة',
  courtDegree: 'درجة التقاضي',
  circuitNumber: 'الدائرة',
  caseStatus: 'حالة القضية',
  judgmentResult: 'الحكم',
  description: 'الوصف',
  sessionDate: 'تاريخ الجلسة',
  sessionTime: 'وقت الجلسة',
  sessionStatus: 'حالة الجلسة',
  sessionType: 'نوع الجلسة',
  sessionMinutes: 'محضر الجلسة',
  documentName: 'اسم المستند',
  documentType: 'نوع المستند',
  documentUrl: 'رابط المستند',
  downloadStatus: 'حالة التنزيل',
  sourceUrl: 'صفحة المصدر',
  extractedAt: 'وقت الاستخراج',
};
