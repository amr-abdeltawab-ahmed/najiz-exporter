import { browser } from 'wxt/browser';
import type { RecordKind, RecordMap } from '../types/records';
import { toCsv } from './csv.exporter';

export function csvFilename(kind: RecordKind, date = new Date()): string {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
  return `najiz-${kind}-${day}.csv`;
}

export async function downloadCsv<K extends RecordKind>(kind: K, records: RecordMap[K][]): Promise<void> {
  const url = URL.createObjectURL(new Blob([toCsv(kind, records)], { type: 'text/csv;charset=utf-8' }));
  try {
    await browser.downloads.download({ url, filename: csvFilename(kind), saveAs: false });
  } finally {
    // The download has started but may still be reading the blob.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
