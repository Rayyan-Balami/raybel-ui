# UI kit conventions

Every component in `packages/components/src/components/ui` follows these rules, so that each one reads, installs and behaves like the others. When a component needs an exception, its code says why in a comment.

`pnpm check` enforces every rule a script can test (`scripts/check-conventions.mjs`): file names, UI-SDK imports, `defineElement` names on custom components, prop docs, `{...rest}` order, `-trigger` button parts, icon use, `variants.ts` exports, import paths, doc comments on exports, and `<style>` scoping. The rest is for review.

## One way only

The kit is still changing fast and each user owns their copy, so nothing is kept for old code. When a name or an API changes, change it everywhere in the same edit: no aliases, no deprecated props, no compatibility shims.

## UI-SDK first

1. Use `@ui-sdk/web` for every component the kit ships that UI-SDK already has: Button, Dialog, Select, and the rest of that set. Import the matching `@ui-sdk/web/<name>` entry so the custom elements register in the browser.
2. `@ui-sdk/core` is the peer package. It holds the behaviours those elements run, `layer.css`, and the primitives (`definePrimitive`, `createParts`) for a component UI-SDK does not ship yet. Register it with `defineElement` (see Scripts).
3. A component UI-SDK does not ship (Heatmap, Lightbox, Image, BrowserFrame, Kbd, Card, Badge, Alert, Table, Skeleton, Spinner, Empty, ButtonGroup, CodeBlock, CopyButton, ThemeToggle) is still a UI-SDK primitive, registered with `defineElement`.
4. Style the native control or the UI-SDK part. Put classes on the inner `button` or `input` when the part wraps one.
5. Compose the exact parts in the UI-SDK docs. Field is `Field`, `FieldLabel`, the control, `FieldDescription` and `FieldError`. Related fields go in `FieldSet`, `FieldLegend`, and `FieldGroup`. Checkbox, Switch and Radio are the control only; wrap them in a label at the call site. Group labels are their own parts: `SelectGroupLabel`, `ComboboxGroupLabel`, `MenuGroupLabel`.
6. Put each UI-SDK part at the call site: `DialogBackdrop` beside `DialogContent`, `SelectValue` inside `SelectTrigger`, `SelectList` inside `SelectContent`, `AccordionHeader` around `AccordionTrigger`, `TabsTab` and `TabsPanel`, `TooltipTrigger` and `TooltipContent`. `DatePickerContent` holds the calendar markup the date-picker docs write out. A trigger wraps a native `button` or link, including `TooltipTrigger`. `Toaster` keeps the region template baked in.
7. There are no Astro islands. Behaviour comes from custom elements.

## Files

```
packages/components/src/components/ui/<name>/
  <Name>.astro           the root component
  <Name><Part>.astro     one file per part: SelectTrigger, SelectItem, …
  <name>.ts              client script for a custom component, or a re-export of a UI-SDK helper such as toast
  variants.ts            styling only (see Styling)
  <topic>.ts             any other shared code, named for what it holds: heatmap/scale.ts
```

The kit is not installed as a package: the `raybel` command copies a folder into the user's `src/`, so `@/components/ui/…` is the path both here and there.

- The registry reads what a component depends on from its imports, so there is no list to keep. Theme tokens and utilities ship with `theme`, which every component depends on.
- Imports inside the component's own folder are relative (`./select`). Everything else uses the alias (`@/components/ui/button/Button.astro`, `@/lib/ui/utils`).
- `src/lib/ui` holds what several components share: `utils` (`cn`, `uid`, `onPropertySet`), `define` (`defineElement`) and `popup` (the look of popups and their rows). A helper that one component needs stays in that component.
- A UI-SDK part writes each attribute itself (`default-value={defaultValue}`) and then spreads `{...rest}`. A boolean the SDK turns on by default is written as `"false"` when off: `loop={loop === false ? "false" : loop}`.
- A hook is a helper a script calls to start something and stop it later, named `use…`. It lives in `src/hooks/ui`. `use-breakpoint` (`useBreakpoint("md:max-lg")`) gives scripts Tailwind's breakpoint names, read from the theme. `use-each` (`useEach(selector, setup)`) wires every match once, including ones added later: use it instead of a one-time `querySelectorAll`.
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

| Attribute                                                        | Meaning                                                                      | Example                       |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------- |
| `ui-<name>`                                                      | A UI-SDK custom element. The kebab-case name of the component or part.       | `ui-select`, `ui-select-item` |
| `data-ui="<name>"`                                               | The root of a component UI-SDK does not ship.                                | `data-ui="heatmap"`           |
| `data-slot="<part>"`                                             | A styled part that no script reads, as UI-SDK names its own parts.           | `data-slot="avatar-badge"`    |
| `data-part="<part>"`                                             | A named piece of a custom component.                                         | `trigger`, `content`, `item`  |
| `data-open`, `data-checked`, `data-highlighted`, `data-selected` | State UI-SDK writes. Style with `data-open:`, `data-checked:`, and the rest. |                               |
| `--anchor-width`, `--available-height`                           | Popup size hooks from UI-SDK.                                                |                               |

`Kbd` and `BrowserFrame` have no `data-ui`. On `Kbd`, `Image` and `Table`, `class` and the other attributes go on the native element (`<kbd>`, `<img>`), not the `rb-` wrapper.

Triggers and closes wrap a native `<button>` or link. Standalone Button wraps `ui-button`. Accordion open state starts as `defaultValue`. Avatar takes a direct child `img`. Menus divide groups with `MenuSeparator`. Selects and comboboxes put items in `SelectList` and `ComboboxList`. `TabsList` is `ui-tabs-list`; compose `TabsIndicator` inside it. Calendar weeks keep the SDK table layout.

## Scripts

A custom component still uses:

```ts
function create<Name>(root: HTMLElement): () => void {
  // 1. read parts and options once (root.querySelector, root.dataset)
  // 2. wire behaviour
  // 3. return a cleanup that undoes every listener
}
```

The same file registers the element, `defineElement("<name>", { bind: create<Name> })`, and the component's `<script>` imports it: `import "./<name>"`. The root is `<rb-<name>>` with `data-ui="<name>"`; `bind` runs as each one joins the page and its cleanup as it leaves. A native root that cannot be a custom element, such as `<img>`, is wrapped and named with `child`.

- A component with no behaviour (Card, Badge, Skeleton) registers with `defineElement("<name>")` alone, with no `create` function.
- Read options once, as `data.option === "true"`.
- Durations live in CSS only. To wait for an exit, wait on `el.getAnimations()`; never a timer of your own.
- Script state that styles depend on is a presence attribute (`data-closing`), not a class.
- Combobox popup mode keeps a small script: the docs ask the page to anchor the content to the trigger, clear the query on open, restore focus on close, and set `itemToLabel`.

## Styling

- Import `@ui-sdk/core/layer.css` before Tailwind, and `@ui-sdk/core/web.css` in `layer(components)` after it. Start from the SDK look and animations; add CSS only for what they do not cover. `theme.css` maps the `--ui-*` variables to the kit tokens.
- Tailwind classes in the markup. A `<style>` block only when the CSS needs maths that would be unreadable as classes. Scope it with `:where([data-ui="<name>"])` so it adds no specificity.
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
