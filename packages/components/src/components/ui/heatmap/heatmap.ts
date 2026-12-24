import { defineElement } from "@/lib/ui/define";

/** The part `name` of this root, skipping those of components nested inside it. */
const part = (root: HTMLElement, name: string) =>
  [...root.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)].find(
    (el) => el.parentElement?.closest("[data-ui]") === root,
  );

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

/**
 * Wire one [data-ui="heatmap"] root. Returns its cleanup.
 *
 * Every heatmap gets the legend filter: point at a step in its legend and the other cells dim.
 * An `interactive` one also gets the readout, which follows the pointer, a dragged finger or
 * the arrow keys from cell to cell.
 */
function createHeatmap(root: HTMLElement): () => void {
  const grid = part(root, "grid");
  if (!grid) return () => {};

  // Cells and gaps in source order, so an index is column * rows + row.
  const cells = [...grid.children] as HTMLElement[];
  const rows = Number(root.dataset.rows);
  const isCell = (i: number) => cells[i]?.dataset.part === "cell";
  const isRtl = () => getComputedStyle(grid).direction === "rtl";

  const undo: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(
    target: HTMLElement | Document,
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
  ) => {
    target.addEventListener(type, handler as EventListener);
    undo.push(() => target.removeEventListener(type, handler as EventListener));
  };

  const legend = part(root, "legend");
  const steps = legend
    ? [...legend.querySelectorAll<HTMLElement>("[data-level]")]
    : [];
  let pinned: string | null = null;
  const filter = (level: string | null) => {
    for (const el of [...cells, ...steps]) {
      const match = level !== null && el.dataset.level === level;
      el.toggleAttribute("data-dim", level !== null && !match);
      el.toggleAttribute("data-match", match);
    }
  };
  const pin = (level: string | null) => {
    pinned = level;
    for (const el of steps)
      el.setAttribute("aria-pressed", String(el.dataset.level === level));
    filter(level);
  };
  const stepAt = (event: Event) =>
    (event.target as HTMLElement).closest<HTMLElement>("[data-level]");
  if (legend) {
    // Hover previews a step. A click, tap or key press pins it.
    on(legend, "pointerover", (event) => {
      const level = stepAt(event)?.dataset.level;
      if (event.pointerType === "mouse" && level !== undefined) filter(level);
    });
    on(legend, "pointerleave", () => filter(pinned));
    on(legend, "click", (event) => {
      const level = stepAt(event)?.dataset.level;
      if (level === undefined) return;
      pin(pinned === level ? null : level);
    });
  }

  if (root.dataset.interactive === "true") {
    const readout = part(root, "readout");
    const announce = part(root, "announce");
    if (!readout || !announce) {
      for (const fn of undo) fn();
      return () => {};
    }
    // The grid is the keyboard target once the readout is wired.
    grid.tabIndex = 0;

    let active = -1;
    let scrubbing = false;

    const place = (cell: HTMLElement, gutter: number) => {
      const box = cell.getBoundingClientRect();
      const origin = root.getBoundingClientRect();
      const width = readout.offsetWidth;
      const height = readout.offsetHeight;
      const left = clamp(
        box.left + box.width / 2 - width / 2,
        8,
        document.documentElement.clientWidth - width - 8,
      );
      const above = box.top - height - gutter;
      const top = above < 8 ? box.bottom + gutter : above;
      readout.style.transform = `translate(${Math.round(left - origin.left)}px, ${Math.round(top - origin.top)}px)`;
    };

    const show = (
      i: number,
      how: { touch?: boolean; speak?: boolean } = {},
    ) => {
      const cell = cells[i];
      if (!cell || !isCell(i)) return;
      if (i !== active) {
        cells[active]?.removeAttribute("data-active");
        cell.setAttribute("data-active", "");
        readout.textContent = cell.dataset.label ?? cell.dataset.value ?? "";
        active = i;
        if (how.speak) announce.textContent = readout.textContent;
      }
      place(cell, how.touch ? 14 : 6);
      readout.dataset.state = "open";
    };
    const hide = () => {
      cells[active]?.removeAttribute("data-active");
      active = -1;
      readout.dataset.state = "closed";
    };

    // Gaps and a finger just off the grid resolve to the nearest cell.
    const at = (x: number, y: number) => {
      const box = grid.getBoundingClientRect();
      const cols = Math.ceil(cells.length / rows);
      // Columns run from the right in a right-to-left page.
      const along = isRtl() ? box.right - x : x - box.left;
      const col = clamp(Math.floor((along / box.width) * cols), 0, cols - 1);
      const row = clamp(
        Math.floor(((y - box.top) / box.height) * rows),
        0,
        rows - 1,
      );
      return col * rows + row;
    };

    on(grid, "pointerdown", (event) => {
      if (event.pointerType === "mouse") return;
      scrubbing = true;
      grid.setPointerCapture(event.pointerId);
      show(at(event.clientX, event.clientY), { touch: true });
    });
    on(grid, "pointermove", (event) => {
      if (event.pointerType === "mouse") show(at(event.clientX, event.clientY));
      else if (scrubbing)
        show(at(event.clientX, event.clientY), { touch: true });
    });
    const release = () => {
      scrubbing = false;
    };
    on(grid, "pointerup", release);
    on(grid, "pointercancel", release);
    on(grid, "pointerleave", (event) => {
      if (event.pointerType === "mouse") hide();
    });
    on(document, "pointerdown", (event) => {
      if (!grid.contains(event.target as Node)) hide();
    });

    on(grid, "focus", () => {
      if (active < 0 && grid.matches(":focus-visible"))
        show(
          cells.findIndex((_, i) => isCell(i)),
          { speak: true },
        );
    });
    on(grid, "blur", hide);
    on(grid, "keydown", (event) => {
      const first = cells.findIndex((_, i) => isCell(i));
      const last =
        cells.length -
        1 -
        [...cells].reverse().findIndex((c) => c.dataset.part === "cell");
      const ahead = isRtl() ? -rows : rows;
      const step = {
        ArrowUp: -1,
        ArrowDown: 1,
        ArrowLeft: -ahead,
        ArrowRight: ahead,
      }[event.key];
      let next = -1;
      if (event.key === "Home") next = first;
      else if (event.key === "End") next = last;
      else if (event.key === "Escape") return hide();
      else if (step === undefined) return;
      else if (active < 0) next = first;
      else {
        const column = Math.floor(active / rows);
        const inReach = (i: number) =>
          i >= 0 &&
          i < cells.length &&
          (Math.abs(step) > 1 || Math.floor(i / rows) === column);
        next = active + step;
        while (inReach(next) && !isCell(next)) next += step;
        if (!inReach(next)) next = active;
      }
      event.preventDefault();
      show(next, { speak: true });
    });

    undo.push(hide);
    undo.push(() => {
      grid.removeAttribute("tabindex");
    });
  }

  return () => {
    for (const fn of undo) fn();
    pin(null);
  };
}

defineElement("heatmap", { bind: createHeatmap });
