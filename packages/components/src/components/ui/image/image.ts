import { definePrimitive, type Store } from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

/** Also false for a broken image, so it never shows: no broken-image icon, and an Avatar falls back to its initials. */
function read(el: EventTarget | null, store: Store<{ loaded: boolean }>) {
  const image = el as HTMLImageElement;
  store.set({ loaded: image.complete && image.naturalWidth > 0 });
}

/** An `<img>` that fades in once it has loaded. */
const image = definePrimitive({
  name: "image",
  state: () => ({ loaded: false }),
  api: () => ({}),
  slots: (slot) => ({
    root: slot({
      attrs: (state) => ({ "data-loaded": state.loaded ? "" : undefined }),
      // These also run when src changes later, so a broken new image is hidden.
      on: {
        load: (event, { store }) => read(event.target, store),
        error: (event, { store }) => read(event.target, store),
      },
      // A cached image may have loaded before this script ran.
      bind: (el, part) => read(el, part.store),
    }),
  }),
});

createParts(image, {
  root: { tag: "rb-image", target: wrappedChild("img"), display: "contents" },
});
