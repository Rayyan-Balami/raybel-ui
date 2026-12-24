import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

/** The title and description at the top of a Dialog. */
const dialogHeader = definePrimitive({
  name: "dialog-header",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(dialogHeader, {
  root: "rb-dialog-header",
});

/** The actions at the bottom of a Dialog. */
const dialogFooter = definePrimitive({
  name: "dialog-footer",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(dialogFooter, {
  root: "rb-dialog-footer",
});
