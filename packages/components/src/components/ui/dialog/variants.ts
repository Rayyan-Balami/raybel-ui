import { cn } from "@/lib/ui/utils";

/** Open and close motion of the dialog panel. web.css draws and places it. */
export const dialogContentClass = cn(
  "rounded-lg wrap-break-word data-[presentation=sheet]:rounded-b-none origin-(--transform-origin) data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0",
  "transition-[opacity,scale] duration-(--duration-in) ease-[var(--ease-in)] motion-reduce:transition-none",
);

/** Blur and fade of the dim layer under `DialogContent`. */
export const dialogBackdropClass = cn(
  "bg-black/50 backdrop-blur-xs data-starting-style:opacity-0 data-ending-style:opacity-0",
  "transition-opacity duration-(--duration-in) ease-[var(--ease-in)] motion-reduce:transition-none",
);
