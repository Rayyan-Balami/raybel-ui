import { type FieldSize, fieldSizeClass } from "@/components/ui/field/variants";
import { cn } from "@/lib/ui/utils";

/** Native control styles for `variant="panel"`. */
export function comboboxPanelInputVariants(
  opts: { size?: FieldSize; class?: string } = {},
) {
  const { size = "default" } = opts;
  return cn(
    "w-full border-0 bg-transparent text-foreground shadow-none outline-none select-none",
    "rounded-none placeholder:text-muted-foreground focus-visible:outline-none",
    "disabled:cursor-default disabled:opacity-40",
    "aria-invalid:text-destructive user-invalid:text-destructive",
    fieldSizeClass[size],
    opts.class,
  );
}

/** Panel search row on `ComboboxContent` (divider on `ui-combobox-input`, not the `<input>`). */
export const comboboxContentInputSlotClass =
  "[&>ui-combobox-input]:flex [&>ui-combobox-input]:w-full [&>ui-combobox-input]:min-w-0 [&>ui-combobox-input]:shrink-0 [&>ui-combobox-input]:border-b [&>ui-combobox-input]:border-border [&_ui-combobox-input_input]:rounded-none [&_ui-combobox-input_input]:border-0 [&_ui-combobox-input_input]:bg-transparent [&_ui-combobox-input_input]:shadow-none";
