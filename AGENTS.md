## Development

The site is in `apps/www`; run `astro` from there. When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

## UI kit conventions

Before adding or changing anything in `packages/components/src`, read [CONVENTIONS.md](CONVENTIONS.md) and follow it. Every component must match it.

Before using UI-SDK, read `packages/components/node_modules/@ui-sdk/web/docs/llms.txt` and the page for the component you are changing.
