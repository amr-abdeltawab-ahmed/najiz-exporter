import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';
import { mergeRecords, needsReview } from '../src/collection';
import { CSV_COLUMNS, toCsv } from '../src/exporters/csv.exporter';
import { csvFilename } from '../src/exporters/download';
import { normalize } from '../src/normalize';
import type { RawRecord } from '../src/types/records';
import { normalizeDate } from '../src/utils/date';
import { safeUrl } from '../src/utils/url';

const context = { sourceUrl: 'https://example.test/', extractedAt: '2026-01-01T00:00:00.000Z' };
const aCase = (raw: RawRecord) => normalize('cases', raw, context);
const aSession = (raw: RawRecord) => normalize('sessions', raw, context);
const aDocument = (raw: RawRecord) => normalize('documents', raw, context);

describe('dates', () => {
  it.each([
    ['2026/03/15 م', '2026-03-15'],
    ['٢٠٢٦/٣/٥', '2026-03-05'],
    ['25/03/2026', '2026-03-25'],
    ['05/05/2026', '2026-05-05'],
    // Ambiguous, Hijri, impossible or free text: unchanged.
    ['03/04/2026', '03/04/2026'],
    ['1447/10/05', '1447/10/05'],
    ['1443-08-12', '1443-08-12'],
    ['2026/02/30', '2026/02/30'],
    ['الأحد 2026/03/15', 'الأحد 2026/03/15'],
  ])('%s -> %s', (input, output) => expect(normalizeDate(input)).toBe(output));
});

describe('mapping', () => {
  it('fills unavailable fields with null and never guesses the client', () => {
    const record = aCase({ caseNumber: '1', plaintiff: 'أ' });
    expect(Object.keys(record)).toEqual(CSV_COLUMNS.cases.map(([, field]) => field));
    expect(record).toMatchObject({ clientName: null, clientRole: null, defendant: null });
  });

  it('converts clear Gregorian case dates and keeps capacity apart from the client role', () => {
    expect(aCase({ caseDate: '2026/03/15 م' }).caseDate).toBe('2026-03-15');
    expect(aCase({ caseDate: '1443-08-12', capacity: 'ممثل' })).toMatchObject({
      caseDate: '1443-08-12',
      capacity: 'ممثل',
      clientRole: null,
    });
  });

  it('removes credentials from addresses', () => {
    expect(safeUrl('https://najiz.sa/a?id=1&access_token=x&SessionId=y')).toBe('https://najiz.sa/a?id=1');
    expect(safeUrl('https://najiz.sa/#/cases/5?token=x')).toBe('https://najiz.sa/#/cases/5');
    expect(safeUrl('https://najiz.sa/#id_token=x&a=b')).toBe('https://najiz.sa/');
    expect(safeUrl('javascript:void(0)')).toBeNull();
  });
});

describe('merging', () => {
  it('merges the same case and fills gaps, whatever the digits', () => {
    const first = mergeRecords('cases', [], [aCase({ caseNumber: '٤٥', court: 'م' })]);
    const second = mergeRecords('cases', first.items, [aCase({ caseNumber: '45', caseStatus: 'منتهية' })]);
    expect(second).toMatchObject({ added: 0, merged: 1 });
    expect(second.items[0]!.record).toMatchObject({ caseNumber: '٤٥', court: 'م', caseStatus: 'منتهية' });
  });

  it('keeps and flags records that share a case number but differ', () => {
    const { items } = mergeRecords(
      'cases',
      [],
      [aCase({ caseNumber: '1', court: 'أ' }), aCase({ caseNumber: '1', court: 'ب' })],
    );
    expect(items).toHaveLength(2);
    expect(items.every((item) => item.possibleDuplicate && !item.selected)).toBe(true);
  });

  it('drops repeated sessions but keeps other times on the same day', () => {
    const session = { caseNumber: '1', sessionDate: '2026/03/15', sessionTime: '10:00' };
    const { items, merged } = mergeRecords(
      'sessions',
      [],
      [aSession(session), aSession(session), aSession({ ...session, sessionTime: '12:00' })],
    );
    expect(merged).toBe(1);
    expect(items.map((item) => item.record.sessionTime)).toEqual(['10:00', '12:00']);
  });

  it('does not treat equal document names as the same document', () => {
    const { items } = mergeRecords(
      'documents',
      [],
      [aDocument({ caseNumber: '1', documentName: 'مذكرة' }), aDocument({ caseNumber: '1', documentName: 'مذكرة' })],
    );
    expect(items).toHaveLength(2);
    expect(items.every((item) => item.possibleDuplicate)).toBe(true);
  });

  it('keeps incomplete records for review, unselected', () => {
    const { items } = mergeRecords('sessions', [], [aSession({}), aSession({})]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ missing: ['caseNumber', 'sessionDate'], selected: false });
    expect(items.every(needsReview)).toBe(true);
  });
});

describe('CSV', () => {
  const parse = (csv: string) => Papa.parse<string[]>(csv.slice(1)).data;

  it('starts with a UTF-8 BOM and the documented header', async () => {
    const csv = toCsv('cases', []);
    const bytes = new Uint8Array(await new Blob([csv]).arrayBuffer());
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(csv.slice(1).trim()).toBe(
      'case_number,case_title,case_type,case_date,plaintiff,defendant,client_name,client_role,capacity,court,court_degree,circuit_number,case_status,judgment_result,description,source_url,extracted_at',
    );
    expect(toCsv('sessions', []).slice(1).trim()).toBe(
      'case_number,session_date,session_time,session_status,session_type,session_minutes,source_url,extracted_at',
    );
    expect(toCsv('documents', []).slice(1).trim()).toBe(
      'case_number,document_name,document_type,document_url,download_status,extracted_at',
    );
  });

  it('round-trips Arabic, commas, quotes and newlines; missing values are empty', () => {
    const description = 'سطر أول، "اقتباس", فاصلة\nسطر ثانٍ';
    const row = parse(toCsv('cases', [aCase({ caseNumber: '٤٥', description })]))[1]!;
    expect(row[0]).toBe('٤٥');
    expect(row[1]).toBe('');
    expect(row[14]).toBe(description);
  });

  it('neutralizes spreadsheet formulas, also in multi-line text', () => {
    const row = parse(toCsv('cases', [aCase({ caseTitle: '=1+1', description: '=HYPERLINK("x")\nس' })]))[1]!;
    expect(row[1]).toBe("'=1+1");
    expect(row[14]).toBe('\'=HYPERLINK("x")\nس');
  });

  it('names files by local date', () => {
    expect(csvFilename('sessions', new Date(2026, 0, 5))).toBe('najiz-sessions-2026-01-05.csv');
  });
});
