import { type CollectionEntry, getCollection } from "astro:content";

/** A docs page. */
export type Page = CollectionEntry<"docs">;

const GROUPS = [
  "Getting started",
  "Actions",
  "Forms",
  "Overlays",
  "Display",
  "Navigation",
  "Feedback",
] as const;

/** A link in the sidebar or the menu: filled when hovered or current. */
export const navLinkClass =
  "rounded-md px-2.5 py-1.5 text-sm text-muted-foreground no-underline hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground";

/** Where a page lives. The introduction is the front page of the docs. */
export const href = (page: Page) =>
  page.id === "introduction" ? "/docs" : `/docs/${page.id}`;

/** Every page, grouped and in reading order. */
export async function navigation() {
  const pages = await getCollection("docs");
  return GROUPS.map((name) => ({
    name,
    pages: pages
      .filter((page) => page.data.group === name)
      .sort(
        (a, b) =>
          a.data.order - b.data.order ||
          a.data.title.localeCompare(b.data.title),
      ),
  })).filter((group) => group.pages.length);
}
