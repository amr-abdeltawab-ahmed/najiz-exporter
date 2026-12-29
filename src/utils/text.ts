const BLOCK_TAGS = new Set(['P', 'DIV', 'LI', 'UL', 'OL', 'TR', 'SECTION']);
const PLACEHOLDERS = new Set(['', '-', '--', '—', '–']);

/** Arabic-Indic and Persian digits to ASCII. */
export function toAsciiDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Comparison form of a label: no marks, one alef form, single spaces, no trailing colon. */
export function normalizeLabel(value: string): string {
  return (
    value
      // oxlint-disable-next-line no-misleading-character-class -- removing lone marks is the point
      .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u064b-\u0652\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s*:$/, '')
  );
}

export function cleanText(value: string): string | null {
  const text = value
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return PLACEHOLDERS.has(text) ? null : text;
}

/** Text of an element with line breaks kept, or null when it is blank or a dash. */
export function readText(element: Element): string | null {
  return cleanText(collect(element));
}

function collect(node: Node): string {
  if (node.nodeType === 3) return (node.nodeValue ?? '').replace(/\s+/g, ' ');
  if (node.nodeType !== 1) return '';
  const element = node as Element;
  if (element.tagName === 'BR') return '\n';
  if (['SCRIPT', 'STYLE', 'TEMPLATE', 'INPUT', 'SELECT', 'TEXTAREA'].includes(element.tagName) || isHidden(element))
    return '';
  const inner = Array.from(element.childNodes, collect).join('');
  return BLOCK_TAGS.has(element.tagName) ? `\n${inner}\n` : inner;
}

function isHidden(element: Element): boolean {
  if (element.hasAttribute('hidden')) return true;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return style?.display === 'none' || style?.visibility === 'hidden';
}

/** Only what the user can see may be extracted. */
export function isVisible(element: Element): boolean {
  for (let current: Element | null = element; current; current = current.parentElement) {
    if (isHidden(current)) return false;
  }
  return true;
}
