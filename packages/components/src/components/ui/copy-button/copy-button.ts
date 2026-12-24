import { announce, definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/web";

/** How long the button says it has copied, in milliseconds. */
const SHOWN = 2000;

type CopyButtonOptions = {
  /** What is copied. */
  text?: string;
  /** Fired as `copy` once the text is on the clipboard. */
  onCopy?: (text: string) => void;
};

/** A button that copies `text`, and shows `data-copied` for a moment. */
const copyButton = definePrimitive({
  name: "copy-button",
  options: { text: "string", onCopy: "callback" },
  state: (_options: CopyButtonOptions) => ({ copied: false }),
  api: (context) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    context.onDestroy(() => clearTimeout(timer));
    return {
      async copy() {
        const { text = "", onCopy } = context.options();
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // The browser refused, or the page is not on https: say nothing rather than claim a copy.
          return;
        }
        clearTimeout(timer);
        context.store.set({ copied: true });
        announce("Copied");
        onCopy?.(text);
        timer = setTimeout(() => context.store.set({ copied: false }), SHOWN);
      },
    };
  },
  slots: (slot) => ({
    root: slot({
      attrs: (state) => ({ "data-copied": state.copied ? "" : undefined }),
      // The root has no box of its own: the click comes from the button inside.
      on: { click: (_event, { api }) => api.copy() },
    }),
  }),
});

createParts(copyButton, { root: "rb-copy-button" });
