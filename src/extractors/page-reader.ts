import type { KindContent } from '../types/messages';
import { RECORD_KINDS, type RawRecord, type RecordKind } from '../types/records';
import { isVisible, normalizeLabel, toAsciiDigits } from '../utils/text';
import { COUNTED_HEADINGS, fieldFor, LABELS, OTHER_SECTIONS } from './labels';
import { readPairs, textNodes, toRecord, type Pair } from './pairs';
import { link, readTables } from './tables';

export type PageContent = Partial<Record<RecordKind, KindContent>>;

const DATE = /\d{4}\s*[/-]\s*\d{1,2}\s*[/-]\s*\d{1,2}|\d{1,2}\s*[/-]\s*\d{1,2}\s*[/-]\s*\d{4}/;
const TIME = /\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM|ص|م|صباحًا|مساءً)(?![\p{L}]))?/iu;
const COUNTED = /^(.+?)\s*\(\s*(\d+)\s*\)$/;

/**
 * Reads what the page shows, using visible Arabic labels and never CSS classes.
 * Purely a reading of the DOM: no clicks, no requests, no page scripts.
 */
export function readPage(doc: Document): PageContent {
  const tables = readTables(doc);
  const inTable = (element: Element) => tables.some((table) => table.element.contains(element));
  const nodes = textNodes(doc.body, inTable);
  const pairs = readPairs(nodes);
  const headings = nodes.flatMap(countedHeading);

  const content: PageContent = {};
  const pageCaseNumber = onlyCaseNumber(pairs);

  for (const kind of RECORD_KINDS) {
    const total = headings.find((heading) => heading.kind === kind)?.total ?? null;
    const parts: KindContent[] = tables.filter((table) => table.kind === kind);
    const cards =
      readLabelledCards(kind, pairs) ?? (kind === 'sessions' ? readSessionCards(nodes, pairs, headings) : null);
    if (cards) parts.push(cards);
    if (parts.length === 0 && total === null) continue;

    const records = parts.flatMap((part) => part.records);
    if (kind !== 'cases') for (const record of records) record.caseNumber ??= pageCaseNumber;
    content[kind] = {
      records,
      rowErrors: parts.flatMap((part) => part.rowErrors),
      unmappedLabels: [...new Set(parts.flatMap((part) => part.unmappedLabels))],
      total: total ?? parts.find((part) => part.total !== null)?.total ?? null,
      source: parts.some((part) => part.source === 'table') ? 'table' : 'cards',
    };
  }
  return content;
}

/** Records shown as label/value pairs, one per occurrence of the kind's anchor label. */
function readLabelledCards(kind: RecordKind, pairs: Pair[]): KindContent | null {
  const isAnchor = (pair: Pair) => fieldFor(kind, pair.label, false) === LABELS[kind].anchor;
  const anchors = pairs.filter(isAnchor).map((pair) => pair.element);
  const records: RawRecord[] = [];
  const unmapped = new Set<string>();

  for (const card of isolate(anchors)) {
    const inside = pairs.filter((pair) => card.contains(pair.element));
    // "الحالة" on its own is only clear when the card describes a single kind of record.
    const alone = RECORD_KINDS.every(
      (other) =>
        other === kind ||
        !inside.some((pair) => fieldFor(other, pair.label, false) && !fieldFor(kind, pair.label, false)),
    );
    const { record, unmapped: seen } = toRecord(kind, inside, alone);
    if (kind === 'documents') {
      record.documentUrl = onlyLink(card);
    }
    const facts = Object.values(record).filter((value) => value !== null).length + seen.size;
    // A lone case number is a reference to a case, e.g. above its sessions. Empty: a search form.
    if (facts === 0 || (kind === 'cases' && facts === 1 && record.caseNumber)) continue;
    if (kind !== 'cases') record.caseNumber = onlyCaseNumber(inside);
    seen.forEach((label) => unmapped.add(label));
    records.push(record);
  }
  if (records.length === 0) return null;
  return { records, rowErrors: [], unmappedLabels: [...unmapped], total: null, source: 'cards' };
}

/**
 * Cards in the "الجلسات(n)" section, whose date and time have no label (seen in the
 * Ministry's manual). Only an unambiguous date inside that section starts a record.
 * The card's title names the kind of session. Its unlabelled status is not read.
 */
function readSessionCards(nodes: Text[], pairs: Pair[], headings: Heading[]): KindContent | null {
  const heading = headings.find(({ kind }) => kind === 'sessions');
  if (!heading) return null;

  const dates = nodes.filter(
    (node) => DATE.test(toAsciiDigits(node.data)) && toAsciiDigits(node.data).trim().length <= 40,
  );
  let section: Element | null = heading.node.parentElement;
  while (section && !dates.some((node) => section!.contains(node))) section = section.parentElement;
  if (!section) return null;

  // Climbed too far: this part of the page is about something else as well.
  const inSection = nodes.filter((node) => section.contains(node));
  const hasOtherContent =
    headings.some(({ kind, node }) => kind !== 'sessions' && section.contains(node)) ||
    inSection.some((node) => OTHER_SECTIONS.includes(normalizeLabel(node.data).replace(COUNTED, '$1'))) ||
    pairs.some((pair) => section.contains(pair.element) && fieldFor('cases', pair.label, false));
  if (hasOtherContent) return null;

  const records: RawRecord[] = [];
  const unmapped = new Set<string>();
  const anchors = dates.filter((node) => section.contains(node)).map((node) => node.parentElement!);
  for (const card of isolate(anchors, heading.node)) {
    const texts = inSection.filter((node) => card.contains(node));
    const { record, unmapped: seen } = toRecord(
      'sessions',
      pairs.filter((pair) => card.contains(pair.element)),
      true,
    );
    const joined = toAsciiDigits(texts.map((node) => node.data).join(' \n '));
    const title = texts[0]?.data.trim();

    record.sessionDate ??= DATE.exec(joined)?.[0].replace(/\s/g, '') ?? null;
    record.sessionTime ??= TIME.exec(joined)?.[0] ?? null;
    if (title?.startsWith('جلسة')) record.sessionType ??= title;
    seen.forEach((label) => unmapped.add(label));
    records.push(record);
  }
  return { records, rowErrors: [], unmappedLabels: [...unmapped], total: null, source: 'cards' };
}

/** For each anchor, the largest element that contains no other anchor (nor `outside`). */
function isolate(anchors: Element[], outside?: Node): Element[] {
  const unique = [...new Set(anchors)];
  const counts = new Map<Element, number>();
  for (const anchor of unique) {
    for (let el: Element | null = anchor; el; el = el.parentElement) counts.set(el, (counts.get(el) ?? 0) + 1);
  }
  return unique.map((anchor) => {
    let card = anchor;
    while (
      card.parentElement &&
      counts.get(card.parentElement) === 1 &&
      !(outside && card.parentElement.contains(outside))
    ) {
      card = card.parentElement;
    }
    return card;
  });
}

interface Heading {
  kind: RecordKind;
  total: number;
  node: Text;
}

function countedHeading(node: Text): Heading[] {
  // The count may sit in its own element next to the name.
  const parent = node.parentElement!;
  for (const text of [node.data, parent.textContent ?? '', parent.parentElement?.textContent ?? '']) {
    const match = COUNTED.exec(normalizeLabel(toAsciiDigits(text)));
    const kind =
      match && RECORD_KINDS.find((k) => COUNTED_HEADINGS[k].some((name) => normalizeLabel(name) === match[1]));
    if (kind) return [{ kind, total: Number(match[2]), node }];
  }
  return [];
}

function onlyCaseNumber(pairs: Pair[]): string | null {
  const numbers = new Set(
    pairs.flatMap((pair) => (fieldFor('cases', pair.label, false) === 'caseNumber' && pair.value ? [pair.value] : [])),
  );
  return numbers.size === 1 ? [...numbers][0]! : null;
}

function onlyLink(card: Element): string | null {
  const links = new Set(Array.from(card.querySelectorAll('a[href]'), link).filter((url) => url !== null));
  return links.size === 1 ? [...links][0]! : null;
}

const NEXT = new Set(['التالي', 'الصفحة التالية', 'next', 'next page'].map(normalizeLabel));

/** Whether an enabled "next page" control is visible. It is never pressed. */
export function hasNextPage(doc: Document): boolean {
  return Array.from(doc.querySelectorAll('a, button, [role="button"]')).some((element) => {
    const name = normalizeLabel(element.getAttribute('aria-label') ?? element.textContent ?? '').toLowerCase();
    const disabled = element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true';
    return !disabled && isVisible(element) && (element.getAttribute('rel') === 'next' || NEXT.has(name));
  });
}
