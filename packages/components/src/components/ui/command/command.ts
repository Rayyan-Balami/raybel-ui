import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

/** The strip of key hints under a Command's list. */
const commandFooter = definePrimitive({
  name: "command-footer",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(commandFooter, {
  root: "rb-command-footer",
});
