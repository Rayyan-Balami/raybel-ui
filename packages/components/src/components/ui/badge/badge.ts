import { definePrimitive } from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/** A small label. */
const badge = definePrimitive({
  name: "badge",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(badge, {
  root: {
    tag: "rb-badge",
    target: wrappedChild('[data-slot="badge"]'),
    display: "contents",
  },
});
