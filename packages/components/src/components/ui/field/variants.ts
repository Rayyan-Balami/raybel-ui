/** Height and text size shared by every form field. */
export type FieldSize = "xs" | "sm" | "default" | "lg";

/** Height and padding for Input-sized fields. */
export const fieldSizeClass: Record<FieldSize, string> = {
  xs: "h-7 px-2 text-xs",
  sm: "h-8 px-2.5 text-sm",
  default: "h-9 px-3 text-sm",
  lg: "h-10 px-4 text-base",
};

/** Min height and padding for Textarea. */
export const fieldAreaSizeClass: Record<FieldSize, string> = {
  xs: "min-h-16 px-2 py-1 text-xs",
  sm: "min-h-20 px-2.5 py-1.5 text-sm",
  default: "min-h-24 px-3 py-2 text-sm",
  lg: "min-h-32 px-4 py-3 text-base",
};

/** Shared chrome for Input and Textarea. Size classes stay on the control. */
export const fieldControlClass =
  "w-full rounded-md border border-input bg-card text-foreground placeholder:text-muted-foreground " +
  "transition-colors duration-(--duration-ui) ease-[var(--ease-in)] not-disabled:not-focus:not-aria-invalid:not-user-invalid:hover:border-border-hover motion-reduce:transition-none " +
  "outline-none " +
  "aria-invalid:border-destructive user-invalid:border-destructive disabled:cursor-default disabled:opacity-40";

/** Inputs keep a strong border for as long as they are focused. */
export const fieldFocusClass = "focus:border-border-strong";
