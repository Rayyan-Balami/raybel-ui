# raybel/ui

Accessible components for Astro and Tailwind CSS that you copy into your project and own. Behaviour comes from [UI SDK](https://ui-sdk.dev) custom elements. No framework islands.

## Use it

In an Astro project (Node 22.23.4 or newer):

```
npx raybel@latest init
npx raybel@latest add button
```

`init` sets up Tailwind, the `@/*` alias and the theme. Then import the theme once, in your layout. It already imports Tailwind.

```astro
---
import "@/styles/raybel.css";
import Button from "@/components/ui/button/Button.astro";
---

<Button>Save</Button>
```

`add` copies a component and what it builds on into `src/`, and keeps files you have changed unless you name their component with `--overwrite`. `list` shows every component, `view <name>` prints one without writing anything.

To retheme, edit the `:root` and `.dark` blocks in `src/styles/theme.css`. `<html class="dark">` switches to dark.

## Work on it

```
packages/components/   the components: the one source
packages/cli/          the raybel command
apps/www/              the site and docs
registry/              generated from the components, read by the command
scripts/               registry build and convention checks
```

```
pnpm install
pnpm dev        # the site
pnpm build
pnpm check      # lint, conventions, registry, types, tests
pnpm registry   # rebuild registry/ after changing a component
pnpm test:browser   # behaviour and ARIA patterns in Chromium (once: pnpm exec playwright install chromium)
```

Every component follows [CONVENTIONS.md](CONVENTIONS.md). Read it before adding or changing one.

## License

[MIT](LICENSE)
