import type { KindContent } from '../types/messages';
import type { RawRecord, RecordKind } from '../types/records';
import { isVisible, normalizeLabel, readText } from '../utils/text';
import { safeUrl } from '../utils/url';
import { fieldFor, LABELS } from './labels';

const TABLE = 'table, [role="table"], [role="grid"]';
const ROW = 'tr, [role="row"]';
const HEADER = 'th, [role="columnheader"]';
const CELL = 'td, th, [role="cell"], [role="gridcell"], [role="rowheader"]';

export interface TableContent extends KindContent {
  kind: RecordKind;
  element: Element;
}

/** Reads every visible table whose column headers identify a kind of record. */
export function readTables(doc: Document): TableContent[] {
  return Array.from(doc.querySelectorAll(TABLE))
    .filter(isVisible)
    .flatMap((table) => readTable(table) ?? []);
}

function readTable(table: Element): TableContent | null {
  const own = (selector: string, root: Element = table) =>
    Array.from(root.querySelectorAll(selector)).filter((el) => el.closest(TABLE) === table && isVisible(el));

  const rows = own(ROW);
  const headerIndex = rows.findIndex((row) => own(HEADER, row).length > 1 && own('td', row).length === 0);
  if (headerIndex === -1) return null;
  const headers = own(HEADER, rows[headerIndex]!).map((cell) => normalizeLabel(cell.textContent ?? ''));

  // A table with both a case number and a session date lists sessions, so cases come last.
  const kind = (['sessions', 'documents', 'cases'] as const).find((candidate) =>
    headers.some((header) => fieldFor(candidate, header, false) === LABELS[candidate].anchor),
  );
  if (!kind) return null;

  const fields = headers.map(
    (header) => fieldFor(kind, header, true) ?? (header === normalizeLabel('رقم القضية') ? 'caseNumber' : null),
  );
  const result: TableContent = {
    kind,
    element: table,
    records: [],
    rowErrors: [],
    unmappedLabels: headers.filter((header, index) => header && !fields[index]),
    total: null,
    source: 'table',
  };

  rows.slice(headerIndex + 1).forEach((row, index, body) => {
    const cells = own(CELL, row);
    // One lone cell in the only row is a "no results" message.
    if (body.length === 1 && cells.length === 1 && headers.length > 1) {
      result.total = 0;
      return;
    }
    // Merged or missing cells shift the columns, so values could land in the wrong field.
    if (cells.length !== headers.length || cells.some((cell) => Number(cell.getAttribute('colspan') ?? 1) > 1)) {
      const text = (readText(row) ?? '').replace(/\s+/g, ' ').slice(0, 120);
      result.rowErrors.push({ row: index + 1, message: `${cells.length}/${headers.length}: ${text}` });
      return;
    }
    result.records.push(readRow(kind, fields, cells));
  });
  return result;
}

function readRow(kind: RecordKind, fields: (string | null)[], cells: Element[]): RawRecord {
  const record: RawRecord = {};
  cells.forEach((cell, index) => {
    const field = fields[index];
    if (!field) return;
    const value = field === 'documentUrl' ? link(cell) : readText(cell);
    if (value === null || record[field] === value) return;
    record[field] = record[field] ? `${record[field]}\n${value}` : value;
  });
  if (kind === 'documents' && !record.documentUrl) {
    const nameCell = cells[fields.indexOf('documentName')];
    record.documentUrl = nameCell ? link(nameCell) : null;
  }
  return record;
}

export function link(element: Element): string | null {
  const anchor = element.matches('a[href]') ? element : element.querySelector('a[href]');
  const href = anchor?.getAttribute('href');
  // "#" and "" are placeholders for a script, not an address.
  return href && !href.startsWith('#') ? safeUrl(href, element.ownerDocument.baseURI) : null;
}
