import type { RecordKind, RecordMap } from './types/records';
import { toAsciiDigits } from './utils/text';

/** An extracted record plus its review state. Held in side panel memory only. */
export interface Item<K extends RecordKind = RecordKind> {
  id: number;
  record: RecordMap[K];
  missing: string[];
  possibleDuplicate: boolean;
  selected: boolean;
}

export interface MergeResult<K extends RecordKind> {
  items: Item<K>[];
  added: number;
  /** Incoming records that matched an existing one without contradicting it. */
  merged: number;
}

const REQUIRED: { [K in RecordKind]: (keyof RecordMap[K] & string)[] } = {
  cases: ['caseNumber'],
  sessions: ['caseNumber', 'sessionDate'],
  documents: ['caseNumber', 'documentName'],
};

const IDENTITY: { [K in RecordKind]: (keyof RecordMap[K] & string)[] } = {
  cases: ['caseNumber'],
  sessions: ['caseNumber', 'sessionDate', 'sessionTime'],
  documents: ['caseNumber', 'documentName', 'documentUrl'],
};

/** Provenance and constants, which never make two records different. */
const NOT_COMPARED = new Set(['sourceUrl', 'extractedAt', 'downloadStatus']);

let nextId = 1;

export function missingFields<K extends RecordKind>(kind: K, record: RecordMap[K]): string[] {
  return REQUIRED[kind].filter((field) => record[field] === null);
}

export function needsReview(item: Item): boolean {
  return item.missing.length > 0 || item.possibleDuplicate;
}

/**
 * Adds records to the collection. Same identity and no contradiction: merged, filling
 * empty fields. Same identity but different values: both are kept and flagged, because a
 * case number may not be globally unique. Nothing is dropped silently.
 */
export function mergeRecords<K extends RecordKind>(
  kind: K,
  existing: Item<K>[],
  incoming: RecordMap[K][],
): MergeResult<K> {
  const items = [...existing];
  let merged = 0;

  for (const record of incoming) {
    const key = identity(kind, record);
    const twins = key === null ? [] : items.filter((item) => identity(kind, item.record) === key);
    const target = canMerge(kind, record) ? twins.find((item) => compatible(item.record, record)) : undefined;

    if (target) {
      items[items.indexOf(target)] = review(kind, { ...target, record: fill(target.record, record) });
      merged++;
      continue;
    }
    for (const twin of twins) {
      items[items.indexOf(twin)] = { ...twin, possibleDuplicate: true, selected: false };
    }
    items.push(
      review(kind, { id: nextId++, record, missing: [], possibleDuplicate: twins.length > 0, selected: true }),
    );
  }
  return { items, added: incoming.length - merged, merged };
}

/** Records needing review start unselected, so exporting them is an explicit choice. */
function review<K extends RecordKind>(kind: K, item: Item<K>): Item<K> {
  const missing = missingFields(kind, item.record);
  return { ...item, missing, selected: item.selected && missing.length === 0 && !item.possibleDuplicate };
}

function identity<K extends RecordKind>(kind: K, record: RecordMap[K]): string | null {
  if (missingFields(kind, record).length > 0) return null;
  return JSON.stringify(IDENTITY[kind].map((field) => comparable(record[field])));
}

/** A display name alone does not prove that two documents are the same file. */
function canMerge<K extends RecordKind>(kind: K, record: RecordMap[K]): boolean {
  return kind !== 'documents' || (record as RecordMap['documents']).documentUrl !== null;
}

function compatible<T extends object>(a: T, b: T): boolean {
  return (Object.keys(a) as (keyof T & string)[]).every(
    (field) =>
      NOT_COMPARED.has(field) ||
      a[field] === null ||
      b[field] === null ||
      comparable(a[field]) === comparable(b[field]),
  );
}

function fill<T extends { extractedAt: string }>(current: T, extra: T): T {
  const result = { ...current, extractedAt: extra.extractedAt };
  for (const field of Object.keys(current) as (keyof T)[]) result[field] ??= extra[field];
  return result;
}

function comparable(value: unknown): string | null {
  return typeof value === 'string' ? toAsciiDigits(value).replace(/\s+/g, ' ').trim() : null;
}
