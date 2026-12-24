import { cn } from "@/lib/ui/utils";

/** Visual style of a button. */
export type ButtonVariant =
  | "default"
  | "brand"
  | "secondary"
  | "secondary-outline"
  | "outline"
  | "card"
  | "link"
  | "ghost"
  | "ghost-strong"
  | "destructive";

/** Height and padding. The icon sizes are square, for a button that holds only an icon. */
export type ButtonSize =
  "xs" | "sm" | "default" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg";

const base =
  "relative inline-flex cursor-pointer select-none items-center justify-center gap-2 max-w-full rounded-md border border-transparent text-sm font-medium no-underline " +
  "transition-[color,background-color,border-color,transform] duration-(--duration-ui) ease-[var(--ease-in)] " +
  "outline-none focus-visible:border-border-strong " +
  "not-disabled:not-data-disabled:active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 " +
  "disabled:cursor-not-allowed disabled:opacity-40 data-disabled:cursor-not-allowed data-disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 " +
  "has-[[data-icon=inline-start]]:ps-2.5 has-[[data-icon=inline-end]]:pe-2.5";

const variants: Record<ButtonVariant, string> = {
  default:
    "bg-primary border-primary text-primary-foreground not-disabled:not-data-disabled:hover:bg-primary/90 data-open:bg-primary/90 **:data-placeholder:text-current/70! **:data-[icon=inline-end]:text-current!",
  brand:
    "bg-brand border-brand text-brand-foreground not-disabled:not-data-disabled:hover:bg-brand/90 data-open:bg-brand/90 **:data-placeholder:text-current/70! **:data-[icon=inline-end]:text-current!",
  secondary:
    "border-secondary bg-secondary text-secondary-foreground not-disabled:not-data-disabled:hover:border-secondary-strong not-disabled:not-data-disabled:hover:bg-secondary-strong data-open:border-secondary-strong data-open:bg-secondary-strong",
  "secondary-outline":
    "border-border bg-secondary text-secondary-foreground not-disabled:not-data-disabled:hover:bg-secondary-strong data-open:bg-secondary-strong",
  outline:
    "border-input bg-card text-foreground not-disabled:not-data-disabled:hover:bg-muted data-open:bg-muted",
  card: "bg-card text-card-foreground not-disabled:not-data-disabled:hover:bg-muted data-open:bg-muted",
  link: "bg-transparent text-primary underline-offset-4 not-disabled:not-data-disabled:hover:underline data-open:underline not-disabled:not-data-disabled:active:scale-100",
  ghost:
    "bg-transparent not-disabled:not-data-disabled:hover:border-secondary not-disabled:not-data-disabled:hover:bg-secondary not-disabled:not-data-disabled:hover:text-secondary-foreground data-open:border-secondary data-open:bg-secondary data-open:text-secondary-foreground",
  "ghost-strong":
    "bg-transparent not-disabled:not-data-disabled:hover:border-secondary-strong not-disabled:not-data-disabled:hover:bg-secondary-strong not-disabled:not-data-disabled:hover:text-secondary-foreground data-open:border-secondary-strong data-open:bg-secondary-strong data-open:text-secondary-foreground",
  destructive:
    "bg-destructive/10 text-destructive not-disabled:not-data-disabled:hover:bg-destructive/20 data-open:bg-destructive/20",
};

const sizes: Record<ButtonSize, string> = {
  default: "min-h-9 px-4",
  // A set height: UI SDK gives a button 2rem, which a smaller minimum would not undo.
  xs: "h-7 gap-1 px-2 text-xs",
  sm: "min-h-8 px-3",
  lg: "min-h-10 px-6 text-base",
  icon: "size-9",
  "icon-xs": "size-7",
  "icon-sm": "size-8",
  "icon-lg": "size-10",
};

/** Classes for a button, or for a link that looks like one. */
export function buttonVariants(
  opts: { variant?: ButtonVariant; size?: ButtonSize; class?: string } = {},
) {
  const { variant = "default", size = "default" } = opts;
  return cn(base, variants[variant], sizes[size], opts.class);
}
