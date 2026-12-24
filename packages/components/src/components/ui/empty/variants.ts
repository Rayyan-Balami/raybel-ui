/** "icon" puts the media in a tile. "default" leaves it as it is, for an avatar or a picture. */
export type EmptyMediaVariant = "default" | "icon";

/** The media above an empty state's title. */
export const emptyMediaClass: Record<EmptyMediaVariant, string> = {
  default: "",
  icon: "size-10 rounded-md bg-muted text-foreground [&_svg]:size-5",
};
