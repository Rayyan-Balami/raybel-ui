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
