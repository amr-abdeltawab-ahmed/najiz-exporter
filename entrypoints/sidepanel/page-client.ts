import type { Detection, ExtractionResult, PanelMessage } from '../../src/types/messages';
import type { RecordKind } from '../../src/types/records';

/** Sends a request to the tab the user is looking at. Null when no content script answers. */
export async function askPage(message: { type: 'page:detect' }): Promise<Detection | null>;
export async function askPage(message: { type: 'page:describe' }): Promise<string | null>;
export async function askPage(message: { type: 'page:extract'; kind: RecordKind }): Promise<ExtractionResult | null>;
export async function askPage(message: PanelMessage): Promise<unknown> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) return null;
  try {
    return (await browser.tabs.sendMessage(tab.id, message, { frameId: 0 })) ?? null;
  } catch {
    return null;
  }
}
