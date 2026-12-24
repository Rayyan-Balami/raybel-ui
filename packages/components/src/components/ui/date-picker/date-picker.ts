import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

/** The month and year controls above the calendar. */
const datePickerHeader = definePrimitive({
  name: "date-picker-header",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}) }),
});

createParts(datePickerHeader, {
  root: "rb-date-picker-header",
});
