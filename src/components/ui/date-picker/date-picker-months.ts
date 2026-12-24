/** Month options for calendar header comboboxes (ISO month number values). */
export const calendarMonthOptions = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
] as const;

/** Default year list when the picker has no `min` / `max`. */
export const defaultCalendarYearSpan = 10;

/** Header combobox widths. They fit the longest text, "September" and a four-digit year. */
export const calendarHeaderComboboxWidthClass = {
  month: "w-28",
  year: "w-18",
};

/** Stack combobox lists (month, year, quick options) above the date-picker popover (`z-50`). */
export const calendarComboboxContentClass = "z-[60]";
