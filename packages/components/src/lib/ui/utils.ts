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

/** Run `after` whenever code sets `element[property]`, which fires no event. */
export function onPropertySet(
  element: HTMLElement,
  property: string,
  after: () => void,
) {
  void customElements.whenDefined(element.localName).then(() => {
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
    after();
  });
}
