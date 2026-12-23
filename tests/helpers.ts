import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

export const ORIGIN = 'http://localhost:4173';

export function fixture(name: string, runScripts = false): Document {
  const html = readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');
  return new JSDOM(html, { url: `${ORIGIN}/${name}.html`, runScripts: runScripts ? 'dangerously' : undefined }).window
    .document;
}

export function body(html: string): Document {
  return new JSDOM(`<body>${html}</body>`, { url: `${ORIGIN}/inline.html` }).window.document;
}
