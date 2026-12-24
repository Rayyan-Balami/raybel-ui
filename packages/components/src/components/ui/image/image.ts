import { defineElement } from "@/lib/ui/define";

/**
 * Wire one [data-ui="image"] root, which is the <img> itself: data-loaded fades it in.
 * A broken image never shows: no broken-image icon, and an Avatar can fall back to its initials.
 */
function createImage(root: HTMLElement): () => void {
  const image = root as HTMLImageElement;

  // Also runs when src changes later, so a broken new image is hidden.
  const sync = () =>
    image.toggleAttribute(
      "data-loaded",
      image.complete && image.naturalWidth > 0,
    );
  image.addEventListener("load", sync);
  image.addEventListener("error", sync);
  // A cached image may have loaded before this script ran.
  sync();

  return () => {
    image.removeEventListener("load", sync);
    image.removeEventListener("error", sync);
    image.removeAttribute("data-loaded");
  };
}

defineElement("image", { bind: createImage, child: "img" });
