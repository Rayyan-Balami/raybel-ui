import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

/** A placeholder shaped like the content that is loading. */
const skeleton = definePrimitive({
  name: "skeleton",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(skeleton, {
  root: "rb-skeleton",
});
