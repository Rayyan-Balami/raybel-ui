import { definePrimitive } from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/** What a list or page shows when there is nothing in it yet. */
const empty = definePrimitive({
  name: "empty",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({
    root: slot({}),
    content: slot({}),
    description: slot({}),
    header: slot({}),
    media: slot({}),
    title: slot({}),
  }),
});

createParts(empty, {
  root: "rb-empty",
  content: "rb-empty-content",
  description: {
    tag: "rb-empty-description",
    target: wrappedChild("p"),
    display: "contents",
  },
  header: "rb-empty-header",
  media: "rb-empty-media",
  title: "rb-empty-title",
});
