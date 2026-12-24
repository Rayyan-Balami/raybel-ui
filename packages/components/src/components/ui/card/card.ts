import { definePrimitive } from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/** A surface that groups related content. */
const card = definePrimitive({
  name: "card",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({
    root: slot({}),
    action: slot({}),
    content: slot({}),
    description: slot({}),
    footer: slot({}),
    header: slot({}),
    title: slot({}),
  }),
});

createParts(card, {
  root: "rb-card",
  action: "rb-card-action",
  content: "rb-card-content",
  description: {
    tag: "rb-card-description",
    target: wrappedChild("p"),
    display: "contents",
  },
  footer: "rb-card-footer",
  header: "rb-card-header",
  title: "rb-card-title",
});
