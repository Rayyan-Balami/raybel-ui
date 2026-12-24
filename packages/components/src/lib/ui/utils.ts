import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge class names, letting later Tailwind classes win over earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Unique, stable-enough id for a component instance rendered on the server. */
export function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Runs `after` now and whenever code sets `element[property]`, which fires no event.
 * Returns what undoes it.
 */
export function onPropertySet(
  element: HTMLElement,
  property: string,
  after: () => void,
) {
  let stopped = false;
  let undo = () => {};
  void customElements.whenDefined(element.localName).then(() => {
    if (stopped) return;
    const own = Object.getOwnPropertyDescriptor(element, property);
    let owner = element;
    let found: PropertyDescriptor | undefined;
    while (!found && owner) {
      found = Object.getOwnPropertyDescriptor(owner, property);
      owner = Object.getPrototypeOf(owner);
    }
    if (!found?.set) return;
    const { get, set } = found;
    Object.defineProperty(element, property, {
      configurable: true,
      get: () => get?.call(element),
      set: (value: unknown) => {
        set.call(element, value);
        after();
      },
    });
    undo = () => {
      if (own) Object.defineProperty(element, property, own);
      else delete (element as unknown as Record<string, unknown>)[property];
    };
    after();
  });
  return () => {
    stopped = true;
    undo();
  };
}
