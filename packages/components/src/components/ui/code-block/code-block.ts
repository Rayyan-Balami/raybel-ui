import { createChange, definePrimitive } from "@ui-sdk/core";
import { createParts, wrappedButton } from "@ui-sdk/web";

type CodeBlockOptions = {
  /** Whether a collapsible block starts open. */
  defaultExpanded?: boolean;
  /** Fired as `expandedchange` when Show more or Show less is pressed. */
  onExpandedChange?: (expanded: boolean) => void;
};

// Only code that overflows takes focus, so the arrow keys can scroll it. A block can hold
// several, one per tab, so this is kept on the element and not in the block's state.
function focusWhenScrolling(el: HTMLElement) {
  // A tabindex the page wrote is left alone.
  if (el.hasAttribute("tabindex")) return;
  const names = ["tabindex", "role", "aria-label"];
  const reset = () => {
    for (const name of names) el.removeAttribute(name);
  };
  const watch = new ResizeObserver(() => {
    const scrolls =
      el.scrollWidth > el.clientWidth + 1 ||
      // Collapsed code hides what is below, and keys cannot scroll to it.
      (el.scrollHeight > el.clientHeight + 1 &&
        getComputedStyle(el).overflowY !== "hidden");
    if (!scrolls) return reset();
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "Scrollable code");
  });
  watch.observe(el);
  if (el.firstElementChild) watch.observe(el.firstElementChild);
  return () => {
    watch.disconnect();
    reset();
  };
}

/** A block of code with Show more and Show less for `collapsible` content. */
const codeBlock = definePrimitive({
  name: "code-block",
  options: { defaultExpanded: "boolean", onExpandedChange: "callback" },
  state: (options: CodeBlockOptions) => ({
    expanded: options.defaultExpanded ?? false,
    // The collapsed code is all showing, so it needs no button.
    fits: false,
  }),
  api: (context) => {
    const change = createChange(context);
    return {
      toggle: (event?: Event) =>
        change("expanded", !context.store.get().expanded, {
          reason: "press",
          event,
        }),
    };
  },
  slots: (slot) => ({
    root: slot({
      attrs: (state) => ({
        "data-expanded": state.expanded ? "" : undefined,
      }),
    }),
    expand: slot({
      attrs: (state, part) => ({
        type: "button",
        "aria-expanded": String(state.expanded),
        "aria-controls": `${part.id}-content`,
      }),
      press: ({ api }) => api.toggle(),
    }),
    content: slot<{ collapsible?: boolean }>({
      props: { collapsible: "boolean" },
      // A block can hold several, one per tab: only the collapsible one is pointed at.
      attrs: (_state, part) => ({
        id: part.props.collapsible ? `${part.id}-content` : undefined,
      }),
      bind: (el, part) => {
        const stopFocus = focusWhenScrolling(el);
        if (!part.props.collapsible) return stopFocus;
        // It has no height yet inside a closed tab or <details>.
        const measure = () => {
          if (part.store.get().expanded) return;
          part.store.set({
            fits: el.clientHeight > 0 && el.scrollHeight <= el.clientHeight + 1,
          });
        };
        const fit = new ResizeObserver(measure);
        fit.observe(el);
        // Short code that started expanded keeps its size on "Show less", so it is measured here.
        let was = part.store.get().expanded;
        const stop = part.store.subscribe(() => {
          const { expanded } = part.store.get();
          if (was && !expanded) {
            el.scrollTop = 0;
            requestAnimationFrame(measure);
          }
          was = expanded;
        });
        return () => {
          fit.disconnect();
          stop();
          stopFocus?.();
        };
      },
    }),
    footer: slot({
      attrs: (state) => ({ hidden: state.fits ? "" : undefined }),
    }),
    actions: slot({}),
    header: slot({}),
    line: slot({}),
    title: slot({}),
  }),
});

createParts(codeBlock, {
  root: "rb-code-block",
  expand: {
    tag: "rb-code-block-expand",
    target: wrappedButton,
    display: "contents",
  },
  content: "rb-code-block-content",
  footer: "rb-code-block-footer",
  actions: "rb-code-block-actions",
  header: "rb-code-block-header",
  line: "rb-code-block-line",
  title: "rb-code-block-title",
});
