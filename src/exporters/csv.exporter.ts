import Papa from 'papaparse';
import type { RecordKind, RecordMap } from '../types/records';

type Columns<K extends RecordKind> = [header: string, field: keyof RecordMap[K] & string][];

/** Stable schema, documented in README.md. Changing it breaks anything that imports the files. */
export const CSV_COLUMNS: { [K in RecordKind]: Columns<K> } = {
  cases: [
    ['case_number', 'caseNumber'],
    ['case_title', 'caseTitle'],
    ['case_type', 'caseType'],
    ['case_date', 'caseDate'],
    ['plaintiff', 'plaintiff'],
    ['defendant', 'defendant'],
    ['client_name', 'clientName'],
    ['client_role', 'clientRole'],
    ['capacity', 'capacity'],
    ['court', 'court'],
    ['court_degree', 'courtDegree'],
    ['circuit_number', 'circuitNumber'],
    ['case_status', 'caseStatus'],
    ['judgment_result', 'judgmentResult'],
    ['description', 'description'],
    ['source_url', 'sourceUrl'],
    ['extracted_at', 'extractedAt'],
  ],
  sessions: [
    ['case_number', 'caseNumber'],
    ['session_date', 'sessionDate'],
    ['session_time', 'sessionTime'],
    ['session_status', 'sessionStatus'],
    ['session_type', 'sessionType'],
    ['session_minutes', 'sessionMinutes'],
    ['source_url', 'sourceUrl'],
    ['extracted_at', 'extractedAt'],
  ],
  documents: [
    ['case_number', 'caseNumber'],
    ['document_name', 'documentName'],
    ['document_type', 'documentType'],
    ['document_url', 'documentUrl'],
    ['download_status', 'downloadStatus'],
    ['extracted_at', 'extractedAt'],
  ],
};

/**
 * Case text can be written by the opposing party, and Excel runs cells that start with
 * these characters as formulas. Such cells get a leading apostrophe. PapaParse's built-in
 * pattern misses values that contain a newline, so this one is passed instead.
 */
const FORMULA = /^[=+\-@\t\r]/;
const BOM = '\uFEFF';

export function toCsv<K extends RecordKind>(kind: K, records: RecordMap[K][]): string {
  const columns = CSV_COLUMNS[kind];
  return (
    BOM +
    Papa.unparse(
      {
        fields: columns.map(([header]) => header),
        data: records.map((record) => columns.map(([, field]) => record[field] ?? '')),
      },
      { escapeFormulae: FORMULA, newline: '\r\n' },
    )
  );
}
