/** Reading the registry and writing its files into a project. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

/** Where components come from unless --registry says otherwise. */
export const DEFAULT_REGISTRY =
  "https://raw.githubusercontent.com/Rayyan-Balami/raybel-ui/main/registry";

const NAME = /^[a-z0-9-]+$/;
const PACKAGE = /^(@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/;
const VERSION = /^[\w.^~*-]+$/;

/** One JSON file of a registry: a URL base, or a folder on disk. */
export async function load(registry, file) {
  if (!/^https?:\/\//.test(registry)) {
    const path = join(registry, file);
    try {
      return JSON.parse(readFileSync(path, "utf8"));
    } catch (error) {
      throw new Error(`Could not read ${path}: ${error.message}`);
    }
  }
  const url = `${registry.replace(/\/$/, "")}/${file}`;
  const response = await fetch(url).catch((error) => {
    throw new Error(`Could not reach ${url}: ${error.cause?.message ?? error}`);
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json().catch(() => {
    throw new Error(`${url} did not answer with JSON`);
  });
}

/** The names a registry offers, with what each depends on. */
export async function index(registry) {
  return (await load(registry, "index.json")).items;
}

/** The named items and everything they depend on, each once, dependencies first. */
export async function collect(registry, names) {
  const known = new Set((await index(registry)).map((item) => item.name));
  const unknown = names.filter((name) => !known.has(name));
  if (unknown.length) {
    const close = unknown
      .map((name) => name.toLowerCase())
      .filter((name) => known.has(name));
    throw new Error(
      `Unknown component: ${unknown.join(", ")}. ${
        close.length
          ? `Did you mean ${close.join(", ")}?`
          : 'Run "raybel list" to see them.'
      }`,
    );
  }
  const items = new Map();
  const visit = async (name) => {
    if (!NAME.test(name)) throw new Error(`Bad item name "${name}"`);
    if (items.has(name)) return;
    items.set(name, null);
    const item = await load(registry, `${name}.json`);
    for (const needed of item.registryDependencies) await visit(needed);
    items.delete(name);
    items.set(name, item);
  };
  for (const name of names) await visit(name);
  return [...items.values()];
}

/** The packages the items need, as name to version. */
export function packagesOf(items) {
  const packages = Object.assign({}, ...items.map((item) => item.dependencies));
  for (const [name, version] of Object.entries(packages))
    if (!PACKAGE.test(name) || !VERSION.test(version))
      throw new Error(`Bad dependency "${name}@${version}"`);
  return packages;
}

/**
 * Copy the items' files into `<project>/src`. A file that is already there and differs is
 * kept, unless it belongs to an item named in `overwrite`: what that item builds on, such as
 * the theme, stays yours. Every path is checked before anything is written.
 */
export function write(items, project, { overwrite = [] } = {}) {
  const src = resolve(project, "src");
  const files = items.flatMap((item) =>
    item.files.map(({ path, content }) => {
      const target = resolve(src, path);
      if (!target.startsWith(src + sep))
        throw new Error(`"${path}" would be written outside src/`);
      return { path, content, target, replace: overwrite.includes(item.name) };
    }),
  );
  const result = { added: [], updated: [], kept: [] };
  for (const { path, content, target, replace } of files) {
    const exists = existsSync(target);
    if (exists && readFileSync(target, "utf8") === content) continue;
    if (exists && !replace) {
      result.kept.push(path);
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    result[exists ? "updated" : "added"].push(path);
  }
  return result;
}
