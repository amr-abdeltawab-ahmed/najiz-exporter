import type { RawRecord, RecordKind } from './records';

export type PageType =
  | 'CASES_LIST'
  | 'CASE_DETAILS'
  | 'SESSIONS_LIST'
  | 'SESSION_DETAILS'
  | 'DOCUMENTS'
  | 'UNKNOWN';

export interface Detection {
  pageType: PageType;
  /** What can be extracted from this page. */
  supported: RecordKind[];
  /** Kinds the page counts, e.g. "الجلسات (12)", but does not show in a readable form. */
  unread: RecordKind[];
}

export type FailureCode = 'PAGE_NOT_SUPPORTED' | 'TIMEOUT' | 'NAVIGATED' | 'UNEXPECTED';

export interface RowError {
  /** 1-based position on the page. */
  row: number;
  message: string;
}

/** Everything one page shows about one kind of record. */
export interface KindContent {
  records: RawRecord[];
  rowErrors: RowError[];
  /** Labels seen on the page that have no column in the CSV schema. */
  unmappedLabels: string[];
  /** The count the page itself states, if any. */
  total: number | null;
  source: 'table' | 'cards';
}

export type ExtractionResult =
  | ({ ok: true; hasNextPage: boolean; sourceUrl: string } & KindContent)
  | { ok: false; code: FailureCode; detail?: string };

export type PanelMessage =
  | { type: 'page:detect' }
  | { type: 'page:extract'; kind: RecordKind }
  | { type: 'page:describe' };
