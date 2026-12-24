import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

/** A window of a browser around a screenshot or a preview. */
const browserFrame = definePrimitive({
  name: "browser-frame",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}), header: slot({}) }),
});

createParts(browserFrame, {
  root: "rb-browser-frame",
  header: "rb-browser-frame-header",
});
