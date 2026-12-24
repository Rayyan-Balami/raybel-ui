import { useBreakpoint } from "@/hooks/ui/use-breakpoint";
import { defineElement } from "@/lib/ui/define";
import { contentOf, copyOf, createThumbnails, labelOf } from "./content";
import { bindGestures, CONTENT, PANELS } from "./gestures";
import { createZoom, MAX_ZOOM } from "./zoom";

/** The parts called `name` of this root, skipping those of components nested inside it. */
function parts<T extends HTMLElement = HTMLElement>(
  root: HTMLElement,
  name: string,
): T[] {
  return [...root.querySelectorAll<T>(`[data-part="${name}"]`)].filter(
    (el) => el.parentElement?.closest("[data-ui]") === root,
  );
}

function part<T extends HTMLElement = HTMLElement>(
  root: HTMLElement,
  name: string,
): T | undefined {
  return parts<T>(root, name)[0];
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
/** The layer that dims the content behind the sidebar on small screens: a click on it closes the sidebar. */
const SIDEBAR_BACKDROP = '[data-part="sidebar-backdrop"]';

/**
 * Wire one [data-ui="lightbox"] root. Its direction ("freeform", "horizontal" or "vertical")
 * says which keys, buttons and swipes move between items. Opening puts a copy of one trigger's content in a
 * Dialog, at the size and place of the original, then grows it to fit the screen.
 * Closing plays the move backwards, to wherever the current trigger sits. Arrows, the arrow
 * keys, a swipe and the thumbnail sidebar switch to another trigger: the old item fades out and
 * moves off, then the new one fades in from the side the key points to. Two frames take turns for
 * that, and a change that comes mid-move starts at once, so fast pressing is never held up. Pinch, double click and + / - zoom the copy, a drag or Shift+arrow pans it. The
 * options `loop`, `zoom` and `closeOnOutsidePress` are read from the root. Moves are CSS
 * transitions, except zoom buttons and keys, which the script steps itself so every frame stays
 * sharp. Durations live in CSS either way; the script only sets where things start and end.
 *
 * The copies are built in content.ts, zoom and pan live in zoom.ts, swipes and pinches in gestures.ts.
 */
function createLightbox(root: HTMLElement): () => void {
  const host = part<DialogElement>(root, "dialog");
  const dialog = part(root, "content");
  const backdrop = part(root, "backdrop");
  const sidebar = part(root, "sidebar");
  const template = part<HTMLTemplateElement>(root, "item");
  const toggle = part(root, "sidebar-trigger");
  const count = part(root, "count");
  const fitTool = part<HTMLButtonElement>(root, "fit-trigger");
  const zoomIn = part<HTMLButtonElement>(root, "zoom-in-trigger");
  const zoomOut = part<HTMLButtonElement>(root, "zoom-out-trigger");
  const closer = part(root, "close-trigger");
  const prev = part<HTMLButtonElement>(root, "prev-trigger");
  const next = part<HTMLButtonElement>(root, "next-trigger");
  // Read again on every opening, so triggers added to the page later join the group.
  let triggers = parts(root, "trigger");
  const [a, b] = parts(root, "frame");
  if (!host || !dialog || !(closer && prev && next && b)) return () => {};

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const margin = Number(root.dataset.margin);
  // The enlarged content is square and borderless unless the original's shape is kept.
  const rounded = root.dataset.rounded === "true";
  const bordered = root.dataset.bordered === "true";
  const loop = root.dataset.loop === "true";
  // Without zoom the content stays fitted: no pinch, wheel, double click, keys or zoom buttons.
  const zoomable = root.dataset.zoom === "true";
  // The sidebar starts open on a wide screen. On a small one it would cover the content, so it starts closed.
  const defaultSidebarOpen = root.dataset.defaultSidebarOpen === "true";
  const closeOnOutsidePress = root.dataset.closeOnOutsidePress === "true";
  // Which axes the items move along. "freeform" uses both; the buttons and a thumbnail pick use one.
  const direction = root.dataset.direction;
  const sideways = direction !== "vertical";
  const upDown = direction !== "horizontal";
  const buttonAxis = sideways ? "x" : "y";
  const pickAxis = upDown ? "y" : "x";
  // A single item has nowhere to go and nothing to list.
  let alone = true;
  const nav = part(root, "nav");
  const readTriggers = () => {
    triggers = parts(root, "trigger");
    alone = triggers.length < 2;
    // With a sidebar the counter is the button that opens it; without one it is plain text, or absent.
    for (const el of [prev, next, toggle ?? count, sidebar, nav]) {
      if (el) el.hidden = alone;
    }
  };
  readTriggers();

  let index = 0;
  // The frame showing the current item. Everything below that sets or reads a frame uses it.
  let frame = a;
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

  // A button that turns disabled while it has focus would drop focus to the page; keep it in the dialog.
  const keepFocus = () => {
    const at = document.activeElement;
    if (at?.matches(":disabled") && dialog.contains(at)) dialog.focus();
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
    onChange: (level) => {
      // A tool with nothing left to do is disabled.
      if (fitTool && zoomIn && zoomOut) {
        fitTool.disabled = level === 1;
        zoomIn.disabled = level >= MAX_ZOOM;
        zoomOut.disabled = level === 1;
      }
      keepFocus();
    },
  });

  // Mark the current item's thumbnail, and keep it in view inside the sidebar. This does not
  // use scrollIntoView: that also scrolls the dialog sideways to reach a thumbnail that is
  // still off screen, which shifts every control in it and made the left arrow jump.
  const markThumbs = () => {
    thumbs.forEach((thumb, j) => {
      const here = j === index;
      thumb.toggleAttribute("data-active", here);
      if (here) thumb.setAttribute("aria-current", "true");
      else thumb.removeAttribute("aria-current");
    });
    const thumb = thumbs[index];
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

  // Put trigger `i` in the frame. False when it has no size to start from (it is hidden).
  const show = (i: number) => {
    const el = contentOf(triggers[i]);
    // The frame returns to the original on close, so bring it on screen.
    el.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) return false;

    triggers[index]?.removeAttribute("data-active");
    triggers[i].toggleAttribute("data-active", true);
    index = i;
    source = el;
    size = { width: box.width, height: box.height };
    frame.replaceChildren(copyOf(el));
    dialog.setAttribute("aria-label", labelOf(triggers[i], "Enlarged view"));
    if (count) count.textContent = `${i + 1} / ${triggers.length}`;
    markThumbs();
    prev.disabled = !loop && i === 0;
    next.disabled = !loop && i === triggers.length - 1;
    keepFocus();
    fluid = el.matches("img, video, [data-fluid]");
    place();
    fit();
    if (el instanceof HTMLImageElement && !el.complete)
      el.addEventListener(
        "load",
        () => {
          if (source === el && host.open && !closing) layout();
        },
        { once: true },
      );
    return true;
  };

  // On a narrow screen there is no room beside the content, so the sidebar opens on top of it.
  const compact = useBreakpoint("max-md", () => layout());

  // The content moves over for an open sidebar and refits to the room that is left.
  const layout = () => {
    measure();
    inset =
      sidebar?.hasAttribute("data-open") && !compact.matches
        ? dir() * sidebar.offsetWidth
        : 0;
    dialog.style.setProperty("--lightbox-inset", `${inset}px`);
    fit();
    zoom.apply();
  };

  const setSidebar = (open: boolean) => {
    if (!(sidebar && template && toggle)) return;
    if (open && !thumbs.length) {
      // The button itself, not the <ui-button> around it: it is what gets sized, filled and clicked.
      const button = template.content.querySelector<HTMLElement>(
        '[data-part="item-trigger"]',
      );
      if (button) thumbs = createThumbnails(sidebar, button, triggers);
    }
    sidebar.toggleAttribute("data-open", open);
    sidebar.toggleAttribute("inert", !open);
    toggle.setAttribute("aria-expanded", String(open));
    layout();
    if (open) markThumbs();
  };

  // data-shown is the script's own: it starts the move in, and its removal the move out.
  const reveal = (shown: boolean) => {
    for (const el of [dialog, backdrop]) {
      el?.toggleAttribute("data-shown", shown);
    }
  };

  const open = (i: number) => {
    if (host.open) return;
    zoom.reset();
    opener = document.activeElement as HTMLElement | null;
    // Locking page scroll can shift the page, so measure once the dialog is open.
    host.open = true;
    // The frame still remembers where the last item closed to. Without this, it would first
    // travel from there to this item's start, and open from the wrong place.
    frame.toggleAttribute("data-instant", true);
    if (!show(i)) {
      frame.removeAttribute("data-instant");
      host.open = false;
      return;
    }
    window.addEventListener("resize", layout);
    if (defaultSidebarOpen && !alone && !compact.matches) setSidebar(true);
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
  // presses. False when `i` is hidden.
  const swap = (i: number, x: number, y: number) => {
    const out = frame;
    const into = out === a ? b : a;
    // The new frame jumps to its start; only the move after it is animated.
    into.toggleAttribute("data-instant", true);
    into.removeAttribute("data-leaving");
    frame = into;
    if (!show(i)) {
      frame = out;
      into.removeAttribute("data-instant");
      return false;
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
    return true;
  };

  // The next visible trigger in that direction, wrapping around. Sideways, it slides in from
  // that side; along "y", from above or below.
  // `side` is -1 or 1 on screen: where the new item comes from.
  const swapAlong = (i: number, axis: "x" | "y", side: number) =>
    swap(i, axis === "x" ? side : 0, axis === "y" ? side : 0);

  const step = (by: number, axis: "x" | "y" = "x") => {
    if (closing || alone) return;
    const n = triggers.length;
    const side = axis === "x" ? by * dir() : by;
    for (let k = 1; k < n; k++) {
      const at = index + by * k;
      if (!loop && (at < 0 || at >= n)) return;
      const i = ((at % n) + n) % n;
      if (swapAlong(i, axis, side)) return;
    }
  };

  const jump = (i: number) => {
    if (closing || i === index) return;
    const by = i > index ? 1 : -1;
    swapAlong(i, pickAxis, pickAxis === "x" ? by * dir() : by);
  };

  // Keep the dialog open while the frame travels back to the original, then close it.
  const close = async () => {
    if (!host.open || closing) return;
    closing = true;
    zoom.reset(true);
    place();
    look(startScale, true);
    reveal(false);
    // A slide in progress is cut short: only the current item flies back.
    for (const other of [a, b]) if (other !== frame) other.replaceChildren();
    await motionDone(frame);
    // Reveal the original in the same step the copy goes away, so nothing blinks between them.
    triggers[index]?.removeAttribute("data-active");
    host.open = false;
    onClose();
    focusQuietly(opener);
  };

  const onClose = () => {
    zoom.stop();
    closing = false;
    moves++;
    reveal(false);
    triggers[index]?.removeAttribute("data-active");
    for (const el of [a, b]) {
      el.replaceChildren();
      slide(el, 0, 0, 1);
    }
    thumbs = [];
    sidebar?.replaceChildren();
    setSidebar(false);
    window.removeEventListener("resize", layout);
  };

  const onTriggerClick = (event: MouseEvent) => {
    if (host.open) return;
    readTriggers();
    const i = triggers.findIndex((el) => el.contains(event.target as Node));
    if (i >= 0) open(i);
  };

  const listeners = new AbortController();
  const { signal } = listeners;
  const gestures = bindGestures(dialog, {
    zoom,
    sideways,
    upDown,
    dir,
    step,
    signal,
  });

  // Only the buttons act on a click, and a click on the empty space when closeOnOutsidePress
  // is set. A click on the content or a drag ending in empty space never closes it.
  const onDialogClick = (event: MouseEvent) => {
    const target = event.target as Element;
    const button = target.closest<HTMLElement>('[data-part$="-trigger"]');
    // `button` is null off a control, and so are the controls a prop left out (zoom, sidebar): never match those.
    if (button === prev) step(-1, buttonAxis);
    else if (button === next) step(1, buttonAxis);
    else if (button && button === fitTool) zoom.fit();
    else if (button && button === zoomIn) zoom.by(KEY_ZOOM);
    else if (button && button === zoomOut) zoom.by(1 / KEY_ZOOM);
    else if (button && button === toggle)
      setSidebar(!sidebar?.hasAttribute("data-open"));
    else if (target.closest(SIDEBAR_BACKDROP)) setSidebar(false);
    else if (button?.dataset.part === "item-trigger") {
      jump(Number(button.dataset.index));
      // Over the content, the sidebar has done its job once an item is picked.
      if (compact.matches) setSidebar(false);
    } else if (button === closer) void close();
    // A click on the empty space around the content, not the end of a drag, closes it when asked to.
    else if (
      closeOnOutsidePress &&
      !target.closest(`${CONTENT}, ${PANELS}`) &&
      gestures.travel(event) < CLICK
    )
      void close();
  };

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

  // Escape and Back ask the Dialog to close: hold that back and fly home first.
  const onOpenChange = (event: Event) => {
    const { value } = (event as CustomEvent<{ value: boolean }>).detail;
    if (event.target !== host || value) return;
    event.preventDefault();
    void close();
  };

  root.addEventListener("click", onTriggerClick, { signal });
  dialog.addEventListener("click", onDialogClick, { signal });
  dialog.addEventListener("keydown", onKeyDown, { signal });
  host.addEventListener("openchange", onOpenChange, { signal });

  return () => {
    listeners.abort();
    compact.stop();
    if (host.open) host.open = false;
    onClose();
  };
}

defineElement("lightbox", { bind: createLightbox });
