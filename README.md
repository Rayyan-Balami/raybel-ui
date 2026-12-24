# raybel-ui

Astro UI kit: project-owned styling on `@ui-sdk/web` custom elements, composed the way the UI-SDK docs show. `@ui-sdk/core` holds those behaviours and the primitives for a component the library does not ship.

Every component follows the rules in [CONVENTIONS.md](CONVENTIONS.md): how props, markup, scripts and styles are written. Read it before adding or changing one.

## Use in another Astro project

Install the kit and its peers:

```
pnpm add raybel-ui astro @ui-sdk/web @ui-sdk/core tailwindcss
```

Import the stylesheet and the components you need:

```astro
---
import { Button, Field, FieldLabel, Input } from "raybel-ui";
import "raybel-ui/styles.css";
---

<Field>
  <FieldLabel>Email</FieldLabel>
  <Input name="email" type="email" />
  <Button type="submit">Save</Button>
</Field>
```

Direct file imports also work:

```astro
---
import Button from "raybel-ui/components/ui/button/Button.astro";
---
```

Toast helpers live on the same barrel, and on `raybel-ui/toast`:

```ts
import { toast } from "raybel-ui";
```

The consuming app still needs Tailwind. `raybel-ui/styles.css` loads the UI SDK layer and default look, the kit theme, and the extra utilities the components use. Point Tailwind at the kit source so those classes are kept:

```css
@import "tailwindcss";
@source "../node_modules/raybel-ui/src";
@import "raybel-ui/styles.css";
```

Put `<Toaster />` once in the layout if the page uses `toast()`. Add `progress` to it to show a countdown bar on each toast.

Public helpers: `cn`, `uid`, `buttonVariants`, `defineElement`, `useBreakpoint`. `defineElement` registers a custom component as a UI-SDK primitive. File imports also work: `raybel-ui/lib/ui/utils`, `raybel-ui/lib/ui/define` and `raybel-ui/hooks/ui/use-breakpoint`.

## Theming

Light values sit on `:root`, dark values on `.dark`, and `<html class="dark">` switches. To use your own theme, redefine those two blocks after importing `raybel-ui/styles.css`. The UI SDK's `--ui-*` variables follow these tokens.

The kit adds `--destructive-foreground`, `--border-strong`, `--border-hover`, `--secondary-strong`, `--heatmap`, `--heatmap-empty`, `--popup-shadow` and the motion timings. All have defaults.

## Commands

All commands run from the project root:

| Command                  | Action                                                            |
| :----------------------- | :---------------------------------------------------------------- |
| `pnpm install`           | Install dependencies                                              |
| `pnpm dev`               | Start the local dev server                                        |
| `pnpm build`             | Build the production site to `./dist/`                            |
| `pnpm preview`           | Preview the production build                                      |
| `pnpm check`             | Format, lint, and typecheck                                       |
| `pnpm check:format`      | Check formatting                                                  |
| `pnpm check:lint`        | Check lint                                                        |
| `pnpm check:types`       | Typecheck with `astro sync` and `tsc --noEmit --runExternalCode`  |
| `pnpm check:fix`         | Apply Biome format, lint, and import fixes                        |
| `pnpm check:conventions` | Check every UI component against [CONVENTIONS.md](CONVENTIONS.md) |

## Typecheck

Typecheck with `pnpm check:types`. It runs `astro sync`, then `tsc --noEmit --runExternalCode`, and `.astro` files go through `@astrojs/ts-content-mapper`.

Icons from [Remix Icon](https://remixicon.com), licensed under the Remix Icon License v1.0.
