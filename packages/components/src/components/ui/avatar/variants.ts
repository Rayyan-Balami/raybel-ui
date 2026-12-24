/** Diameter, text size and icon size of an avatar. */
export type AvatarSize = "xs" | "sm" | "default" | "lg";

/** The circle, by size. Text and icon sizes are set here and inherited by the fallback. */
export const avatarSizeClass: Record<AvatarSize, string> = {
  xs: "size-5 text-[0.625rem] [&_svg]:size-3",
  sm: "size-6 text-xs [&_svg]:size-3.5",
  default: "size-8 text-sm [&_svg]:size-4",
  lg: "size-10 text-base [&_svg]:size-5",
};

/**
 * The circle every avatar shares. The image and fallback clip themselves to the
 * circle so a badge can sit on the corner.
 */
export const avatarClass =
  "group/avatar relative isolate inline-flex shrink-0 select-none overflow-visible rounded-full border border-border align-middle " +
  // Until the script runs, an image and its fallback would sit side by side.
  "[&:not(:defined):has(>img)>ui-avatar-fallback]:hidden";
