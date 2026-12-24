import { definePrimitive } from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/** A key cap. */
const kbd = definePrimitive({
  name: "kbd",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(kbd, {
  root: { tag: "rb-kbd", target: wrappedChild("kbd"), display: "contents" },
});

/** Several keys pressed together. */
const kbdGroup = definePrimitive({
  name: "kbd-group",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(kbdGroup, {
  root: {
    tag: "rb-kbd-group",
    target: wrappedChild("kbd"),
    display: "contents",
  },
});
