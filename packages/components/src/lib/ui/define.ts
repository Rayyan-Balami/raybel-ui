import { definePrimitive } from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/**
 * Register `<rb-name>` as a UI-SDK primitive, for a component UI-SDK does not ship.
 * `bind` runs on each element as it joins the page and its cleanup runs as it leaves.
 * With `child`, the primitive binds to that element inside `<rb-name>`, for a native
 * element such as `img` that cannot be a custom element itself.
 */
export function defineElement(
  name: string,
  {
    bind,
    child,
  }: { bind?: (el: HTMLElement) => () => void; child?: string } = {},
) {
  const primitive = definePrimitive({
    name,
    state: () => ({}),
    api: () => ({}),
    slots: (slot) => ({ root: slot({ bind }) }),
  });
  createParts(primitive, {
    root: child
      ? { tag: `rb-${name}`, target: wrappedChild(child), display: "contents" }
      : `rb-${name}`,
  });
}
