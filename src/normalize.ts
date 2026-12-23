import type { RawRecord, RecordKind, RecordMap } from './types/records';
import { normalizeDate } from './utils/date';

type Context = { sourceUrl: string; extractedAt: string };

/** Maps raw page values onto the data models. Fields that were not read become null. */
const normalizers: { [K in RecordKind]: (raw: RawRecord, context: Context) => RecordMap[K] } = {
  cases: (raw, { sourceUrl, extractedAt }) => ({
    caseNumber: raw.caseNumber ?? null,
    caseTitle: raw.caseTitle ?? null,
    caseType: raw.caseType ?? null,
    caseDate: normalizeDate(raw.caseDate ?? null),
    plaintiff: raw.plaintiff ?? null,
    defendant: raw.defendant ?? null,
    clientName: raw.clientName ?? null,
    clientRole: raw.clientRole ?? null,
    capacity: raw.capacity ?? null,
    court: raw.court ?? null,
    courtDegree: raw.courtDegree ?? null,
    circuitNumber: raw.circuitNumber ?? null,
    caseStatus: raw.caseStatus ?? null,
    judgmentResult: raw.judgmentResult ?? null,
    description: raw.description ?? null,
    sourceUrl: sourceUrl || null,
    extractedAt,
  }),
  sessions: (raw, { sourceUrl, extractedAt }) => ({
    caseNumber: raw.caseNumber ?? null,
    sessionDate: normalizeDate(raw.sessionDate ?? null),
    sessionTime: raw.sessionTime ?? null,
    sessionStatus: raw.sessionStatus ?? null,
    sessionType: raw.sessionType ?? null,
    sessionMinutes: raw.sessionMinutes ?? null,
    sourceUrl: sourceUrl || null,
    extractedAt,
  }),
  documents: (raw, { extractedAt }) => ({
    caseNumber: raw.caseNumber ?? null,
    documentName: raw.documentName ?? null,
    documentType: raw.documentType ?? null,
    documentUrl: raw.documentUrl ?? null,
    // Set by the extension, not by Najiz: Phase 1 never downloads the files themselves.
    downloadStatus: 'metadata_only',
    extractedAt,
  }),
};

export function normalize<K extends RecordKind>(kind: K, raw: RawRecord, context: Context): RecordMap[K] {
  return normalizers[kind](raw, context);
}
