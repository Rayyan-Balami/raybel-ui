import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

/** A message that stands out on the page. */
const alert = definePrimitive({
  name: "alert",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({
    root: slot({}),
    action: slot({}),
    description: slot({}),
    title: slot({}),
  }),
});

createParts(alert, {
  root: "rb-alert",
  action: "rb-alert-action",
  description: "rb-alert-description",
  title: "rb-alert-title",
});
