import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import { markdown } from "../../lib/markdown";
import type { Page } from "../../lib/nav";

export async function getStaticPaths() {
  const pages = await getCollection("docs");
  return pages.map((page) => ({ params: { slug: page.id }, props: { page } }));
}

export const GET: APIRoute<{ page: Page }> = ({ props }) =>
  new Response(markdown(props.page), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
