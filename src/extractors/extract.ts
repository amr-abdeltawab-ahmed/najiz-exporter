import type { ExtractionResult } from '../types/messages';
import type { RecordKind } from '../types/records';
import { isVisible } from '../utils/text';
import { safeUrl } from '../utils/url';
import { detectPage } from './page-detector';
import { hasNextPage, readPage } from './page-reader';
import { waitUntil } from './wait';

export function isLoading(doc: Document): boolean {
  return Array.from(doc.querySelectorAll('[aria-busy="true"]')).some(isVisible);
}

/** Reads one kind of record from the page that is open now. Never navigates. */
export async function extract(doc: Document, kind: RecordKind, timeoutMs: number): Promise<ExtractionResult> {
  const startUrl = doc.location.href;
  const loaded = await waitUntil(
    doc,
    () => !isLoading(doc) && detectPage(doc).supported.includes(kind),
    timeoutMs,
  );
  if (doc.location.href !== startUrl) return { ok: false, code: 'NAVIGATED' };
  if (!loaded) return { ok: false, code: isLoading(doc) ? 'TIMEOUT' : 'PAGE_NOT_SUPPORTED' };

  try {
    return { ok: true, ...readPage(doc)[kind]!, hasNextPage: hasNextPage(doc), sourceUrl: safeUrl(startUrl) ?? '' };
  } catch (error) {
    return { ok: false, code: 'UNEXPECTED', detail: String(error) };
  }
}
