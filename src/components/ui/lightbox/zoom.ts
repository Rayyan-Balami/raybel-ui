/** Zoom and pan of the enlarged copy. */

/** Most the content can be zoomed, as a multiple of its fitted size. */
export const MAX_ZOOM = 5;
/** Zoom of a double click. */
const DOUBLE_ZOOM = 2.5;

type View = { zoom: number; panX: number; panY: number };
/** No zoom, no pan: the content as fitted. */
const FIT: View = { zoom: 1, panX: 0, panY: 0 };

type Options = {
  /** False leaves the content fitted: nothing here then moves it. */
  enabled: boolean;
  /** The element showing the current item. Its first child is what zooms. */
  frame: () => HTMLElement;
  /** The item's natural size, its scale on screen, the frame's own scale, and the sidebar's push. */
  geometry: () => {
    width: number;
    height: number;
    fitScale: number;
    frameScale: number;
    inset: number;
  };
  /** Milliseconds an animated zoom takes. 0 jumps there. */
  duration: () => number;
  /** Runs on every change, with the zoom now in effect. */
  onChange: (zoom: number) => void;
};

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

/** Zoom and pan for whatever the frame holds. */
export function createZoom({
  enabled,
  frame,
  geometry,
  duration,
  onChange,
}: Options) {
  // Pan is in screen pixels.
  let { zoom, panX, panY } = FIT;
  let animation = 0;

  // Zoom and pan act on the copy inside the frame, so they never fight the frame's own moves.
  // The frame may be scaled, so a screen distance is divided by that. The scale is never a
  // CSS transition (see `glide`), except while closing (`smooth`): then the zoom unwinds as the
  // picture flies home.
  const apply = (smooth = false) => {
    const { width, height, fitScale, frameScale } = geometry();
    const reach = (side: number) => ((zoom - 1) * side * fitScale) / 2;
    panX = clamp(panX, -reach(width), reach(width));
    panY = clamp(panY, -reach(height), reach(height));
    onChange(zoom);
    const el = frame().firstElementChild as HTMLElement | null;
    if (!el) return;
    el.toggleAttribute("data-smooth", smooth);
    el.style.transform =
      zoom === 1
        ? ""
        : `translate(${panX / frameScale}px, ${panY / frameScale}px) scale(${zoom})`;
  };

  const stop = () => cancelAnimationFrame(animation);

  // The middle of the room the content has, which is where it zooms from.
  const middle = () => ({
    x: (window.innerWidth + geometry().inset) / 2,
    y: window.innerHeight / 2,
  });

  // The view that keeps the point under (x, y) where it is while zooming to `to`.
  const around = (x: number, y: number, to: number): View => {
    const next = clamp(to, 1, MAX_ZOOM);
    const centre = middle();
    const k = next / zoom;
    const px = x - centre.x;
    const py = y - centre.y;
    return {
      zoom: next,
      panX: px - k * (px - panX),
      panY: py - k * (py - panY),
    };
  };

  // Move to a view over the lightbox duration. A CSS transition on the scale would look blurry
  // while it runs (the browser draws a stretched copy until it ends), so this steps the scale
  // itself, like a pinch does, and every step is drawn sharp.
  const glide = (to: View) => {
    if (!enabled) return;
    stop();
    const from = { zoom, panX, panY };
    const length = duration();
    const move = (t: number) => {
      const eased = 1 - (1 - t) ** 3;
      zoom = from.zoom + (to.zoom - from.zoom) * eased;
      panX = from.panX + (to.panX - from.panX) * eased;
      panY = from.panY + (to.panY - from.panY) * eased;
      apply();
    };
    if (!length) return move(1);
    let began: number | undefined;
    const tick = (now: number) => {
      began ??= now;
      const t = Math.min(1, (now - began) / length);
      move(t);
      if (t < 1) animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
  };

  return {
    get level() {
      return zoom;
    },
    apply,
    stop,
    reset(smooth = false) {
      stop();
      ({ zoom, panX, panY } = FIT);
      apply(smooth);
    },
    /** Zoom at once, as a pinch or the wheel does. */
    at(x: number, y: number, to: number) {
      if (!enabled) return;
      stop();
      ({ zoom, panX, panY } = around(x, y, to));
      apply();
    },
    /** Pan at once, as a drag does. */
    drag(dx: number, dy: number) {
      panX += dx;
      panY += dy;
      apply();
    },
    /** Pan smoothly, as the keyboard does. */
    pan(dx: number, dy: number) {
      if (zoom > 1) glide({ zoom, panX: panX + dx, panY: panY + dy });
    },
    /** Zoom smoothly by a factor, from the middle. */
    by(factor: number) {
      const { x, y } = middle();
      glide(around(x, y, zoom * factor));
    },
    fit: () => glide(FIT),
    /** A double click: in at that point, or back out. */
    toggle(x: number, y: number) {
      glide(zoom > 1 ? FIT : around(x, y, DOUBLE_ZOOM));
    },
  };
}

/** What createZoom returns. */
export type Zoom = ReturnType<typeof createZoom>;
