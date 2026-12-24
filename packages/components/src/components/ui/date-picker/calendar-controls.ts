import "@ui-sdk/web/combobox";
import "@ui-sdk/web/date-picker";
import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";
import { onPropertySet } from "@/lib/ui/utils";
import { defaultCalendarYearSpan } from "./months";

type DatePickerRoot = HTMLElement & {
  month?: string;
  min?: string;
  max?: string;
};

type ValueElement = HTMLElement & { value?: string | null };

const parseYear = (iso: string | undefined, fallback: number) => {
  const year = Number(iso?.slice(0, 4));
  return Number.isFinite(year) ? year : fallback;
};

const yearsForPicker = (picker: DatePickerRoot, focusYear: number) => {
  const now = focusYear || new Date().getFullYear();
  const min = parseYear(picker.min, now - defaultCalendarYearSpan);
  const max = parseYear(picker.max, now + defaultCalendarYearSpan);
  const from = Math.min(min, max);
  const to = Math.max(min, max);
  const years: string[] = [];
  for (let year = from; year <= to; year++) years.push(String(year));
  return years;
};

const monthFromPicker = (picker: DatePickerRoot) =>
  picker.month ||
  picker.getAttribute("month") ||
  picker.getAttribute("default-month") ||
  `${new Date().getFullYear()}-01`;

// Setting a value in code fires no event, so the trigger's text is written here too.
const showValue = (box: ValueElement, value: string) => {
  box.value = value;
  const label = box.querySelector("[data-combobox-label]");
  const item = box.querySelector(`ui-combobox-item[value="${value}"]`);
  if (!(label && item)) return;
  label.textContent = item.getAttribute("label");
  label.removeAttribute("data-placeholder");
};

const syncComboboxes = (
  monthBox: ValueElement,
  yearBox: ValueElement,
  monthIso: string,
) => {
  const [year, month] = monthIso.split("-");
  if (month) showValue(monthBox, month);
  if (year) showValue(yearBox, year);
};

const ensureYearItems = (
  yearBox: HTMLElement,
  picker: DatePickerRoot,
  focusYear: number,
) => {
  const list = yearBox.querySelector("ui-combobox-list");
  // Built again when the calendar leaves the years listed.
  if (!list || list.querySelector(`ui-combobox-item[value="${focusYear}"]`))
    return;
  for (const item of list.querySelectorAll("ui-combobox-item")) item.remove();

  const row = yearBox.querySelector<HTMLTemplateElement>(
    "template[data-date-picker-item]",
  )?.content.firstElementChild;
  if (!row) return;

  for (const year of yearsForPicker(picker, focusYear)) {
    const item = row.cloneNode(true) as HTMLElement;
    item.setAttribute("value", year);
    item.setAttribute("label", year);
    const text = item.querySelector("ui-combobox-item-text");
    if (text) text.textContent = year;
    list.append(item);
  }
};

/** Keep a header combobox's events to itself, so they are not read as the picker's. */
const contain = (box: HTMLElement, signal: AbortSignal) => {
  for (const type of ["input", "change", "valuechange"])
    box.parentElement?.addEventListener(
      type,
      (event) => event.stopPropagation(),
      { signal },
    );
};

const wire = (content: HTMLElement, signal: AbortSignal) => {
  const picker = content.closest<DatePickerRoot>("ui-date-picker");
  if (!picker) return;

  const monthBox = content.querySelector<ValueElement>(
    "[data-date-picker-month] ui-combobox",
  );
  const yearBox = content.querySelector<HTMLElement>(
    "[data-date-picker-year] ui-combobox",
  );
  if (!monthBox || !yearBox) return;
  contain(monthBox, signal);
  contain(yearBox, signal);

  const initial = monthFromPicker(picker);
  const focusYear = parseYear(initial, new Date().getFullYear());
  ensureYearItems(yearBox, picker, focusYear);
  syncComboboxes(monthBox, yearBox as ValueElement, initial);

  picker.addEventListener(
    "monthchange",
    (event) => {
      const monthIso = (event as CustomEvent<{ value: string }>).detail.value;
      const year = parseYear(monthIso, focusYear);
      ensureYearItems(yearBox, picker, year);
      syncComboboxes(monthBox, yearBox as ValueElement, monthIso);
    },
    { signal },
  );

  // Setting the month in code fires no monthchange.
  signal.addEventListener(
    "abort",
    onPropertySet(picker, "month", () => {
      const month = monthFromPicker(picker);
      ensureYearItems(yearBox, picker, parseYear(month, focusYear));
      syncComboboxes(monthBox, yearBox as ValueElement, month);
    }),
  );

  monthBox.addEventListener(
    "valuechange",
    (event) => {
      const month = (event as CustomEvent<{ value: string | null }>).detail
        .value;
      if (!month) return;
      const [year] = monthFromPicker(picker).split("-");
      picker.month = `${year}-${month}`;
    },
    { signal },
  );

  yearBox.addEventListener(
    "valuechange",
    (event) => {
      const year = (event as CustomEvent<{ value: string | null }>).detail
        .value;
      if (!year) return;
      const [, month] = monthFromPicker(picker).split("-");
      picker.month = `${year}-${month ?? "01"}`;
    },
    { signal },
  );
};

/** Keeps the month and year comboboxes of the `ui-date-picker-content` it sits in. */
const datePickerCalendar = definePrimitive({
  name: "date-picker-calendar",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({
    root: slot({
      bind: (el) => {
        const listeners = new AbortController();
        wire(el.parentElement as HTMLElement, listeners.signal);
        return () => listeners.abort();
      },
    }),
  }),
});

createParts(datePickerCalendar, { root: "rb-date-picker-calendar" });
