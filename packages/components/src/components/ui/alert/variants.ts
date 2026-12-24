/** Visual style of an alert. */
export type AlertVariant = "default" | "destructive";

/** Colours by variant. An <Icon> placed first gets a column of its own. */
export const alertClass: Record<AlertVariant, string> = {
  default: "text-card-foreground",
  destructive:
    "text-destructive [&_[data-slot=alert-description]]:text-destructive/90",
};
