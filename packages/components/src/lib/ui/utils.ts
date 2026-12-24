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

/** Attributes that stop password managers offering to fill a field that holds no credential. */
export const passwordManagerIgnore = {
  "data-1p-ignore": true,
  "data-bwignore": true,
  "data-lpignore": "true",
  "data-form-type": "other",
};

/** Classes for Label and FieldLabel: every label does something when clicked, unless its control is off. */
export const labelCursorClass =
  "cursor-pointer has-data-disabled:cursor-default data-disabled:cursor-default";

/**
 * In a label, a checkbox, radio or switch takes exactly the first line, however the label is
 * aligned. The control sets `--control-size` to its own height.
 */
export const inLabelClass =
  "[:is(label,[data-slot=label])>&]:self-start [:is(label,[data-slot=label])>&]:my-[calc((1lh-var(--control-size))/2)]!";

let quietLabels = false;

/**
 * A label focuses its checkbox, switch or radio from script, which browsers ring like keyboard
 * focus. Focusing it first, without the ring, leaves the label's own call nothing to do.
 */
export function quietLabelFocus() {
  if (quietLabels) return;
  quietLabels = true;
  const toggle = "[role=checkbox], [role=switch], [role=radio]";
  document.addEventListener(
    "click",
    (event) => {
      // A click without a detail came from the keyboard or from code.
      if (!event.detail) return;
      const label = (event.target as Element).closest(
        "ui-label, ui-field-label",
      );
      if (!label) return;
      const id = label.getAttribute("for");
      const root = id ? document.getElementById(id) : label;
      const control = root?.matches(toggle)
        ? root
        : root?.querySelector(toggle);
      (control as HTMLElement | null | undefined)?.focus({
        focusVisible: false,
        preventScroll: true,
      } as FocusOptions);
    },
    true,
  );
}
