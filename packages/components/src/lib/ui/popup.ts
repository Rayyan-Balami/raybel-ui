import { cn } from "@/lib/ui/utils";

/** Vertical stack for grouped list rows (combobox list, select groups). */
export const listStackClass = "flex flex-col gap-px";

/** Shared size for Select and Combobox lists. The popup has no padding; the list inside pads. Width follows the trigger, then the options. */
export const listPanelClass =
  "max-h-[min(var(--available-height),20rem)] w-auto min-w-(--anchor-width) gap-px p-0";

/** Inner scroller for a list panel. The panel keeps the border; this carries the fade. */
export const listScrollerClass =
  "scroll-fade-y scrollbar-thin flex min-h-0 flex-1 flex-col gap-px overflow-y-auto overscroll-contain p-1.5";

/** A rule across a list popup, edge to edge: -mx matches the list's padding. It never shrinks. */
export const listSeparatorClass = "-mx-1.5 my-1.5 h-px shrink-0 bg-border";

/** Row style: "destructive" for actions such as delete. */
export type ListItemVariant = "default" | "destructive";

// The highlight fill shows where the keyboard is, so the SDK's ring on top of it is turned off.
const listItemBase =
  "cursor-pointer rounded-sm py-1 outline-none data-disabled:cursor-default data-disabled:opacity-40 aria-disabled:cursor-default aria-disabled:opacity-40";

const listItemVariant: Record<ListItemVariant, string> = {
  default: "",
  destructive:
    "bg-destructive/10 text-destructive data-highlighted:bg-destructive/20 data-highlighted:text-destructive",
};

/**
 * Link rows (`MenuItem asChild`, `CommandItem asChild`). The wrapper draws no box, so the look has
 * to be set on the link itself, or it keeps the plain link underline and corners.
 */
export const listLinkClass =
  "[&>a]:outline-none [&>a]:cursor-pointer [&>a]:rounded-sm [&>a]:text-inherit [&>a]:no-underline [&>a]:[corner-shape:inherit]";

/** Shared row chrome for Select, Combobox, Menu and Command items. */
export function listItemVariants(
  opts: { variant?: ListItemVariant; class?: string } = {},
) {
  const { variant = "default" } = opts;
  return cn(listItemBase, listItemVariant[variant], opts.class);
}

/** Shared label chrome for list groups. */
export const listGroupLabelClass =
  "px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground select-none";

/** Every popup: white surface, soft shadow, and it grows out of its trigger as it fades. */
export const popupClass = [
  "border-border bg-popover text-popover-foreground shadow-popup",
  "data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0",
  "transition-[opacity,scale] duration-(--duration-in) ease-[var(--ease-in)] motion-reduce:transition-none",
].join(" ");

/**
 * Diamond that points a popup at its trigger. UI-SDK places it along the edge; this puts it on the
 * edge that faces the trigger, with a border on the two sides that show.
 */
export const popupArrowClass = [
  "absolute size-2 rotate-45 border-border bg-popover",
  "data-[side=bottom]:-top-[4.5px] data-[side=bottom]:border-t data-[side=bottom]:border-l",
  "data-[side=top]:-bottom-[4.5px] data-[side=top]:border-r data-[side=top]:border-b",
  "data-[side=left]:-right-[4.5px] data-[side=left]:border-t data-[side=left]:border-r",
  "data-[side=right]:-left-[4.5px] data-[side=right]:border-b data-[side=right]:border-l",
].join(" ");
