import { describe, expect, it } from 'vitest';
import { extract } from '../src/extractors/extract';
import { detectPage } from '../src/extractors/page-detector';
import { hasNextPage, readPage } from '../src/extractors/page-reader';
import { describeStructure } from '../src/extractors/structure-report';
import { body, fixture } from './helpers';

describe('page detection', () => {
  it.each([
    ['manual-cases-list', 'CASES_LIST', ['cases'], ['sessions']],
    ['manual-case-details', 'CASE_DETAILS', ['cases', 'sessions'], []],
    ['manual-case-details-collapsed', 'CASE_DETAILS', ['cases'], ['sessions']],
    ['cases-list', 'CASES_LIST', ['cases'], []],
    ['cases-empty', 'CASES_LIST', ['cases'], []],
    ['case-details', 'CASE_DETAILS', ['cases'], []],
    ['sessions-list', 'SESSIONS_LIST', ['sessions'], []],
    ['session-details', 'SESSION_DETAILS', ['sessions'], []],
    ['documents', 'DOCUMENTS', ['documents'], []],
    ['unknown', 'UNKNOWN', [], []],
  ])('%s is %s', (name, pageType, supported, unread) => {
    expect(detectPage(fixture(name))).toEqual({ pageType, supported, unread });
  });
});

describe('layout from the Ministry manual', () => {
  it('reads each case card, and nothing from the search form', () => {
    const { records, total, unmappedLabels } = readPage(fixture('manual-cases-list')).cases!;
    expect(records).toEqual([
      {
        caseNumber: '4500000001',
        caseDate: '1443-08-12',
        caseType: 'تأمين سكن',
        capacity: 'ممثل',
        court: 'المحكمة العامة التجريبية',
        circuitNumber: 'الدائرة الأولى',
      },
      {
        caseNumber: '4500000002',
        caseDate: '1443-08-12',
        caseType: 'قرض أو سلف',
        capacity: 'المدعي',
        court: 'المحكمة العامة التجريبية',
        circuitNumber: 'الدائرة الثانية',
      },
      {
        caseNumber: '4500000003',
        caseDate: '1443-08-13',
        caseType: 'تصفية',
        capacity: 'المدعى عليه',
        court: 'المحكمة العامة التجريبية',
      },
    ]);
    expect(total).toBe(1136);
    expect(unmappedLabels).toEqual([]);
  });

  it('reports a label that has no CSV column instead of dropping it silently', () => {
    const { unmappedLabels } = readPage(body('<p>رقم القضية: 1</p><p>المحكمة: م</p><p>تصنيف القضية: س</p>')).cases!;
    expect(unmappedLabels).toEqual(['تصنيف القضية']);
  });

  it('reads the unlabelled date and time of session cards and links them to the case', () => {
    expect(readPage(fixture('manual-case-details')).sessions!.records).toEqual([
      {
        caseNumber: '4500000001',
        sessionDate: '1443/08/20',
        sessionTime: '12:00:00 AM',
        sessionType: 'جلسة الترافع الإلكتروني',
      },
    ]);
    expect(readPage(fixture('manual-case-details-two-sessions')).sessions!.records).toEqual([
      expect.objectContaining({ sessionDate: '1443/08/20', sessionType: 'جلسة الترافع الإلكتروني' }),
      expect.objectContaining({ sessionDate: '1443/09/05', sessionTime: '10:30 ص', sessionType: 'جلسة مرئية' }),
    ]);
  });
});

describe('tables and label/value pages', () => {
  it('maps columns by header and treats dashes as missing', () => {
    const { records } = readPage(fixture('cases-list')).cases!;
    expect(records).toHaveLength(3);
    expect(records[0]).toEqual({
      caseNumber: '٤٥٠٠٠٠٠٠٠١',
      plaintiff: 'شركة المثال الأولى، المحدودة',
      defendant: 'مؤسسة "النموذج"',
      court: 'المحكمة التجارية التجريبية',
      caseStatus: 'قيد النظر',
    });
    expect(records[2]!.caseNumber).toBeUndefined();
  });

  it('reports malformed rows instead of shifting columns', () => {
    const { records, rowErrors } = readPage(fixture('cases-list-2')).cases!;
    expect(records).toHaveLength(2);
    expect(rowErrors).toEqual([{ row: 3, message: expect.stringContaining('4500000003') }]);
  });

  it('reads case details, keeps line breaks and ignores hidden text', () => {
    const [record] = readPage(fixture('case-details')).cases!.records;
    expect(record).toMatchObject({ caseNumber: '4500000001', courtDegree: 'ابتدائية' });
    expect(record!.judgmentResult).toBeUndefined();
    expect(record!.description).toBe('=وصف تجريبي يبدأ بعلامة يساوي\nوسطر ثانٍ، فيه "اقتباس" وفاصلة, لاتينية');
  });

  it('gives sessions and documents the case number shown on the page', () => {
    expect(readPage(fixture('sessions-list')).sessions!.records.map((r) => r.caseNumber)).toEqual(
      Array(4).fill('4500000001'),
    );
    const documents = readPage(fixture('documents')).documents!.records;
    expect(documents.map((r) => r.documentUrl ?? null)).toEqual(['http://localhost:4173/files/1?id=1', null, null]);
    expect(documents[0]!.caseNumber).toBe('4500000001');
  });

  it('reads ARIA grids', () => {
    const doc = body(`<div role="grid">
      <div role="row"><div role="columnheader">رقم القضية</div><div role="columnheader">الحالة</div></div>
      <div role="row"><div role="gridcell">77</div><div role="gridcell">منتهية</div></div></div>`);
    expect(readPage(doc).cases!.records).toEqual([{ caseNumber: '77', caseStatus: 'منتهية' }]);
  });
});

describe('label matching never takes a neighbour for a value', () => {
  const caseOf = (html: string) => readPage(body(html)).cases?.records[0];

  it('skips a field without a value', () => {
    expect(
      caseOf(`<div class="f"><b>رقم القضية</b><i></i><span>1</span></div>
        <div class="f"><b>المدعي</b></div>
        <div class="f"><b>تاريخ القيد</b><span>1443</span></div>
        <div class="f"><b>المحكمة</b><span>م</span></div>`),
    ).toEqual({ caseNumber: '1', court: 'م' });
  });

  it('does not read a role value as a party label', () => {
    expect(
      caseOf(
        '<p>رقم القضية: 1</p><div><b>الصفة</b><b>المدعي</b></div><div><b>أخرى</b><b>س</b></div><p><b>المحكمة</b>: م</p>',
      ),
    ).toEqual({ caseNumber: '1', capacity: 'المدعي', court: 'م' });
  });

  it('ignores header-like rows of labels', () => {
    expect(caseOf('<div><b>رقم القضية</b><b>المحكمة</b><b>الدائرة</b></div>')).toBeUndefined();
  });

  it('keeps every plaintiff', () => {
    expect(caseOf('<p>رقم القضية: 1</p><p>المدعي: أ</p><p>المدعي: ب</p>')).toEqual({
      caseNumber: '1',
      plaintiff: 'أ\nب',
    });
  });
});

describe('extract', () => {
  it('waits for content that renders late', async () => {
    const result = await extract(fixture('cases-dynamic', true), 'cases', 5_000);
    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.records.map((r) => r.caseNumber)).toEqual(['4500000010', '4500000011']);
  });

  it('reports an empty result, an unsupported kind and a page that never loads', async () => {
    expect(await extract(fixture('cases-empty'), 'cases', 1_000)).toMatchObject({ ok: true, records: [], total: 0 });
    expect(await extract(fixture('cases-list'), 'documents', 600)).toEqual({ ok: false, code: 'PAGE_NOT_SUPPORTED' });
    expect(await extract(fixture('cases-dynamic'), 'cases', 600)).toEqual({ ok: false, code: 'TIMEOUT' });
  });

  it('stops when the page changes meanwhile', async () => {
    const doc = fixture('cases-list');
    const pending = extract(doc, 'cases', 1_000);
    doc.defaultView!.history.pushState({}, '', '/other.html');
    expect(await pending).toEqual({ ok: false, code: 'NAVIGATED' });
  });

  it('notices a next page', () => {
    expect(hasNextPage(fixture('cases-list'))).toBe(true);
    expect(hasNextPage(fixture('cases-list-2'))).toBe(false);
    expect(hasNextPage(body('<div hidden><button>التالي</button></div>'))).toBe(false);
  });
});

it('the structure report contains no values', () => {
  const report = describeStructure(fixture('manual-case-details'));
  expect(report).toContain('"رقم القضية"');
  expect(report).toContain('##########');
  expect(report).not.toMatch(/4500000001|1443|التجريبية|الأولى/);
});
