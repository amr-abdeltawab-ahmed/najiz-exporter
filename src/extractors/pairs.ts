import { cleanText, isVisible, normalizeLabel, readText } from '../utils/text';
import { fieldFor, isKnownLabel, isRoleLabel, isUnmapped } from './labels';

/** A known label on the page and the value displayed for it. */
export interface Pair {
  label: string;
  element: Element;
  value: string | null;
}

/** Visible text nodes in document order. */
export function textNodes(root: Element, skip: (element: Element) => boolean): Text[] {
  const walker = root.ownerDocument.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (!parent || !node.data.trim()) continue;
    if (parent.closest('script, style, template, select, textarea') || skip(parent) || !isVisible(parent)) continue;
    nodes.push(node);
  }
  return nodes;
}

/** Finds label/value pairs whatever the tags are: dl, th/td, or label and value in divs. */
export function readPairs(nodes: Text[]): Pair[] {
  const pairs: Pair[] = [];
  let previousValue: Node | null = null;

  for (const node of nodes) {
    // "الصفة: المدعي" - the value of one label may look like another label.
    if (previousValue?.contains(node)) continue;

    const inline = /^([^:]+):\s*(\S[\s\S]*)$/.exec(node.data.trim());
    if (inline && isKnownLabel(normalizeLabel(inline[1]!))) {
      pairs.push({ label: normalizeLabel(inline[1]!), element: node.parentElement!, value: cleanText(inline[2]!) });
      continue;
    }
    const label = normalizeLabel(node.data);
    if (!isKnownLabel(label)) continue;

    const { value, source } = valueOf(node.parentElement!, node, label);
    previousValue = source;
    pairs.push({ label, element: node.parentElement!, value });
  }
  return pairs;
}

function valueOf(parent: Element, node: Text, label: string): { value: string | null; source: Node | null } {
  // Start from the outermost element that holds nothing but the label.
  let start: Node = node;
  let wrapper: Element | null = parent;
  while (wrapper && wrapper.tagName !== 'BODY' && normalizeLabel(wrapper.textContent ?? '') === label) {
    start = wrapper;
    wrapper = wrapper.parentElement;
  }

  for (let next = start.nextSibling; next; next = next.nextSibling) {
    if (next.nodeType === 3) {
      const text = cleanText((next.nodeValue ?? '').replace(/^\s*:/, ''));
      if (text) return { value: text, source: next };
      continue;
    }
    if (next.nodeType !== 1) continue;
    const element = next as Element;
    if (['BR', 'I', 'IMG', 'svg'].includes(element.tagName) || !isVisible(element)) continue;
    return holdsValue(start, element, label)
      ? { value: readText(element), source: element }
      : { value: null, source: null };
  }
  return { value: null, source: null };
}

/** False when the neighbour is the next field rather than this label's value. */
function holdsValue(start: Node, element: Element, label: string): boolean {
  const startElement = start as Element;
  if (['DT', 'TH'].includes(startElement.tagName)) return ['DD', 'TD'].includes(element.tagName);

  const text = normalizeLabel(element.textContent ?? '');
  if (isKnownLabel(text)) return isRoleLabel(label);
  const inner = Array.from(element.querySelectorAll('*'));
  if (inner.some((child) => isKnownLabel(normalizeLabel(child.textContent ?? '')))) return false;
  // A twin of the label's own box with several parts is another label/value box.
  const isTwin =
    start.nodeType === 1 && startElement.tagName === element.tagName && startElement.className === element.className;
  return !(isTwin && element.childElementCount > 1);
}

/** Collects pairs into fields. Repeated labels, e.g. two plaintiffs, are kept on separate lines. */
export function toRecord(kind: Parameters<typeof fieldFor>[0], pairs: Pair[], allowGeneric: boolean) {
  const values: Record<string, string[]> = {};
  const unmapped = new Set<string>();
  for (const { label, value } of pairs) {
    if (value === null) continue;
    const field = fieldFor(kind, label, allowGeneric);
    if (field) {
      const list = (values[field] ??= []);
      if (!list.includes(value)) list.push(value);
    } else if (isUnmapped(kind, label)) unmapped.add(label);
  }
  const record: Record<string, string | null> = {};
  for (const [field, list] of Object.entries(values)) record[field] = list.join('\n');
  return { record, unmapped };
}
