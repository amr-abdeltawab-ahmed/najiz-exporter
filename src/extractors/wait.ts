/**
 * Waits until the page has been still for `quietMs` and `ready` holds, or the timeout.
 * Resolves with the last answer of `ready`. Only observes: it never triggers a request.
 */
export function waitUntil(
  doc: Document,
  ready: () => boolean,
  timeoutMs: number,
  quietMs = 400,
): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (value: boolean) => {
      clearTimeout(quiet);
      clearTimeout(deadline);
      observer.disconnect();
      resolve(value);
    };
    const settle = () => {
      if (ready()) finish(true);
    };
    const observer = new doc.defaultView!.MutationObserver(() => {
      clearTimeout(quiet);
      quiet = setTimeout(settle, quietMs);
    });

    let quiet = setTimeout(settle, quietMs);
    const deadline = setTimeout(() => finish(ready()), timeoutMs);
    observer.observe(doc, { subtree: true, childList: true, characterData: true, attributes: true });
  });
}
