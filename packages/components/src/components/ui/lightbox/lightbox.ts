import { definePrimitive, type PrimitiveContext, selects } from "@ui-sdk/core";
import { createParts, wrappedButton } from "@ui-sdk/web";
import { createStage, type Stage } from "./stage";

/** What the lightbox reads from its attributes, and what it reports. */
export type LightboxOptions = {
  /** Which way the items go. */
  direction?: "freeform" | "horizontal" | "vertical";
  /** Pixels kept free around the enlarged content. */
  margin?: number;
  /** Keep the original's corners on the enlarged content. */
  rounded?: boolean;
  /** Keep the original's border on the enlarged content. */
  bordered?: boolean;
  /** Whether going past an end comes round to the other. */
  loop?: boolean;
  /** Whether the content can be zoomed and panned. */
  zoom?: boolean;
  /** Whether a click on the empty space closes it. */
  closeOnOutsidePress?: boolean;
  /** Whether the sidebar starts open on a wide screen. */
  defaultSidebarOpen?: boolean;
  /** Fired as `openchange`. Cancel it to keep the lightbox as it is. */
  onOpenChange?: (open: boolean) => void;
  /** Fired as `indexchange` when another item comes up. */
  onIndexChange?: (index: number) => void;
};

/** What the controls show. */
export type LightboxState = {
  loop: boolean;
  open: boolean;
  index: number;
  /** How many triggers the group has, read on every opening. */
  total: number;
  /** Whether the sidebar is open. */
  sidebar: boolean;
  /** How far the content is zoomed: not at all, partly, or as far as it goes. */
  zoomed: "none" | "some" | "max";
};

/** A single item has nowhere to go and nothing to list. */
const alone = (state: LightboxState) => state.total < 2;
const atStart = (state: LightboxState) => !state.loop && state.index === 0;
const atEnd = (state: LightboxState) =>
  !state.loop && state.index === state.total - 1;
/** A boolean attribute: present or not. */
const flag = (on: boolean) => (on ? "" : undefined);

function api(
  context: PrimitiveContext<LightboxOptions, LightboxState, string>,
) {
  const { store } = context;
  let stage: Stage | undefined;
  return {
    /** Start the motion on the root element. Returns what stops it. */
    mount(root: HTMLElement) {
      stage = createStage(root, context);
      return () => {
        stage?.destroy();
        stage = undefined;
      };
    },
    /** Enlarge the content of one trigger of the group. */
    open: (trigger: HTMLElement, event?: Event) => stage?.open(trigger, event),
    /** Fly the content home and close. */
    close: (event?: Event) => stage?.close(event),
    previous: () => stage?.step(-1),
    next: () => stage?.step(1),
    /** Show the item at `index`. */
    goTo: (index: number) => stage?.goTo(index),
    toggleSidebar: () => stage?.setSidebar(!store.get().sidebar),
    closeSidebar: () => stage?.setSidebar(false),
    zoomIn: () => stage?.zoomIn(),
    zoomOut: () => stage?.zoomOut(),
    fit: () => stage?.fit(),
  };
}

type Api = ReturnType<typeof api>;

/**
 * One of the Lightbox's buttons. It is disabled when `disabled` says so, and then hands its
 * focus to the dialog, which would otherwise drop it to the page.
 */
function control(
  press: (api: Api, event?: Event) => void,
  disabled: (state: LightboxState) => boolean = () => false,
  hidden: (state: LightboxState) => boolean = () => false,
) {
  return {
    attrs: (state: LightboxState) => ({
      disabled: flag(disabled(state)),
      hidden: flag(hidden(state)),
    }),
    press: ({ api }: { api: Api }, event?: Event) => press(api, event),
    bind: (
      el: HTMLElement,
      part: {
        store: {
          get: () => LightboxState;
          subscribe: (listener: () => void) => () => void;
        };
      },
    ) =>
      part.store.subscribe(() => {
        if (disabled(part.store.get()) && document.activeElement === el)
          el.closest<HTMLElement>('[data-part="content"]')?.focus();
      }),
  };
}

/**
 * A group of triggers that enlarge in place. The state here drives every control; stage.ts
 * moves the content.
 */
const lightbox = definePrimitive({
  name: "lightbox",
  options: {
    direction: "string",
    margin: "number",
    rounded: "boolean",
    bordered: "boolean",
    loop: "boolean",
    zoom: "boolean",
    closeOnOutsidePress: "boolean",
    defaultSidebarOpen: "boolean",
    onOpenChange: "callback",
    onIndexChange: "callback",
  },
  state: (options: LightboxOptions): LightboxState => ({
    loop: options.loop ?? true,
    open: false,
    index: 0,
    total: 0,
    sidebar: false,
    zoomed: "none",
  }),
  api,
  agent: { actions: ["close", "next", "previous", "goTo"] },
  slots: (slot) => ({
    root: slot({ bind: (el, part) => part.api.mount(el) }),
    trigger: slot({
      press: ({ api, el }, event) => {
        if (el) api.open(el, event);
      },
    }),
    frame: slot({}),
    count: slot({
      attrs: (state) => ({ hidden: flag(alone(state)) }),
      bind: (el, part) => {
        const write = () => {
          const { index, total } = part.store.get();
          el.textContent = total ? `${index + 1} / ${total}` : "";
        };
        write();
        return part.store.subscribe(write);
      },
    }),
    sidebar: slot({
      attrs: (state) => ({
        "data-open": flag(state.sidebar),
        inert: flag(!state.sidebar),
        hidden: flag(alone(state)),
      }),
    }),
    "sidebar-backdrop": slot({ press: ({ api }) => api.closeSidebar() }),
    "sidebar-trigger": slot({
      attrs: (state) => ({
        "aria-expanded": String(state.sidebar),
        hidden: flag(alone(state)),
      }),
      press: ({ api }) => api.toggleSidebar(),
    }),
    // The thumbnails. content.ts makes one per item in the sidebar.
    "item-trigger": slot<{ value: number }>({
      props: { value: "number" },
      // A change of item reaches only the thumbnail it leaves and the one it lands on.
      selects: selects({ index: ({ props }) => [props.value] }),
      attrs: (state, { props }) => ({
        "data-active": flag(state.index === props.value),
        "aria-current": state.index === props.value ? "true" : undefined,
      }),
      press: ({ api, props }) => api.goTo(props.value),
    }),
    toolbar: slot({}),
    "fit-trigger": slot(
      control(
        (api) => api.fit(),
        (state) => state.zoomed === "none",
      ),
    ),
    "zoom-in-trigger": slot(
      control(
        (api) => api.zoomIn(),
        (state) => state.zoomed === "max",
      ),
    ),
    "zoom-out-trigger": slot(
      control(
        (api) => api.zoomOut(),
        (state) => state.zoomed === "none",
      ),
    ),
    nav: slot({ attrs: (state) => ({ hidden: flag(alone(state)) }) }),
    "prev-trigger": slot(control((api) => api.previous(), atStart, alone)),
    "next-trigger": slot(control((api) => api.next(), atEnd, alone)),
    "close-trigger": slot({ press: ({ api }, event) => api.close(event) }),
  }),
});

/** A part that is the button inside it. */
const button = (tag: string) => ({
  tag,
  target: wrappedButton,
  display: "contents" as const,
});

createParts(lightbox, {
  root: {
    tag: "rb-lightbox",
    defaults: { loop: true, zoom: true, closeOnOutsidePress: true },
    api: ["close", "next", "previous", "goTo"],
  },
  trigger: button("rb-lightbox-trigger"),
  frame: "rb-lightbox-frame",
  count: "rb-lightbox-count",
  sidebar: "rb-lightbox-sidebar",
  "sidebar-backdrop": "rb-lightbox-sidebar-backdrop",
  "sidebar-trigger": button("rb-lightbox-sidebar-trigger"),
  "item-trigger": button("rb-lightbox-item-trigger"),
  toolbar: "rb-lightbox-toolbar",
  "fit-trigger": button("rb-lightbox-fit-trigger"),
  "zoom-in-trigger": button("rb-lightbox-zoom-in-trigger"),
  "zoom-out-trigger": button("rb-lightbox-zoom-out-trigger"),
  nav: "rb-lightbox-nav",
  "prev-trigger": button("rb-lightbox-prev-trigger"),
  "next-trigger": button("rb-lightbox-next-trigger"),
  "close-trigger": button("rb-lightbox-close-trigger"),
});
