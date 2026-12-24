import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  addAlias,
  assertInstalled,
  mismatches,
  packageManager,
  readProject,
} from "../src/project.mjs";
import { collect, packagesOf, write } from "../src/registry.mjs";

const registry = fileURLToPath(new URL("../../../registry", import.meta.url));
const temp = () => mkdtempSync(join(tmpdir(), "raybel-"));
const item = (path, content = "new", name = "a") => ({
  name,
  files: [{ path, content }],
});

test("an item brings everything it depends on, dependencies first", async () => {
  const names = (await collect(registry, ["date-picker"])).map((i) => i.name);
  assert.equal(names.at(-1), "date-picker");
  for (const needed of [
    "combobox",
    "button",
    "popup",
    "use-breakpoint",
    "theme",
  ])
    assert.ok(names.includes(needed), needed);
  assert.ok(names.indexOf("popup") < names.indexOf("combobox"));
  assert.equal(new Set(names).size, names.length);
});

test("an unknown name is refused", async () => {
  await assert.rejects(collect(registry, ["nope"]), /Unknown component: nope/);
});

test("a path outside src is refused before anything is written", () => {
  const dir = temp();
  assert.throws(
    () => write([item("ok.txt"), item("../escape.txt")], dir),
    /outside src/,
  );
  assert.ok(!existsSync(join(dir, "src/ok.txt")));
});

test("a changed file is kept unless overwrite is set", () => {
  const dir = temp();
  assert.deepEqual(write([item("a.txt", "one")], dir).added, ["a.txt"]);
  assert.deepEqual(write([item("a.txt", "one")], dir), {
    added: [],
    updated: [],
    kept: [],
  });
  assert.deepEqual(write([item("a.txt", "two")], dir).kept, ["a.txt"]);
  assert.equal(readFileSync(join(dir, "src/a.txt"), "utf8"), "one");
  write([item("a.txt", "two")], dir, { overwrite: ["a"] });
  assert.equal(readFileSync(join(dir, "src/a.txt"), "utf8"), "two");
});

test("a dependency that could be a shell command is refused", () => {
  assert.throws(
    () => packagesOf([{ dependencies: { "a; rm -rf": "1" } }]),
    /Bad dependency/,
  );
});

test("the alias is added, and a tsconfig with comments is left alone", () => {
  const dir = temp();
  const file = join(dir, "tsconfig.json");
  writeFileSync(file, '{ "extends": "astro/tsconfigs/strict" }');
  assert.equal(addAlias(dir), null);
  const config = JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(config.compilerOptions.paths["@/*"], ["./src/*"]);
  writeFileSync(file, "{ // mine\n }");
  assert.match(addAlias(dir), /paths/);
  assert.equal(readFileSync(file, "utf8"), "{ // mine\n }");
});

test("a folder that is not an Astro project is refused", () => {
  assert.throws(() => readProject(temp()), /Astro project/);
});

test("overwriting one item leaves what it builds on alone", () => {
  const dir = temp();
  const items = (text) => [
    item("theme.css", text, "theme"),
    item("button.astro", text, "button"),
  ];
  write(items("one"), dir);
  const result = write(items("two"), dir, { overwrite: ["button"] });
  assert.deepEqual(result.updated, ["button.astro"]);
  assert.deepEqual(result.kept, ["theme.css"]);
  assert.equal(readFileSync(join(dir, "src/theme.css"), "utf8"), "one");
});

test("the alias follows baseUrl, and either spelling of src counts", () => {
  const dir = temp();
  const file = join(dir, "tsconfig.json");
  const paths = () =>
    JSON.parse(readFileSync(file, "utf8")).compilerOptions.paths["@/*"];
  writeFileSync(file, '{ "compilerOptions": { "baseUrl": "./src" } }');
  assert.equal(addAlias(dir), null);
  assert.deepEqual(paths(), ["./*"]);
  writeFileSync(file, '{ "compilerOptions": { "paths": { "@/*": "src/*" } } }');
  assert.equal(addAlias(dir), null);
  writeFileSync(
    file,
    '{ /* mine */ "compilerOptions": { "paths": { "@/*": ["./src/*",] } } }',
  );
  assert.equal(addAlias(dir), null);
});

test("paths from an extended config are not replaced", () => {
  const dir = temp();
  writeFileSync(
    join(dir, "base.json"),
    '{ "compilerOptions": { "paths": { "~/*": ["./src/*"] } } }',
  );
  const file = join(dir, "tsconfig.json");
  writeFileSync(file, '{ "extends": "./base" }');
  assert.match(addAlias(dir), /paths/);
  assert.equal(readFileSync(file, "utf8"), '{ "extends": "./base" }');
});

test("a range on the same version is not a mismatch", () => {
  const wanted = { a: "1.0.0-beta.2", b: "2.1.0" };
  assert.deepEqual(mismatches({ a: "^1.0.0-beta.2", b: "^2.4.0" }, wanted), []);
  assert.equal(mismatches({ a: "1.0.0-beta.3", b: "3.0.0" }, wanted).length, 2);
});

test("the named package manager wins over a lockfile", () => {
  const dir = temp();
  writeFileSync(join(dir, "package-lock.json"), "{}");
  assert.equal(packageManager(dir), "npm");
  writeFileSync(
    join(dir, "package.json"),
    '{ "packageManager": "pnpm@10.0.0" }',
  );
  assert.equal(packageManager(dir), "pnpm");
});

test("errors name what is wrong", async () => {
  assert.throws(() => assertInstalled(temp()), /not installed/);
  await assert.rejects(collect(temp(), ["button"]), /index\.json/);
  await assert.rejects(collect(registry, ["Button"]), /Did you mean button/);
});
