import {
  announce,
  createChange,
  definePrimitive,
  elements,
  isRTL,
  type PrimitiveContext,
  selects,
} from "@ui-sdk/core";
import { createParts, wrappedChild } from "@ui-sdk/web";

type HeatmapOptions = {
  /** Cells and gaps in each column. */
  rows?: number;
  /** Whether cells can be read one at a time. */
  interactive?: boolean;
  /** Fired as `pinnedchange` when a legend step is pinned or let go. */
  onPinnedChange?: (level: number | null) => void;
  /** Fired as `activechange` when the cell being read changes. */
  onActiveChange?: (index: number | null) => void;
};

type HeatmapState = {
  rows: number;
  interactive: boolean;
  /** The level pinned from the legend. */
  pinned: number | null;
  /** The level under the pointer in the legend, which wins over the pinned one. */
  hovered: number | null;
  /** The cell being read, as column * rows + row. Gaps are counted. */
  active: number | null;
  /** A finger is reading, so the readout sits higher, clear of it. */
  touch: boolean;
};

type Cell = { value: number; level: number; label?: string };

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

/** The dimming a cell or a legend step of `level` shows. */
function dimmed({ hovered, pinned }: HeatmapState, level: number) {
  const shown = hovered ?? pinned;
  return {
    "data-dim": shown !== null && shown !== level ? "" : undefined,
    "data-match": shown === level ? "" : undefined,
  };
}

/** The cell or gap nearest the pointer, so a finger just off the grid still reads. */
function cellAt(grid: HTMLElement, rows: number, x: number, y: number) {
  const box = grid.getBoundingClientRect();
  const cols = Math.ceil(grid.children.length / rows);
  // Columns run from the right in a right-to-left page.
  const along = isRTL(grid) ? box.right - x : x - box.left;
  const col = clamp(Math.floor((along / box.width) * cols), 0, cols - 1);
  const row = clamp(
    Math.floor(((y - box.top) / box.height) * rows),
    0,
    rows - 1,
  );
  return col * rows + row;
}

/** Centre the readout over the cell, or under it when there is no room above. */
function place(readout: HTMLElement, cell: HTMLElement, gutter: number) {
  const box = cell.getBoundingClientRect();
  const origin = readout.parentElement?.getBoundingClientRect() ?? box;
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
}

function api(context: PrimitiveContext<HeatmapOptions, HeatmapState, string>) {
  const change = createChange(context);
  const { store } = context;
  /** The cells by index, without the gaps. */
  const cells = () =>
    new Map(
      elements<Cell>(context, "cell").map((cell) => [cell.props.value, cell]),
    );
  const read = (index: number, how: { touch?: boolean; speak?: boolean }) => {
    const cell = cells().get(index);
    if (!cell) return;
    if (index !== store.get().active) {
      change("active", index, { reason: "imperative" });
      if (how.speak) announce(cell.props.label ?? "");
    }
    store.set({ touch: !!how.touch });
  };

  return {
    /** Show the cells of one level, until the pointer leaves the legend. */
    preview: (level: number | null) => store.set({ hovered: level }),
    /** Keep one level showing. The pinned level again lets it go. */
    pin(level: number) {
      const next = store.get().pinned === level ? null : level;
      store.set({ hovered: null });
      change("pinned", next, { reason: "press" });
    },
    /** Read the cell at `index` in the readout. */
    read,
    /** Close the readout. */
    hide() {
      if (store.get().active !== null)
        change("active", null, { reason: "imperative" });
    },
    /** Move the reading with a key. False when the key is not one of ours. */
    move(key: string, rtl: boolean) {
      const { active, rows } = store.get();
      const all = cells();
      const indexes = [...all.keys()];
      const first = Math.min(...indexes);
      const ahead = rtl ? -rows : rows;
      const step = {
        ArrowUp: -1,
        ArrowDown: 1,
        ArrowLeft: -ahead,
        ArrowRight: ahead,
      }[key];
      let next: number;
      if (key === "Home") next = first;
      else if (key === "End") next = Math.max(...indexes);
      else if (step === undefined) return false;
      else if (active === null) next = first;
      else {
        // Up and down stay in their column.
        const column = Math.floor(active / rows);
        const inReach = (i: number) =>
          i >= 0 &&
          i <= Math.max(...indexes) &&
          (Math.abs(step) > 1 || Math.floor(i / rows) === column);
        next = active + step;
        while (inReach(next) && !all.has(next)) next += step;
        if (!inReach(next)) next = active;
      }
      read(next, { speak: true });
      return true;
    },
  };
}

/**
 * A grid of coloured cells. Its legend dims every other level; an `interactive` one also has a
 * readout, which follows the pointer, a dragged finger or the arrow keys from cell to cell.
 */
const heatmap = definePrimitive({
  name: "heatmap",
  options: {
    rows: "number",
    interactive: "boolean",
    onPinnedChange: "callback",
    onActiveChange: "callback",
  },
  state: (options: HeatmapOptions): HeatmapState => ({
    rows: options.rows ?? 7,
    interactive: options.interactive ?? false,
    pinned: null,
    hovered: null,
    active: null,
    touch: false,
  }),
  api,
  slots: (slot) => ({
    root: slot({
      // A press anywhere outside the grid closes the readout.
      bind: (_el, part) => {
        const outside = (event: Event) => {
          const grid = (event.target as Element).closest?.(
            '[data-slot="heatmap-grid"]',
          );
          if (!grid) part.api.hide();
        };
        document.addEventListener("pointerdown", outside);
        return () => document.removeEventListener("pointerdown", outside);
      },
    }),
    grid: slot({
      keys: [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Home",
        "End",
        "Escape",
      ],
      attrs: (state) => ({ tabindex: state.interactive ? "0" : undefined }),
      on: {
        keydown: (event, { api, el, store }) => {
          if (!(el && store.get().interactive)) return;
          if (event.key === "Escape") api.hide();
          else if (api.move(event.key, isRTL(el))) event.preventDefault();
        },
        focus: (_event, { api, el, store }) => {
          const { active, interactive } = store.get();
          if (interactive && active === null && el?.matches(":focus-visible"))
            api.move("Home", false);
        },
        blur: (_event, { api }) => api.hide(),
        pointerdown: (event, { api, el, store }) => {
          const { interactive, rows } = store.get();
          if (!(el && interactive) || event.pointerType === "mouse") return;
          el.setPointerCapture(event.pointerId);
          api.read(cellAt(el, rows, event.clientX, event.clientY), {
            touch: true,
          });
        },
        pointermove: (event, { api, el, store }) => {
          const { interactive, rows } = store.get();
          if (!(el && interactive)) return;
          const touch = event.pointerType !== "mouse";
          // A finger reads only while it is down.
          if (touch && !el.hasPointerCapture(event.pointerId)) return;
          api.read(cellAt(el, rows, event.clientX, event.clientY), { touch });
        },
        pointerleave: (event, { api }) => {
          if (event.pointerType === "mouse") api.hide();
        },
      },
    }),
    cell: slot<Cell>({
      props: { value: "number", level: "number", label: "string" },
      // A move reaches only the cell it leaves and the one it lands on.
      selects: selects({
        active: ({ props }) => [props.value],
        hovered: ({ props }) => [props.level, null],
        pinned: ({ props }) => [props.level, null],
        touch: [],
      }),
      attrs: (state, { props }) => ({
        "data-active": state.active === props.value ? "" : undefined,
        ...dimmed(state, props.level),
      }),
    }),
    gap: slot({}),
    legend: slot({
      on: { pointerleave: (_event, { api }) => api.preview(null) },
    }),
    step: slot<{ value: number }>({
      props: { value: "number" },
      attrs: (state, { props }) => ({
        "aria-pressed": String(state.pinned === props.value),
        ...dimmed(state, props.value),
      }),
      // Hover previews a level. A click, tap or key press pins it.
      press: ({ api, props }) => api.pin(props.value),
      on: {
        pointerover: (event, { api, props }) => {
          if (event.pointerType === "mouse") api.preview(props.value);
        },
      },
    }),
    readout: slot({
      attrs: (state) => ({
        "data-state": state.active === null ? "closed" : "open",
      }),
      bind: (el, part) => {
        let shown: number | null = null;
        return part.store.subscribe(() => {
          const { active, touch } = part.store.get();
          if (active === null) {
            shown = null;
            return;
          }
          const grid = el.parentElement?.querySelector(
            '[data-slot="heatmap-grid"]',
          );
          const cell = grid?.children[active] as HTMLElement | undefined;
          if (!cell) return;
          if (active !== shown)
            el.textContent = cell.getAttribute("label") ?? "";
          shown = active;
          place(el, cell, touch ? 14 : 6);
        });
      },
    }),
  }),
});

createParts(heatmap, {
  root: "rb-heatmap",
  grid: "rb-heatmap-grid",
  cell: "rb-heatmap-cell",
  gap: "rb-heatmap-gap",
  legend: "rb-heatmap-legend",
  step: {
    tag: "rb-heatmap-step",
    target: wrappedChild("button"),
    display: "contents",
  },
  readout: "rb-heatmap-readout",
});
