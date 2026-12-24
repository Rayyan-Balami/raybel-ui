import "@ui-sdk/web/date-picker";
import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

type Span = [Date, Date?];

/** The same day in another month, or that month's last day when it is shorter. */
const sameDay = (y: number, m: number, d: number) =>
  new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));

/** Each preset's dates, counted from today. A second date makes it a range. */
const spans: Record<string, (y: number, m: number, d: number) => Span> = {
  today: (y, m, d) => [new Date(y, m, d)],
  yesterday: (y, m, d) => [new Date(y, m, d - 1)],
  tomorrow: (y, m, d) => [new Date(y, m, d + 1)],
  "in-3-days": (y, m, d) => [new Date(y, m, d + 3)],
  "in-a-week": (y, m, d) => [new Date(y, m, d + 7)],
  "in-a-month": (y, m, d) => [sameDay(y, m + 1, d)],
  "in-a-year": (y, m, d) => [sameDay(y + 1, m, d)],
  "last-7-days": (y, m, d) => [new Date(y, m, d - 6), new Date(y, m, d)],
  "last-30-days": (y, m, d) => [new Date(y, m, d - 29), new Date(y, m, d)],
  "this-month": (y, m) => [new Date(y, m, 1), new Date(y, m + 1, 0)],
  "last-month": (y, m) => [new Date(y, m - 1, 1), new Date(y, m, 0)],
  "this-year": (y) => [new Date(y, 0, 1), new Date(y, 11, 31)],
  "last-year": (y) => [new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)],
};

const iso = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");

/** Put today's dates for this preset on its `ui-date-picker-preset`. */
const write = (button: HTMLElement, range: boolean) => {
  const now = new Date();
  const [start, end] = spans[button.dataset.datePreset ?? ""](
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  // In a range picker a single day is a range that starts and ends on it.
  const value = range ? `${iso(start)},${iso(end ?? start)}` : iso(start);
  button.closest("ui-date-picker-preset")?.setAttribute("value", value);
};

const wire = (list: HTMLElement, signal: AbortSignal) => {
  const picker = list.closest("ui-date-picker");
  const range = picker?.getAttribute("mode") === "range";
  const writeAll = () => {
    for (const button of list.querySelectorAll<HTMLElement>(
      "[data-date-preset]",
    ))
      write(button, range);
  };
  writeAll();
  // The day may have changed since the page loaded.
  picker?.addEventListener("openchange", writeAll, { signal });

  const box = list.querySelector<HTMLElement & { value?: string | null }>(
    "ui-combobox",
  );
  const label = box?.querySelector("[data-combobox-label]");
  if (!(box && label)) return;
  const placeholder = label.textContent?.trim() ?? "";
  box.addEventListener(
    "valuechange",
    (event) => {
      const id = (event as CustomEvent<{ value: string | null }>).detail.value;
      if (!id) return;
      list.querySelector<HTMLElement>(`[data-date-preset="${id}"]`)?.click();
      // An action, not a setting: show the placeholder again, so it can't go stale.
      queueMicrotask(() => {
        box.value = null;
        label.textContent = placeholder;
        label.toggleAttribute("data-placeholder", true);
      });
    },
    { signal },
  );
  // The options' own events are not the picker's.
  for (const type of ["input", "change", "valuechange"])
    list.addEventListener(type, (event) => event.stopPropagation(), { signal });
};

/** Dates offered as one press beside the calendar. */
const datePickerPresets = definePrimitive({
  name: "date-picker-presets",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({
    root: slot({
      bind: (el) => {
        const listeners = new AbortController();
        wire(el, listeners.signal);
        return () => listeners.abort();
      },
    }),
  }),
});

createParts(datePickerPresets, { root: "rb-date-picker-presets" });
