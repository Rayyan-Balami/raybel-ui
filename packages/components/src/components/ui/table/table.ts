import { definePrimitive } from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/** A table that scrolls sideways when it is wider than its place. */
const table = definePrimitive({
  name: "table",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}), scroller: slot({}) }),
});

createParts(table, {
  root: { tag: "rb-table", target: wrappedChild("table"), display: "contents" },
  scroller: "rb-table-scroller",
});
