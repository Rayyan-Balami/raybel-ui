#!/usr/bin/env node
/** raybel: copy components into an Astro project. */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  addAlias,
  addTailwind,
  assertInstalled,
  hasAlias,
  hasTailwind,
  install,
  readProject,
} from "./project.mjs";
import {
  collect,
  DEFAULT_REGISTRY,
  index,
  packagesOf,
  write,
} from "./registry.mjs";

const HELP = `raybel: add components to an Astro project

  raybel init              set up Tailwind, the @/ alias and the theme
  raybel add <name...>     copy components and what they depend on into src/
  raybel list              every component
  raybel view <name>       a component's files, without writing anything

  --overwrite                 replace your copy of the components you name
  --registry <url or folder>  read components from somewhere else
  --help, --version`;

const report = ({ added, updated, kept }) => {
  for (const path of added) console.log(`  added    src/${path}`);
  for (const path of updated) console.log(`  updated  src/${path}`);
  for (const path of kept) console.log(`  kept     src/${path}`);
  if (kept.length)
    console.log(
      "Kept files differ from the registry. To replace one, add its component by name with --overwrite.",
    );
  if (!added.length && !updated.length && !kept.length)
    console.log("Already up to date.");
};

/** Everything the names need, checked, before the project is touched. */
async function fetchItems(registry, names) {
  const items = await collect(registry, names);
  return { items, packages: packagesOf(items) };
}

function copy(project, { items, packages }, overwrite = []) {
  report(write(items, project, { overwrite }));
  install(project, packages);
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      overwrite: { type: "boolean", default: false },
      registry: { type: "string", default: DEFAULT_REGISTRY },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });
  const [command, ...names] = positionals;
  const { registry, overwrite } = values;
  const project = process.cwd();

  if (values.version) {
    const pkg = new URL("../package.json", import.meta.url);
    return console.log(JSON.parse(readFileSync(pkg, "utf8")).version);
  }
  if (values.help || !command) return console.log(HELP);

  if (command === "list") {
    for (const item of await index(registry))
      console.log(
        item.description
          ? `${item.name.padEnd(16)}${item.description}`
          : item.name,
      );
    return;
  }
  if (command === "view") {
    if (!names.length) throw new Error("Which component? raybel view button");
    for (const item of await collect(registry, names)) {
      if (!names.includes(item.name)) continue;
      console.log(`# ${item.name}`);
      console.log(
        `needs: ${item.registryDependencies.join(", ") || "nothing"}`,
      );
      console.log(
        `packages: ${Object.keys(item.dependencies).join(", ") || "none"}`,
      );
      for (const file of item.files)
        console.log(`\n--- src/${file.path} ---\n${file.content}`);
    }
    return;
  }
  if (command === "init") {
    readProject(project);
    assertInstalled(project);
    // Read the registry first, so a failure there leaves the project as it was.
    const wanted = await fetchItems(registry, ["theme", "utils"]);
    addTailwind(project);
    const todo = addAlias(project);
    // Never overwrites: a theme you have edited stays yours.
    copy(project, wanted);
    console.log(`
Done. Import the styles once, in your layout:

  import "@/styles/raybel.css";

It already imports Tailwind. The theme's fonts are Geist and JetBrains Mono: load them in your layout,
or change --ui-font-sans and --ui-font-mono in src/styles/theme.css.${todo ? `\n\n${todo}` : ""}`);
    return;
  }
  if (command === "add") {
    if (!names.length) throw new Error("Which component? raybel add button");
    readProject(project);
    const wanted = await fetchItems(registry, names);
    copy(project, wanted, overwrite ? names : []);
    if (!hasTailwind(project) || !hasAlias(project))
      console.warn(
        'Note: Tailwind or the "@/*" alias is not set up here. Run "raybel init".',
      );
    return;
  }
  throw new Error(`Unknown command "${command}".\n\n${HELP}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
