import { cn } from "@/lib/ui/utils";

/** Visual style of a badge. */
export type BadgeVariant = "default" | "secondary" | "outline" | "destructive";

const base =
  "inline-flex w-fit max-w-full shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-sm border border-transparent px-2 py-0.5 text-xs font-medium no-underline [&_svg]:size-3 [&_svg]:shrink-0";

const variants: Record<BadgeVariant, string> = {
  default: "bg-primary text-primary-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  outline: "border-input bg-card text-foreground",
  destructive: "bg-destructive/10 text-destructive",
};

/** Classes for a badge. */
export function badgeVariants(
  opts: { variant?: BadgeVariant; class?: Parameters<typeof cn>[0] } = {},
) {
  const { variant = "default" } = opts;
  return cn(base, variants[variant], opts.class);
}
