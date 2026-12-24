# UI kit conventions

Every component in `packages/components/src/components/ui` follows these rules, so that each one reads, installs and behaves like the others. When a component needs an exception, its code says why in a comment.

`pnpm check` enforces every rule a script can test (`scripts/check-conventions.mjs`): file names, UI-SDK imports, the name of each custom primitive, prop docs, `{...rest}` order, `-trigger` button parts, icon use, `variants.ts` exports, import paths, doc comments on exports, and `<style>` scoping. The rest is for review.

## One way only

The kit is still changing fast and each user owns their copy, so nothing is kept for old code. When a name or an API changes, change it everywhere in the same edit: no aliases, no deprecated props, no compatibility shims.

## UI-SDK first

1. Use `@ui-sdk/web` for every component the kit ships that UI-SDK already has: Button, Dialog, Select, and the rest of that set. Import the matching `@ui-sdk/web/<name>` entry so the custom elements register in the browser.
2. `@ui-sdk/core` is the peer package. It holds the behaviours those elements run, `layer.css`, and the primitives (`definePrimitive`, `createParts`) for a component UI-SDK does not ship yet..
3. A component UI-SDK does not ship (Heatmap, Lightbox, Image, BrowserFrame, Kbd, Card, Badge, Alert, Table, Skeleton, Spinner, Empty, ButtonGroup, Breadcrumb, CodeBlock, CopyButton, ThemeToggle) is still a UI-SDK primitive of its own.
4. Style the native control or the UI-SDK part. Put classes on the inner `button` or `input` when the part wraps one.
5. Compose the exact parts in the UI-SDK docs. Field is `Field`, `FieldLabel`, the control, `FieldDescription` and `FieldError`. Related fields go in `FieldSet`, `FieldLegend`, and `FieldGroup`. Checkbox, Switch and Radio are the control only; wrap them in a label at the call site. Group labels are their own parts: `SelectGroupLabel`, `ComboboxGroupLabel`, `MenuGroupLabel`.
6. Put each UI-SDK part at the call site: `DialogBackdrop` beside `DialogContent`, `SelectValue` inside `SelectTrigger`, `SelectList` inside `SelectContent`, `AccordionHeader` around `AccordionTrigger`, `TabsTab` and `TabsPanel`, `TooltipTrigger` and `TooltipContent`. `DatePickerContent` holds the calendar markup the date-picker docs write out. A trigger wraps a native `button` or link, including `TooltipTrigger`. `Toaster` keeps the region template baked in.
7. There are no Astro islands. Behaviour comes from custom elements.

## Files

```
packages/components/src/components/ui/<name>/
  <Name>.astro           the root component
  <Name><Part>.astro     one file per part: SelectTrigger, SelectItem, …
  <name>.ts              the primitive of a custom component, or a re-export of a UI-SDK helper such as toast
  variants.ts            styling only (see Styling)
  <topic>.ts             any other shared code, named for what it holds: heatmap/scale.ts
```

The kit is not installed as a package: the `raybel` command copies a folder into the user's `src/`, so `@/components/ui/…` is the path both here and there.

- The registry reads what a component depends on from its imports, so there is no list to keep. Theme tokens and utilities ship with `theme`, which every component depends on.
- Imports inside the component's own folder are relative (`./select`). Everything else uses the alias (`@/components/ui/button/Button.astro`, `@/lib/ui/utils`).
- `src/lib/ui` holds what several components share: `utils` (`cn`, `uid`, `onPropertySet`) and `popup` (the look of popups and their rows). A helper that one component needs stays in that component.
- A UI-SDK part writes only the attributes it renames or changes (`default-value={defaultValue}`, `disabled={disabled || undefined}`) and then spreads `{...rest}`, which carries the others: never `debug={debug}`. A boolean the SDK turns on by default is written as `"false"` when off: `loop={loop === false ? "false" : loop}`.
- A hook is a helper a script calls to start something and stop it later, named `use…`. It lives in `src/hooks/ui`. `use-breakpoint` (`useBreakpoint("md:max-lg")`) gives scripts Tailwind's breakpoint names, read from the theme.
- A UI-SDK component imports `@ui-sdk/web/<name>` from the root component's `<script>`. Closed popups keep `hidden` until the elements upgrade.

## Props

```astro
---
import type { HTMLAttributes } from "astro/types";

type Props = Omit<HTMLAttributes<"div">, "role"> & {
	/** One line: what it does, and its default when that is not obvious. */
	defaultOpen?: boolean;
};
const { defaultOpen = false, class: className, ...rest } = Astro.props;
---
```

- **Native attributes pass through.** `Props` starts from the native attributes of one element: `HTMLAttributes<"tag">`, or `ComponentProps<typeof Button>` when the root is another component. `...rest` goes on that element. `Omit` the native attributes the component defines differently.
- **The component's own attributes win.** On a native element write `{...rest}` last: Astro prints a duplicate attribute and the browser keeps the first one. On a component root write `{...rest}` first: props are an object and the later key wins.
- **`class` goes on the outermost element.** For a form control, every other attribute goes on the native control.
- **Every prop has a one-line doc comment.** It shows in the editor when someone uses the component.
- **Defaults live only in the destructuring.** Scripts never repeat them (see Data attributes).
- **Names:**
  - Starting state uses the UI-SDK name: `defaultValue`, `defaultChecked`, `defaultOpen`, `defaultPressed`. Live state stays `value`, `checked`, `open`, `pressed`. Astro camelCase props become the SDK kebab-case attributes (`default-value`, `read-only`, `side-offset`).
  - Pass every other SDK attribute through. Do not rename `readOnly`, `sideOffset`, `closeDelay` or `closeOnOutsidePress`.
  - A part outside its root takes `for`. Put `for` on the `ui-*` element. `asChild` writes the SDK `as-child` attribute.
  - Group headings are their own parts: `MenuGroupLabel`, `SelectGroupLabel`, `ComboboxGroupLabel`. A form control is named by `FieldLabel`. `aria-label` is the name a screen reader uses when there is no visible text.
  - Booleans are positive and off by default where possible: `disabled`, `required`, `multiple`.
  - `size` uses `xs | sm | default | lg`, `variant` uses `default | secondary | ghost | outline | destructive | …` as each component supports.
  - Floating panels take `side`, `align` and `sideOffset` on the content part, matching UI-SDK.

## DOM contract

The markup is the interface between a component, UI-SDK, and anyone styling it.

| Attribute                                                        | Meaning                                                                                                                            | Example                       |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `ui-<name>`                                                      | A UI-SDK custom element. The kebab-case name of the component or part.                                                             | `ui-select`, `ui-select-item` |
| `data-slot="<name>"`, `"<name>-<part>"`                          | UI-SDK's own marker for a root and its parts. Custom components write it in the markup too, so it is there before the script runs. | `data-slot="card-title"`      |
| `data-part="<part>"`                                             | Only on a UI-SDK component used inside a custom one, whose `data-slot` is already taken.                                           | `trigger`, `content`, `item`  |
| `data-open`, `data-checked`, `data-highlighted`, `data-selected` | State UI-SDK writes. Style with `data-open:`, `data-checked:`, and the rest.                                                       |                               |
| `--anchor-width`, `--available-height`                           | Popup size hooks from UI-SDK.                                                                                                      |                               |

Where an `rb-` element wraps a native one (`<kbd>`, `<img>`, `<table>`, a list, a link or a paragraph), `class` and the other attributes go on the native element.

Triggers and closes wrap a native `<button>` or link. Standalone Button wraps `ui-button`. Accordion open state starts as `defaultValue`. Avatar takes a direct child `img`. Menus divide groups with `MenuSeparator`. Selects and comboboxes put items in `SelectList` and `ComboboxList`. `TabsList` is `ui-tabs-list`; compose `TabsIndicator` inside it. Calendar weeks keep the SDK table layout.

## Scripts

Every custom component with an element of its own is a UI-SDK primitive (Icon and PanelButton only compose others): `<name>.ts` calls `definePrimitive` and `createParts`, and the component's `<script>` imports it, `import "./<name>"`. There is no wrapper of our own around either.

```ts
const card = definePrimitive({
  name: "card",
  state: () => ({}),
  api: () => ({}),
  slots: (slot) => ({ root: slot({}), title: slot({}) }),
});

createParts(card, { root: "rb-card", title: "rb-card-title" });
```

- `name` is the folder's name. It prefixes each part's `data-slot` (`card-title`), and the tags are `rb-<name>` and `rb-<name>-<part>`. Write the `data-slot` in the markup too, so the part is styled before the script runs.
- Every part is a slot. A part that needs a native element (`p`, `ol`, `a`, `img`) wraps it: `{ tag, target: wrappedChild("p"), display: "contents" }`. A part that wraps a `<Button>` uses `target: wrappedButton`, which reaches past `<ui-button>` to the button itself. Table rows and cells stay native: the HTML parser allows no other element inside a table.
- What a component knows is `state`; what it does is `api`. A slot turns state into attributes (`attrs`) and input into calls (`press`, `on`). Never set an attribute or add a click listener by hand where a slot can.
- What comes from markup is an `option`, or a part's `prop`. A change people should hear about goes through `createChange`, which fires `<key>change` and lets it be cancelled.
- `bind` is for what only an element can do (measuring, observers, focus, motion) and returns its cleanup. When there is much of it, it goes in a file of its own, as `lightbox/stage.ts`.
- A slot that changes often on many parts takes `selects`, so a change reaches only the parts it concerns.
- Reach for the core's helpers first: `announce`, `isRTL`, `elements`, `createPreference`, `createLocalStorage`.
- Durations live in CSS only. To wait for an exit, wait on `el.getAnimations()`; never a timer of your own.
- Script state that styles depend on is a presence attribute (`data-closing`), not a class.
- Behaviour a UI-SDK component needs from us (the combobox's anchor and label, the date picker's trigger text) is a primitive too: a hidden `rb-` element placed last inside it, whose `bind` wires `el.parentElement` and returns the cleanup.
- Methods listed in `createParts`' `api` are on `element.api`: `document.querySelector("rb-lightbox").api.next()`.

## Styling

- Import `@ui-sdk/core/layer.css` before Tailwind, and `@ui-sdk/core/web.css` in `layer(components)` after it. Start from the SDK look and animations; add CSS only for what they do not cover. `theme.css` maps the `--ui-*` variables to the kit tokens.
- Tailwind classes in the markup. A `<style>` block only when the CSS needs maths that would be unreadable as classes. Scope it with `:where([data-slot="<name>"])` so it adds no specificity.
- Every icon is `<Icon name="…">` from `@/components/ui/icon/Icon.astro`. No inline `<svg>`, no shapes drawn with CSS, no text symbols (✓, ×). A new icon is added to `icon/registry.ts` (Remix Icon: `-line` style, `-fill` for the carets) under a name of our own, and used by that name. Swapping the drawing behind a name never touches a component. Size and colour come from classes; `size-4` is the default.
- Popups, dialogs and their backdrops take their surface from `web.css`. Corners follow the kit scale: `rounded-md` for panels, `rounded-sm` for rows, `rounded-lg` for a dialog. Rounded corners are squircles; add `corner-round` to opt one element out.
- Motion uses the theme tokens (`--duration-in`, `--duration-out`, `--ease-in`, …) and honours `prefers-reduced-motion` in CSS.
- `variants.ts` holds styling only:
  - `<name>Variants(options)`: builds classes from options.
  - `<name>Class`: a fixed class string, or a map of them keyed by size or variant.
  - Types: `<Name>Size`, `<Name>Variant`.
  - Shared list styling for every popover-based component lives in `lib/ui/popup.ts`.

## Comments

- `/** … */` on every export and every prop: what it is, in one line.
- `//` inside code explains why, never what.
- In markup, comments are `{/* … */}`, which Astro drops. `<!-- … -->` is shipped to every page that uses the component, so it is never used (Biome suppressions included).
- An exception to these rules carries a comment that says what it works around.

## Docs

- Every component folder has a page at `apps/www/src/content/docs/components/<name>.mdx`, with its examples in `apps/www/src/demos/<name>/`. `pnpm check` fails when a page or a demo is missing.
- A page follows the order of `button.mdx`. A section with nothing to say is left out.
- A demo imports with `@/`, as a user's project does, and its script finds it by a `data-demo` attribute.
- The browser tests run against these pages, so a first demo that a test names keeps what the test reads.
