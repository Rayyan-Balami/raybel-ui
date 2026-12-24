import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

/** A turning icon for work in progress. */
const spinner = definePrimitive({
  name: "spinner",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(spinner, {
  root: "rb-spinner",
});
