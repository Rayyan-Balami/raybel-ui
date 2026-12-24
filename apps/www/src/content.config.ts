import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/** Every docs page. The component pages are also where the registry gets its descriptions. */
const docs = defineCollection({
  loader: glob({ base: "./src/content/docs", pattern: "**/*.mdx" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    group: z.enum([
      "Getting started",
      "Actions",
      "Forms",
      "Overlays",
      "Display",
      "Navigation",
      "Feedback",
    ]),
    order: z.number().default(0),
  }),
});

export const collections = { docs };
