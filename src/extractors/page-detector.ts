import type { Detection, PageType } from '../types/messages';
import { RECORD_KINDS } from '../types/records';
import { readPage, type PageContent } from './page-reader';

export function detectPage(doc: Document): Detection {
  const content = readPage(doc);
  const supported = RECORD_KINDS.filter((kind) => {
    const found = content[kind];
    return found && (found.records.length > 0 || found.rowErrors.length > 0 || found.total === 0);
  });
  const unread = RECORD_KINDS.filter(
    (kind) => content[kind] && !supported.includes(kind) && content[kind].total !== null,
  );
  return { pageType: supported.length > 0 ? pageType(content) : 'UNKNOWN', supported, unread };
}

function pageType({ cases, sessions, documents }: PageContent): PageType {
  if (cases && (cases.source === 'table' || cases.records.length > 1 || cases.total !== null)) return 'CASES_LIST';
  if (cases?.records.length) return 'CASE_DETAILS';
  if (sessions && (sessions.source === 'table' || sessions.records.length > 1 || sessions.total !== null))
    return 'SESSIONS_LIST';
  if (sessions?.records.length) return 'SESSION_DETAILS';
  return documents ? 'DOCUMENTS' : 'UNKNOWN';
}
