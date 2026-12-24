/** Looking at, and setting up, the project the components go into. */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const LOCKFILES = {
  "pnpm-lock.yaml": "pnpm",
  "yarn.lock": "yarn",
  "bun.lock": "bun",
  "bun.lockb": "bun",
  "package-lock.json": "npm",
};
const MANAGERS = new Set(Object.values(LOCKFILES));
const CONFIGS = ["mjs", "ts", "js", "mts", "cjs"].map(
  (ext) => `astro.config.${ext}`,
);
const TAILWIND_IMPORT = /@import\s+["']tailwindcss["']/;

/** `dir` and every folder above it. */
function* upwards(dir) {
  for (let at = resolve(dir); ; at = dirname(at)) {
    yield at;
    if (dirname(at) === at) return;
  }
}

/** A JSON file, naming it when it cannot be read. */
function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`Could not read ${file}: ${error.message}`);
  }
}

/** The project's package.json. Fails unless `dir` is an Astro project. */
export function readProject(dir) {
  const file = join(dir, "package.json");
  const pkg = existsSync(file) ? readJson(file) : null;
  const all = { ...pkg?.dependencies, ...pkg?.devDependencies };
  if (!all.astro)
    throw new Error(
      "Run this in an Astro project (no astro in package.json). Make one with: npm create astro@latest",
    );
  return { installed: all };
}

/** Fail unless the project's packages are installed, so Astro's own command can run. */
export function assertInstalled(dir) {
  for (const at of upwards(dir))
    if (
      existsSync(join(at, "node_modules/astro/package.json")) ||
      // Yarn can install without a node_modules folder.
      existsSync(join(at, ".pnp.cjs"))
    )
      return;
  throw new Error(
    "Astro is not installed here. Install the project's dependencies first.",
  );
}

/** The package manager the project names or has a lockfile for, else the one running this. */
export function packageManager(dir) {
  for (const at of upwards(dir)) {
    const file = join(at, "package.json");
    if (existsSync(file)) {
      const named = readJson(file).packageManager?.split("@")[0];
      if (MANAGERS.has(named)) return named;
    }
    for (const [lock, name] of Object.entries(LOCKFILES))
      if (existsSync(join(at, lock))) return name;
  }
  const agent = process.env.npm_config_user_agent?.split("/")[0];
  return MANAGERS.has(agent) ? agent : "npm";
}

function run(dir, command, args, { quiet = false } = {}) {
  // Package managers are .cmd files on Windows, which need a shell, and a shell reads ^.
  const shell = process.platform === "win32";
  const { status } = spawnSync(
    command,
    shell ? args.map((arg) => `"${arg}"`) : args,
    {
      cwd: dir,
      // Quiet hides what the command prints, not its errors.
      stdio: quiet ? ["ignore", "ignore", "inherit"] : "inherit",
      shell,
    },
  );
  if (status !== 0)
    throw new Error(`"${command} ${args.join(" ")}" failed. Run it yourself.`);
}

/** What to say about packages the project has at a version the components were not built with. */
export function mismatches(installed, packages) {
  return Object.entries(packages).flatMap(([name, version]) => {
    const have = installed[name];
    if (!have) return [];
    const wanted = version.replace(/^[\^~]/, "");
    const found = have.replace(/^[\^~]/, "");
    if (found === wanted) return [];
    // A beta has no compatible range. Otherwise only another major version matters.
    const major = (text) => text.match(/^\d+/)?.[0];
    const differs =
      wanted.includes("-") ||
      (major(found) !== undefined && major(found) !== major(wanted));
    return differs
      ? [`Note: ${name} is ${have}; these components use ${version}.`]
      : [];
  });
}

/** Install the packages the project lacks, at the versions the components were built with. */
export function install(dir, packages) {
  const { installed } = readProject(dir);
  for (const note of mismatches(installed, packages)) console.warn(note);
  const missing = Object.entries(packages).filter(([name]) => !installed[name]);
  if (!missing.length) return;
  const manager = packageManager(dir);
  const verb = manager === "npm" ? "install" : "add";
  const exact = manager === "yarn" || manager === "bun";
  // A beta is saved exactly: a range would let a later beta change the components under you.
  for (const beta of [false, true]) {
    const specs = missing
      .filter(([, version]) => version.includes("-") === beta)
      .map(([name, version]) => `${name}@${version}`);
    if (!specs.length) continue;
    console.log(`Installing ${specs.join(" ")}`);
    const flags = beta ? [exact ? "--exact" : "--save-exact"] : [];
    run(dir, manager, [verb, ...flags, ...specs]);
  }
}

const configOf = (dir) => CONFIGS.find((name) => existsSync(join(dir, name)));

/** Whether the Astro config already loads Tailwind. */
export function hasTailwind(dir) {
  const config = configOf(dir);
  return Boolean(
    config &&
      readFileSync(join(dir, config), "utf8").includes("@tailwindcss/vite"),
  );
}

/** Set Tailwind up with Astro's own command, unless the config already has it. */
export function addTailwind(dir) {
  const css = join(dir, "src/styles/global.css");
  const had = existsSync(css);
  if (had && TAILWIND_IMPORT.test(readFileSync(css, "utf8")))
    console.warn(
      "Note: src/styles/global.css imports Tailwind, and so does raybel.css. Keep one of the two.",
    );
  if (hasTailwind(dir)) return;
  const manager = packageManager(dir);
  const exec = { npm: ["npx"], pnpm: ["pnpm", "exec"], yarn: ["yarn"] }[
    manager
  ] ?? ["bunx"];
  console.log("Adding Tailwind");
  // Its closing advice names a stylesheet this removes again, so it is not shown.
  run(dir, exec[0], [...exec.slice(1), "astro", "add", "tailwind", "--yes"], {
    quiet: true,
  });
  // raybel.css imports Tailwind itself, so the file Astro just made would load it twice.
  if (
    !had &&
    existsSync(css) &&
    /^\s*@import\s+["']tailwindcss["'];?\s*$/.test(readFileSync(css, "utf8"))
  )
    rmSync(css);
}

/** JSON with comments and trailing commas, as tsconfig allows. Null when it is not that. */
function parseLoose(text) {
  const string = String.raw`("(?:\\.|[^"\\])*")`;
  const plain = text
    .replace(
      new RegExp(`${string}|//[^\\n]*|/\\*[\\s\\S]*?\\*/`, "g"),
      (_, kept) => kept ?? "",
    )
    .replace(
      new RegExp(`${string}|,(?=\\s*[}\\]])`, "g"),
      (_, kept) => kept ?? "",
    );
  try {
    return JSON.parse(plain);
  } catch {
    return null;
  }
}

/** Whether a config this one extends from a local file sets `paths`, which ours would replace. */
function inheritsPaths(config, dir) {
  return [config.extends ?? []].flat().some((name) => {
    if (!name.startsWith(".")) return false;
    const base = resolve(dir, name);
    const file = existsSync(base) ? base : `${base}.json`;
    if (!existsSync(file)) return false;
    const parent = parseLoose(readFileSync(file, "utf8"));
    if (!parent) return true;
    return (
      Boolean(parent.compilerOptions?.paths) ||
      inheritsPaths(parent, dirname(file))
    );
  });
}

/** The project's tsconfig, and how `@/*` should be written in it. */
function alias(dir) {
  const file = join(dir, "tsconfig.json");
  const text = existsSync(file) ? readFileSync(file, "utf8") : "{}";
  const config = parseLoose(text);
  const options = config?.compilerOptions ?? {};
  // Paths are read from baseUrl when there is one, else from the config's folder.
  const base = resolve(dir, options.baseUrl ?? ".");
  const under = relative(base, resolve(dir, "src")).split(sep).join("/");
  const target = !under
    ? "./*"
    : under.startsWith("..")
      ? `${under}/*`
      : `./${under}/*`;
  const current = [options.paths?.["@/*"] ?? []].flat();
  const mapped =
    current.length === 1 &&
    resolve(base, current[0]) === resolve(dir, "src", "*");
  return { file, text, config, options, target, current, mapped };
}

/** Whether `@/*` already points at src/. */
export function hasAlias(dir) {
  return alias(dir).mapped;
}

/** Point `@/*` at src/ in tsconfig.json. Returns what the user has to do by hand, if anything. */
export function addAlias(dir) {
  const { file, text, config, options, target, current, mapped } = alias(dir);
  const manual = `Add to tsconfig.json: "paths": { "@/*": ["${target}"] }`;
  if (!config) return manual;
  if (mapped) return null;
  if (current.length)
    return `tsconfig.json maps "@/*" to ${current.join(", ")}. The components expect ${target}.`;
  if (!options.paths && inheritsPaths(config, dir)) return manual;
  // Comments or trailing commas: rewriting the file would lose them.
  try {
    JSON.parse(text);
  } catch {
    return manual;
  }
  config.compilerOptions = {
    ...options,
    paths: { ...options.paths, "@/*": [target] },
  };
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
  return null;
}
