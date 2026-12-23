import { DETECT_TIMEOUT_MS, EXTRACT_TIMEOUT_MS, FIXTURES_ORIGIN, NAJIZ_HOSTS } from '../src/config';
import { extract, isLoading } from '../src/extractors/extract';
import { detectPage } from '../src/extractors/page-detector';
import { describeStructure } from '../src/extractors/structure-report';
import { waitUntil } from '../src/extractors/wait';
import type { PanelMessage } from '../src/types/messages';

export default defineContentScript({
  matches:
    import.meta.env.MODE === 'fixtures' ? [`${FIXTURES_ORIGIN}/*`] : NAJIZ_HOSTS.map((host) => `https://${host}/*`),
  main() {
    // The page is not read until the user presses a button in the side panel.
    browser.runtime.onMessage.addListener((message: PanelMessage, _sender, sendResponse) => {
      void answer(message).then(sendResponse, () => sendResponse(null));
      return true;
    });
  },
});

async function answer(message: PanelMessage) {
  switch (message.type) {
    case 'page:detect':
      await waitUntil(
        document,
        () => !isLoading(document) && detectPage(document).pageType !== 'UNKNOWN',
        DETECT_TIMEOUT_MS,
      );
      return detectPage(document);
    case 'page:extract':
      return extract(document, message.kind, EXTRACT_TIMEOUT_MS);
    case 'page:describe':
      return describeStructure(document);
  }
}
