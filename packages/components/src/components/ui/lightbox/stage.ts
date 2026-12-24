import { createChange, elements, type PrimitiveContext } from "@ui-sdk/core";
import { useBreakpoint } from "@/hooks/ui/use-breakpoint";
import { contentOf, copyOf, createThumbnails, labelOf } from "./content";
import { bindGestures, CONTENT, CONTROLS, PANELS } from "./gestures";
import type { LightboxOptions, LightboxState } from "./lightbox";
import { createZoom, MAX_ZOOM } from "./zoom";

// The motion of one lightbox: where the copy starts and lands, the two frames that take turns,
// the sidebar's room, zoom, keys and gestures. What the controls show is state, in lightbox.ts.

/** An element of this root by selector, skipping those of components nested inside it. */
function own<T extends HTMLElement = HTMLElement>(
  root: HTMLElement,
  selector: string,
): T | undefined {
  return [...root.querySelectorAll<T>(selector)].find(
    (el) => el.parentElement?.closest("rb-lightbox") === root,
  );
}

/**
 * Resolves when the CSS animations and transitions now running on these elements end,
 * or at once when none are. Durations live only in CSS: scripts wait on this, never on
 * a timer of their own.
 */
async function motionDone(...els: Array<Element | null | undefined>) {
  const running = els.flatMap((el) => el?.getAnimations() ?? []);
  await Promise.allSettled(running.map((a) => a.finished));
}

/** The `<ui-dialog>` element, as much of it as this script uses. */
type DialogElement = HTMLElement & { open: boolean };

/**
 * Focus the element without its focus event reaching the page: a tooltip on the trigger would
 * open for it, as if the user had tabbed there.
 */
function focusQuietly(el: HTMLElement | null) {
  const hush = (event: FocusEvent) => event.stopImmediatePropagation();
  window.addEventListener("focus", hush, true);
  window.addEventListener("focusin", hush, true);
  el?.focus({ preventScroll: true });
  window.removeEventListener("focus", hush, true);
  window.removeEventListener("focusin", hush, true);
}

/** Pixels an item travels when you move to another, as in Material's shared axis: a short move, with a fade. */
const TRAVEL = 30;
/** Pixels a press may move and still count as a click. */
const CLICK = 12;
/** Zoom of one press of + or -. */
const KEY_ZOOM = 1.5;
/** Pixels one Shift+arrow moves the zoomed content, toward the arrow. */
const PAN: Record<string, [number, number]> = {
  ArrowLeft: [-120, 0],
  ArrowRight: [120, 0],
  ArrowUp: [0, -120],
  ArrowDown: [0, 120],
};
/** Run one root's motion. Returns what the lightbox's api calls, and `destroy`. */
export function createStage(
  root: HTMLElement,
  context: PrimitiveContext<LightboxOptions, LightboxState, string>,
) {
  const { store } = context;
  const change = createChange(context);
  const options = context.options();
  const margin = options.margin ?? 0;
  // The enlarged content is square and borderless unless the original's shape is kept.
  const { rounded = false, bordered = false } = options;
  // Without zoom the content stays fitted: no pinch, wheel, double click, keys or zoom buttons.
  const zoomable = options.zoom ?? true;
  // Which axes the items move along. "freeform" uses both; the buttons and a thumbnail pick use one.
  const sideways = options.direction !== "vertical";
  const upDown = options.direction !== "horizontal";
  const buttonAxis = sideways ? "x" : "y";
  const pickAxis = upDown ? "y" : "x";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  // Found on the first opening, when every part is on the page.
  let host: DialogElement | undefined;
  let dialog!: HTMLElement;
  let backdrop: HTMLElement | undefined;
  let a!: HTMLElement;
  let b!: HTMLElement;
  // The frame showing the current item. Everything below that sets or reads a frame uses it.
  let frame!: HTMLElement;

  // Read again on every opening, so triggers added to the page later join the group.
  let triggers: HTMLElement[] = [];
  const readTriggers = () => {
    triggers = elements(context, "trigger").map((trigger) => trigger.el);
    store.set({ total: triggers.length });
  };
  const alone = () => triggers.length < 2;

  // The current item's original: the trigger's content, not the button around it.
  let source: HTMLElement = root;
  let size = { width: 0, height: 0 };
  // Scale that fits the current item to the screen.
  let fitScale = 1;
  // Scale the frame itself rests at. Fluid content (a picture, a video, or anything marked
  // data-fluid, which resizes to its width) is laid out at its fitted size, so this is 1 and
  // nothing in it is scaled up: no blur, no thickened borders. Anything else is laid out at its
  // natural size and scaled, so it keeps its layout.
  let frameScale = 1;
  // Scale it starts at, so that it looks the original's size.
  let startScale = 1;
  let fluid = false;
  // Pixels the sidebar pushes the content over, towards the end side. 0 when it is shut.
  let inset = 0;
  let thumbs: HTMLElement[] = [];
  let closing = false;
  // Where focus goes back to after closing.
  let opener: HTMLElement | null = null;
  // Counts the changes of item, so a move that was overtaken does not clean up after a newer one.
  let moves = 0;

  // 1 in left-to-right text, -1 in right-to-left, where "next" lies on the other side.
  const dir = () => (getComputedStyle(dialog).direction === "rtl" ? -1 : 1);

  const setVar = (name: string, value: number, unit = "px") =>
    frame.style.setProperty(`--lightbox-${name}`, `${value}${unit}`);

  // Where a frame sits during a change of item, and how visible it is: the new one starts off
  // to a side and invisible, the old one leaves the other way and fades out first.
  const slide = (el: HTMLElement, x: number, y: number, fade: number) => {
    el.style.setProperty("--lightbox-slide-x", `${x}px`);
    el.style.setProperty("--lightbox-slide-y", `${y}px`);
    el.style.setProperty("--lightbox-fade", String(fade));
  };

  // Where the frame starts and ends: the original's centre, then the screen's.
  const place = () => {
    const box = source.getBoundingClientRect();
    setVar("x", box.left + box.width / 2 - window.innerWidth / 2);
    setVar("y", box.top + box.height / 2 - window.innerHeight / 2);
  };

  // Grow to fill the room the sidebar leaves.
  const fit = () => {
    fitScale = Math.min(
      (window.innerWidth - Math.abs(inset) - margin * 2) / size.width,
      (window.innerHeight - margin * 2) / size.height,
    );
    frameScale = fluid ? 1 : fitScale;
    // Where it starts: the original's size.
    startScale = frameScale / fitScale;
    setVar("w", size.width / startScale);
    setVar("h", size.height / startScale);
    setVar("scale", frameScale, "");
    setVar("from", startScale, "");
    look(frameScale);
  };

  // Give the copy the original's corners and border, drawn so they come out the original's
  // size on screen while the frame is at `scale`. `all` includes the ones the Lightbox
  // drops, which flying home brings back (the CSS transitions them), so they arrive with the
  // copy and do not pop in after it lands.
  const look = (scale: number, all = false) => {
    const el = frame.firstElementChild as HTMLElement | null;
    if (!el || !(all || rounded || bordered)) return;
    const own = getComputedStyle(source);
    const size = (length: string) =>
      length.endsWith("%") ? length : `${Number.parseFloat(length) / scale}px`;
    if (all || rounded) el.style.borderRadius = size(own.borderTopLeftRadius);
    if (all || bordered) {
      el.style.borderStyle = own.borderTopStyle;
      el.style.borderColor = own.borderTopColor;
      el.style.borderWidth = size(own.borderTopWidth);
    }
  };

  const zoom = createZoom({
    enabled: zoomable,
    frame: () => frame,
    geometry: () => ({ ...size, fitScale, frameScale, inset }),
    duration: () =>
      reducedMotion.matches
        ? 0
        : Number.parseFloat(
            getComputedStyle(dialog).getPropertyValue("--duration-lightbox"),
          ) || 0,
    // The state only says whether it is at an end, so a pinch does not update it on every step.
    onChange: (level) =>
      store.set({
        zoomed: level === 1 ? "none" : level >= MAX_ZOOM ? "max" : "some",
      }),
  });

  // Keep the current thumbnail in view inside the sidebar. This does not use scrollIntoView:
  // that also scrolls the dialog sideways to reach a thumbnail that is still off screen, which
  // shifts every control in it and made the left arrow jump.
  const scrollThumbs = () => {
    const sidebar = context.element("sidebar");
    const thumb = thumbs[store.get().index]?.querySelector("button");
    if (!(thumb && sidebar)) return;
    const top = thumb.offsetTop;
    const bottom = top + thumb.offsetHeight;
    if (top < sidebar.scrollTop) sidebar.scrollTop = top;
    else if (bottom > sidebar.scrollTop + sidebar.clientHeight)
      sidebar.scrollTop = bottom - sidebar.clientHeight;
  };

  // The original may have changed size since it was opened: a resized window, a late image.
  const measure = () => {
    const box = source.getBoundingClientRect();
    if (box.width && box.height)
      size = { width: box.width, height: box.height };
  };

  /** Whether `indexchange` lets item `i` come up. */
  const announceIndex = (i: number) =>
    i === store.get().index || change("index", i, { reason: "imperative" });

  // Put trigger `i` in the frame: "hidden" when it has no size to start from.
  const show = (i: number): "shown" | "hidden" | "cancelled" => {
    const el = contentOf(triggers[i]);
    // The frame returns to the original on close, so bring it on screen.
    el.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) return "hidden";

    const was = store.get().index;
    if (!announceIndex(i)) return "cancelled";
    triggers[was]?.removeAttribute("data-active");
    triggers[i].toggleAttribute("data-active", true);
    source = el;
    size = { width: box.width, height: box.height };
    frame.replaceChildren(copyOf(el));
    dialog.setAttribute("aria-label", labelOf(triggers[i], "Enlarged view"));
    scrollThumbs();
    fluid = el.matches("img, video, [data-fluid]");
    place();
    fit();
    if (el instanceof HTMLImageElement && !el.complete)
      el.addEventListener(
        "load",
        () => {
          if (source === el && host?.open && !closing) layout();
        },
        { once: true },
      );
    return "shown";
  };

  // On a narrow screen there is no room beside the content, so the sidebar opens on top of it.
  const compact = useBreakpoint("max-md", () => {
    if (host) layout();
  });

  // The content moves over for an open sidebar and refits to the room that is left.
  const layout = () => {
    measure();
    const sidebar = context.element("sidebar");
    inset =
      store.get().sidebar && sidebar && !compact.matches
        ? dir() * sidebar.offsetWidth
        : 0;
    dialog.style.setProperty("--lightbox-inset", `${inset}px`);
    fit();
    zoom.apply();
  };

  const setSidebar = (open: boolean) => {
    const sidebar = context.element("sidebar");
    const template = own<HTMLTemplateElement>(
      root,
      'template[data-part="item"]',
    );
    if (!(host && sidebar && template)) return;
    if (open && !thumbs.length) {
      const button = template.content.querySelector("button");
      if (button) thumbs = createThumbnails(sidebar, button, triggers);
    }
    store.set({ sidebar: open });
    layout();
    if (open) scrollThumbs();
  };

  // data-shown is the script's own: it starts the move in, and its removal the move out.
  const reveal = (shown: boolean) => {
    for (const el of [dialog, backdrop]) {
      el?.toggleAttribute("data-shown", shown);
    }
  };

  const open = (trigger: HTMLElement, event?: Event) => {
    if (!wire() || !host || host.open) return;
    readTriggers();
    const i = triggers.indexOf(trigger);
    if (i < 0) return;
    // Asked before `openchange`, which must not report an opening that then does not happen.
    const box = contentOf(triggers[i]).getBoundingClientRect();
    if (!box.width || !box.height || !announceIndex(i)) return;
    if (!change("open", true, { reason: "trigger-press", event })) return;
    zoom.reset();
    opener = document.activeElement as HTMLElement | null;
    // Locking page scroll can shift the page, so measure once the dialog is open.
    host.open = true;
    // The frame still remembers where the last item closed to. Without this, it would first
    // travel from there to this item's start, and open from the wrong place.
    frame.toggleAttribute("data-instant", true);
    show(i);
    window.addEventListener("resize", layout);
    if (options.defaultSidebarOpen && !alone() && !compact.matches)
      setSidebar(true);
    // Commit the start position, so the change below is a move, not a jump.
    look(startScale);
    void frame.offsetWidth;
    frame.removeAttribute("data-instant");
    reveal(true);
    look(frameScale);
  };

  const settle = async (into: HTMLElement, out: HTMLElement) => {
    const mine = ++moves;
    await motionDone(into, out);
    if (mine !== moves) return;
    out.replaceChildren();
    out.removeAttribute("data-leaving");
  };

  // Show trigger `i` in place of the current one. The new frame starts a short way off on the
  // side (x, y) points to, each -1, 0 or 1. Both frames move that far over: the old one fades
  // out first, then the new one fades in. A change that comes while another is moving does not
  // wait: the moving item turns to leave from where it is, so the motion keeps up with the
  // presses. Returns what `show` did.
  const swap = (i: number, x: number, y: number) => {
    const out = frame;
    const into = out === a ? b : a;
    // The new frame jumps to its start; only the move after it is animated.
    into.toggleAttribute("data-instant", true);
    into.removeAttribute("data-leaving");
    frame = into;
    const shown = show(i);
    if (shown !== "shown") {
      frame = out;
      into.removeAttribute("data-instant");
      return shown;
    }
    const sx = x * TRAVEL;
    const sy = y * TRAVEL;
    slide(into, sx, sy, 0);
    void into.offsetWidth;
    into.removeAttribute("data-instant");
    out.toggleAttribute("data-leaving", true);
    slide(into, 0, 0, 1);
    slide(out, -sx, -sy, 0);
    zoom.reset();
    void settle(into, out);
    return shown;
  };

  // The next visible trigger in that direction, wrapping around. Sideways, it slides in from
  // that side; along "y", from above or below.
  // `side` is -1 or 1 on screen: where the new item comes from.
  const swapAlong = (i: number, axis: "x" | "y", side: number) =>
    swap(i, axis === "x" ? side : 0, axis === "y" ? side : 0);

  const step = (by: number, axis: "x" | "y" = "x") => {
    if (!host?.open || closing || alone()) return;
    const n = triggers.length;
    const side = axis === "x" ? by * dir() : by;
    for (let k = 1; k < n; k++) {
      const at = store.get().index + by * k;
      if (!(options.loop ?? true) && (at < 0 || at >= n)) return;
      const i = ((at % n) + n) % n;
      // A hidden item is passed over; a cancelled change stays where it is.
      if (swapAlong(i, axis, side) !== "hidden") return;
    }
  };

  const jump = (i: number) => {
    const { index } = store.get();
    if (!host?.open || closing || i === index || !triggers[i]) return;
    const by = i > index ? 1 : -1;
    swapAlong(i, pickAxis, pickAxis === "x" ? by * dir() : by);
  };

  // Keep the dialog open while the frame travels back to the original, then close it.
  const close = async (event?: Event) => {
    if (!host?.open || closing) return;
    if (!change("open", false, { reason: "imperative", event })) return;
    closing = true;
    zoom.reset(true);
    place();
    look(startScale, true);
    reveal(false);
    // A slide in progress is cut short: only the current item flies back.
    for (const other of [a, b]) if (other !== frame) other.replaceChildren();
    await motionDone(frame);
    // Reveal the original in the same step the copy goes away, so nothing blinks between them.
    triggers[store.get().index]?.removeAttribute("data-active");
    host.open = false;
    onClose();
    focusQuietly(opener);
  };

  const onClose = () => {
    zoom.stop();
    closing = false;
    moves++;
    reveal(false);
    triggers[store.get().index]?.removeAttribute("data-active");
    for (const el of [a, b]) {
      el.replaceChildren();
      slide(el, 0, 0, 1);
    }
    setSidebar(false);
    thumbs = [];
    context.element("sidebar")?.replaceChildren();
    store.set({ open: false });
    window.removeEventListener("resize", layout);
  };

  const listeners = new AbortController();
  const { signal } = listeners;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Up and down move through the items too, as in the sidebar of a document viewer.
    // The page behind and the sidebar must not scroll for these keys.
    const go: Record<string, [number, "x" | "y"]> = {};
    if (sideways) {
      go.ArrowRight = [dir(), "x"];
      go.ArrowLeft = [-dir(), "x"];
    }
    if (upDown) {
      go.ArrowDown = [1, "y"];
      go.ArrowUp = [-1, "y"];
    }
    // Shift with an arrow moves the zoomed content, the keyboard version of a drag.
    const pan = event.shiftKey && PAN[event.key];
    if (pan) {
      event.preventDefault();
      zoom.pan(...pan);
    } else if (event.key in go) {
      event.preventDefault();
      step(...go[event.key]);
    } else if (event.key === "+" || event.key === "=") zoom.by(KEY_ZOOM);
    else if (event.key === "-") zoom.by(1 / KEY_ZOOM);
    else if (event.key === "0") zoom.fit();
  };

  /** Listen to the Dialog, once, when it is first needed. False when a piece is missing. */
  const wire = () => {
    if (host) return true;
    const found = own<DialogElement>(root, '[data-part="dialog"]');
    const content = own(root, '[data-part="content"]');
    const [first, second] = elements(context, "frame").map((part) => part.el);
    if (!(found && content && second)) return false;
    host = found;
    dialog = content;
    backdrop = own(root, '[data-part="backdrop"]');
    a = first;
    b = second;
    frame = a;

    const gestures = bindGestures(dialog, {
      zoom,
      sideways,
      upDown,
      dir,
      step,
      signal,
    });
    // A click on the empty space around the content, not the end of a drag, closes it when asked to.
    dialog.addEventListener(
      "click",
      (event) => {
        const on = (event.target as Element).closest(
          `${CONTENT}, ${PANELS}, ${CONTROLS}`,
        );
        if (
          (options.closeOnOutsidePress ?? true) &&
          !on &&
          gestures.travel(event) < CLICK
        )
          void close(event);
      },
      { signal },
    );
    dialog.addEventListener("keydown", onKeyDown, { signal });
    // Escape and Back ask the Dialog to close: hold that back and fly home first.
    host.addEventListener(
      "openchange",
      (event) => {
        const { value } = (event as CustomEvent<{ value: boolean }>).detail;
        if (event.target !== host || value) return;
        event.preventDefault();
        void close(event);
      },
      { signal },
    );
    return true;
  };

  return {
    open,
    close,
    /** The previous (-1) or next (1) item, by the buttons. */
    step: (by: number) => step(by, buttonAxis),
    /** The item at `i`, as a thumbnail picks it. */
    goTo(i: number) {
      jump(i);
      // Over the content, the sidebar has done its job once an item is picked.
      if (compact.matches) setSidebar(false);
    },
    setSidebar,
    zoomIn: () => zoom.by(KEY_ZOOM),
    zoomOut: () => zoom.by(1 / KEY_ZOOM),
    fit: () => zoom.fit(),
    destroy() {
      listeners.abort();
      compact.stop();
      if (host?.open) host.open = false;
      if (host) onClose();
    },
  };
}

/** What createStage returns. */
export type Stage = ReturnType<typeof createStage>;
