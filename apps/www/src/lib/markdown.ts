/** The Markdown twin of a docs page, for "Copy page" and for agents. */
import type { Page } from "./nav";
import { note, parts } from "./props";
import { item, needs, packages } from "./registry";

const demos = import.meta.glob<string>("../demos/*/*.astro", {
  eager: true,
  query: "?raw",
  import: "default",
});

/** Where a page's Markdown lives. */
export const markdownHref = (page: Page) => `/docs/${page.id}.md`;

const fence = (lang: string, code: string) =>
  `\`\`\`${lang}\n${code.trimEnd()}\n\`\`\``;

const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => "---"), ...rows]
    .map((row) => `| ${row.map((c) => c.replaceAll("|", "\\|")).join(" | ")} |`)
    .join("\n");

/** A `head={[…]}` or `rows={[…]}` attribute, written as plain strings. */
function list(tag: string, name: string) {
  const found = tag.match(new RegExp(`${name}=\\{(\\[[\\s\\S]*?\\])\\}`));
  if (!found) throw new Error(`Table without ${name}`);
  return JSON.parse(found[1].replace(/,(\s*\])/g, "$1"));
}

const attribute = (tag: string, name: string) =>
  tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "";

const writers: Record<string, (tag: string) => string> = {
  Demo(tag) {
    const name = attribute(tag, "name");
    const source = demos[`../demos/${name}.astro`];
    if (!source) throw new Error(`No demo "${name}"`);
    return fence("astro", source);
  },
  PackageCommand(tag) {
    const run = attribute(tag, "run");
    return fence(
      "bash",
      run ? `npx ${run}` : `npm install ${attribute(tag, "add")}`,
    );
  },
  Install(tag) {
    const name = attribute(tag, "item");
    const files = [...needs(name), name].flatMap((n) => item(n).files);
    return [
      fence("bash", `npx raybel@latest add ${name}`),
      `Or copy these files into \`src/\`: ${files.map((f) => `\`${f.path}\``).join(", ")}.`,
    ].join("\n\n");
  },
  Table: (tag) => table(list(tag, "head"), list(tag, "rows")),
  PropsTable(tag) {
    const found = parts(attribute(tag, "component"));
    const sections = found.map((part) =>
      [
        `### ${part.name}`,
        part.inherits.length
          ? `Also accepts ${[...new Set(part.inherits)].join(", ")}.`
          : "",
        part.props.length
          ? table(
              ["Prop", "Type", "Default", "Description"],
              part.props.map((p) => [
                p.required ? `${p.name} (required)` : p.name,
                `\`${p.type}\``,
                p.default ? `\`${p.default}\`` : "",
                p.description,
              ]),
            )
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    );
    return [note(found), ...sections].filter(Boolean).join("\n\n");
  },
  Dependencies(tag) {
    const name = attribute(tag, "item");
    const deps = Object.entries(packages(name)).map(([p, v]) => `${p}@${v}`);
    return `Builds on: ${needs(name).join(", ")}.\n\nPackages: ${deps.join(", ")}.`;
  },
};

/** The page as Markdown, with each docs component written out. */
export function markdown(page: Page) {
  // Code is left as written: only the tags in the prose stand for something.
  const body = (page.body ?? "")
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((chunk, i) =>
      i % 2
        ? chunk
        : chunk.replace(/<([A-Z]\w*)\b[\s\S]*?\/>/g, (tag, name) => {
            const write = writers[name];
            if (!write)
              throw new Error(`No Markdown for <${name}> in ${page.id}`);
            return write(tag);
          }),
    )
    .join("");
  return `# ${page.data.title}\n\n${page.data.description}\n\n${body.trim()}\n`;
}
