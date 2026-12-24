/**
 * Writes registry/: one JSON file per installable item, which the raybel command copies into a
 * project. An item's files are its source; what it depends on is read from their imports, so there is
 * no list to keep by hand. With --check, fails when registry/ no longer matches the source.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "packages/components/src");
const OUT = join(ROOT, "registry");
const DOCS = join(ROOT, "apps/www/src/content/docs/components");
const PINS = JSON.parse(
  readFileSync(join(ROOT, "packages/components/package.json"), "utf8"),
).dependencies;
/** Packages the user's project already has by definition. */
const PROVIDED = new Set(["astro"]);

const fail = (message) => {
  console.error(`registry: ${message}`);
  process.exit(1);
};

const list = (dir) =>
  readdirSync(join(SRC, dir), { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .map((entry) => ({
      path: posix.join(dir, entry.name),
      folder: entry.isDirectory(),
    }));

const walk = (dir) =>
  list(dir).flatMap(({ path, folder }) => (folder ? walk(path) : [path]));

// ---------- Items: every component folder, and the shared files they stand on
const items = new Map();
for (const { path, folder } of list("components/ui"))
  if (folder) items.set(basename(path), walk(path));
items.set("theme", walk("styles"));
items.set("utils", ["lib/ui/utils.ts"]);
items.set("popup", ["lib/ui/popup.ts"]);
items.set("define", ["lib/ui/define.ts"]);
items.set("use-breakpoint", ["hooks/ui/use-breakpoint.ts"]);
items.set("use-each", ["hooks/ui/use-each.ts"]);

const owner = new Map();
for (const [name, files] of items)
  for (const file of files) owner.set(file, name);
for (const file of walk("components").concat(walk("lib"), walk("hooks")))
  if (!owner.has(file)) fail(`${file} belongs to no item`);

/** The source file an import path names, as a bundler would find it. */
const resolve = (path) =>
  ["", ".ts", ".astro", ".css", "/index.ts"]
    .map((end) => path + end)
    .find((file) => owner.has(file));

/** Every module a file imports: statements, side-effect imports, import() and CSS @import. */
function imports(text) {
  // Comments are dropped first, so an example in one is not read as an import.
  const code = text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  const patterns = [
    /^[ \t]*(?:import|export)\b(?:[^;'"]*?\bfrom)?[ \t]*["']([^"']+)["']/gm,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
    /^[ \t]*@import\s+["']([^"']+)["']/gm,
  ];
  return patterns.flatMap((p) => [...code.matchAll(p)].map((m) => m[1]));
}

/** Forms the reader above cannot follow, so the files they pull in would be left out. */
const UNREADABLE = /import\.meta\.glob|^\s*@(?:plugin|reference|config)\s/m;

const sorted = (values) => [...values].sort();

/** The title and description of a component's docs page, so they are written once. */
function about(name) {
  const page = join(DOCS, `${name}.mdx`);
  if (!existsSync(page)) return {};
  const front = readFileSync(page, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1];
  const field = (key) =>
    front?.match(new RegExp(`^${key}: (.+)$`, "m"))?.[1].trim();
  return { title: field("title"), description: field("description") };
}

function build(name, paths) {
  const needs = new Set();
  const packages = new Set();
  // Every component is styled by the theme's tokens and utilities, which no import shows.
  if (name !== "theme" && paths[0].startsWith("components/"))
    needs.add("theme");

  const files = sorted(paths).map((path) => {
    const content = readFileSync(join(SRC, path), "utf8");
    if (UNREADABLE.test(content))
      fail(`${path} pulls in files in a way the registry cannot follow`);
    for (const id of imports(content)) {
      const bare = id.split("?")[0];
      if (bare.startsWith(".") || bare.startsWith("@/")) {
        const target = resolve(
          bare.startsWith("@/")
            ? bare.slice(2)
            : posix.join(dirname(path), bare),
        );
        if (!target) fail(`${path} imports "${id}", which is in no item`);
        if (owner.get(target) !== name) needs.add(owner.get(target));
        continue;
      }
      const parts = bare.split("/");
      const pkg = bare.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
      // `astro:` modules are built into Astro.
      if (PROVIDED.has(pkg) || pkg.startsWith("astro:")) continue;
      if (!PINS[pkg])
        fail(`${path} imports "${pkg}", which has no version in the kit`);
      packages.add(pkg);
    }
    return { path, content };
  });

  return {
    name,
    ...about(name),
    registryDependencies: sorted(needs),
    dependencies: Object.fromEntries(sorted(packages).map((p) => [p, PINS[p]])),
    files,
  };
}

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const built = sorted(items.keys()).map((name) => build(name, items.get(name)));
const output = new Map(built.map((item) => [`${item.name}.json`, json(item)]));
output.set(
  "index.json",
  json({ items: built.map(({ files, ...summary }) => summary) }),
);

const present = existsSync(OUT) ? readdirSync(OUT) : [];
if (process.argv.includes("--check")) {
  const stale = [
    ...[...output].filter(
      ([file, text]) =>
        !present.includes(file) ||
        readFileSync(join(OUT, file), "utf8") !== text,
    ),
    ...present.filter((file) => !output.has(file)).map((file) => [file]),
  ].map(([file]) => file);
  if (stale.length)
    fail(`out of date (${stale.join(", ")}). Run pnpm registry.`);
  console.log(`Registry: ${built.length} items, up to date.`);
} else {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT);
  for (const [file, text] of output) writeFileSync(join(OUT, file), text);
  console.log(`Registry: wrote ${built.length} items.`);
}
