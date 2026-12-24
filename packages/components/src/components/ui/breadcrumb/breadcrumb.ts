import { definePrimitive } from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/** The trail of pages above the current one. */
const breadcrumb = definePrimitive({
  name: "breadcrumb",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({
    root: slot({}),
    ellipsis: slot({}),
    item: slot({}),
    link: slot({}),
    list: slot({}),
    page: slot({}),
    separator: slot({}),
  }),
});

createParts(breadcrumb, {
  root: "rb-breadcrumb",
  ellipsis: "rb-breadcrumb-ellipsis",
  item: "rb-breadcrumb-item",
  link: {
    tag: "rb-breadcrumb-link",
    target: wrappedChild("a"),
    display: "contents",
  },
  list: {
    tag: "rb-breadcrumb-list",
    target: wrappedChild("ol"),
    display: "contents",
  },
  page: "rb-breadcrumb-page",
  separator: "rb-breadcrumb-separator",
});
