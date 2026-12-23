import { isVisible, normalizeLabel } from '../utils/text';
import { isKnownLabel } from './labels';

const MAX_LINES = 1500;
const SKIP = 'script, style, template, svg, noscript, iframe';

/**
 * An outline of the page for adding support for it, with every value masked. Text is
 * kept only for labels already in labels.ts and for column headers and <dt>/<label>
 * elements, with digits masked there too. Addresses, ids, classes and attributes are left out.
 */
export function describeStructure(doc: Document): string {
  const lines: string[] = [`host: ${doc.location.host}`];
  const visit = (element: Element, depth: number) => {
    if (lines.length >= MAX_LINES || element.matches(SKIP) || !isVisible(element)) return;
    const role = element.getAttribute('role');
    const text = Array.from(element.childNodes)
      .filter((node) => node.nodeType === 3 && node.nodeValue?.trim())
      .map((node) => describeText(element, node.nodeValue!))
      .join(' | ');
    lines.push(`${'  '.repeat(depth)}${element.tagName.toLowerCase()}${role ? `[${role}]` : ''}${text && ` ${text}`}`);
    for (const child of element.children) visit(child, depth + 1);
  };
  visit(doc.body, 0);
  if (lines.length >= MAX_LINES) lines.push('… truncated');
  return lines.join('\n');
}

function describeText(element: Element, text: string): string {
  const label = normalizeLabel(text);
  const isLabelElement = element.closest('thead th, dt, label, [role="columnheader"]') !== null;
  if (isKnownLabel(label) || isLabelElement) return `"${label.replace(/\p{N}/gu, '#')}"`;
  if (/^[\p{N}\s/:.-]+$/u.test(label)) return label.replace(/\p{N}/gu, '#');
  return `<${label.length} chars>`;
}
