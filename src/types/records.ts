export interface CourtCase {
  caseNumber: string | null;
  caseTitle: string | null;
  caseType: string | null;
  caseDate: string | null;
  plaintiff: string | null;
  defendant: string | null;
  clientName: string | null;
  clientRole: string | null;
  /** The logged-in user's own capacity, which may not be the client's role. */
  capacity: string | null;
  court: string | null;
  courtDegree: string | null;
  circuitNumber: string | null;
  caseStatus: string | null;
  judgmentResult: string | null;
  description: string | null;
  sourceUrl: string | null;
  extractedAt: string;
}

export interface CourtSession {
  caseNumber: string | null;
  sessionDate: string | null;
  sessionTime: string | null;
  sessionStatus: string | null;
  sessionType: string | null;
  sessionMinutes: string | null;
  sourceUrl: string | null;
  extractedAt: string;
}

export interface CaseDocument {
  caseNumber: string | null;
  documentName: string | null;
  documentType: string | null;
  documentUrl: string | null;
  downloadStatus: string | null;
  extractedAt: string;
}

export interface RecordMap {
  cases: CourtCase;
  sessions: CourtSession;
  documents: CaseDocument;
}

export type RecordKind = keyof RecordMap;
export type AnyRecord = RecordMap[RecordKind];

export const RECORD_KINDS: RecordKind[] = ['cases', 'sessions', 'documents'];

/** Raw field values read from a page, before normalization. */
export type RawRecord = Record<string, string | null>;
