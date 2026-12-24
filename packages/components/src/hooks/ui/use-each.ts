/** Run `setup` once on every element matching `selector`, including those added to the page later. */
export function useEach<T extends Element = HTMLElement>(
  selector: string,
  setup: (element: T) => void,
) {
  const done = new WeakSet<Element>();
  const scan = () => {
    for (const element of document.querySelectorAll<T>(selector)) {
      if (done.has(element)) continue;
      done.add(element);
      setup(element);
    }
  };
  scan();
  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  return { stop: () => observer.disconnect() };
}
