/**
 * Behaviour and WAI-ARIA pattern tests of the kit's own interactive components, in a real
 * browser against the built playground. Run by `pnpm test:browser`, which builds first.
 * Once per machine: `pnpm exec playwright install chromium`.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SITE = join(ROOT, "apps/www/dist");
const SDK = dirname(
  createRequire(join(ROOT, "packages/components/package.json")).resolve(
    "@ui-sdk/core",
  ),
);
const ORIGIN = "http://raybel.test";
const TYPES = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

/** The built site, and under /__sdk/ the SDK's own modules, with no server to start. */
function serve(route) {
  const { pathname } = new URL(route.request().url());
  let file = pathname.startsWith("/__sdk/")
    ? join(SDK, pathname.slice("/__sdk/".length))
    : join(SITE, pathname);
  if (existsSync(file) && statSync(file).isDirectory())
    file = join(file, "index.html");
  if (!existsSync(file)) return route.fulfill({ status: 404, body: "" });
  let body = readFileSync(file);
  // The package's one internal alias, which a browser cannot resolve.
  if (pathname.startsWith("/__sdk/"))
    body = body
      .toString()
      .replaceAll(/(["'])#dev\1/g, '"/__sdk/foundation/kernel/dev.js"');
  return route.fulfill({ body, contentType: TYPES[extname(file)] });
}

let browser;
before(async () => {
  browser = await chromium.launch();
});
after(() => browser?.close());

/** A fresh playground. Any error on it fails the test that asked for it. */
async function playground() {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(`${ORIGIN}/**`, serve);
  await page.goto(`${ORIGIN}/playground`, { waitUntil: "networkidle" });
  return {
    page,
    async done() {
      assert.deepEqual(errors, []);
      await page.close();
    },
  };
}

/** Fails with the list of problems when `element` breaks the WAI-ARIA pattern. */
const checkPattern = (element, pattern) =>
  element.evaluate(async (el, name) => {
    const testing = await import("/__sdk/testing.js");
    await testing.checkPattern(el, name);
  }, pattern);

test("image: fades in once loaded", async () => {
  const { page, done } = await playground();
  const image = page.locator('img[data-slot="image"]').first();
  await image.scrollIntoViewIfNeeded();
  await page.locator('img[data-slot="image"][data-loaded]').first().waitFor();
  await done();
});

test("theme toggle: a menu that applies and remembers the choice", async () => {
  const { page, done } = await playground();
  const toggle = page.locator("rb-theme-toggle").first();
  await toggle.locator("button").first().click();
  await checkPattern(toggle, "menu");
  await page.keyboard.press("Escape");
  await toggle.locator("button").first().click();
  await toggle.getByRole("menuitemradio", { name: "Dark" }).click();
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("dark"),
  );
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(
    await page.evaluate(() => localStorage.getItem("theme")),
    "dark",
  );
  await page
    .locator('ui-menu-radio-group[value="dark"]')
    .first()
    .waitFor({ state: "attached" });
  await done();
});

test("code block: Show more is a disclosure", async () => {
  const { page, done } = await playground();
  const block = page
    .locator("rb-code-block")
    .filter({ has: page.locator("rb-code-block-expand") })
    .first();
  await block.scrollIntoViewIfNeeded();
  await checkPattern(block.locator("rb-code-block-expand"), "disclosure");
  await done();
});

test("heatmap: keys read cells, the legend pins a level", async () => {
  const { page, done } = await playground();
  const heatmap = page.locator("rb-heatmap[interactive]").first();
  const grid = heatmap.locator("rb-heatmap-grid");
  const readout = heatmap.locator("rb-heatmap-readout");
  await grid.focus();
  await page.keyboard.press("Home");
  await assert.doesNotReject(
    heatmap.locator("rb-heatmap-readout[data-state=open]").waitFor(),
  );
  const first = await readout.textContent();
  await page.keyboard.press("ArrowDown");
  assert.notEqual(await readout.textContent(), first);
  assert.equal(
    await heatmap.locator("rb-heatmap-cell[data-active]").count(),
    1,
  );
  await page.keyboard.press("Escape");
  assert.equal(await readout.getAttribute("data-state"), "closed");

  const step = page
    .locator('rb-heatmap-step button[aria-pressed="false"]')
    .nth(2);
  const chart = page.locator("rb-heatmap").filter({ has: step }).first();
  await step.click();
  assert.ok((await chart.locator("rb-heatmap-cell[data-dim]").count()) > 0);
  await done();
});

test("lightbox: a dialog that moves through its items", async () => {
  const { page, done } = await playground();
  const group = page
    .locator("rb-lightbox")
    .filter({ has: page.locator("rb-lightbox-sidebar") })
    .filter({ has: page.locator("rb-lightbox-trigger").nth(2) })
    .first();
  const trigger = group.locator("rb-lightbox-trigger button").first();
  const content = group.locator('[data-part="content"]');
  await trigger.click();
  await checkPattern(group.locator('[data-part="dialog"]'), "dialog");

  await trigger.click();
  await content.and(page.locator("[data-open]")).waitFor();
  await group.locator('[data-part="sidebar-trigger"]').click();
  const thumbs = group.locator('[data-part="item-trigger"]:not(template *)');
  await thumbs.nth(2).click();
  assert.equal(await thumbs.nth(2).getAttribute("aria-current"), "true");
  await page.keyboard.press("ArrowRight");
  assert.equal(await thumbs.nth(2).getAttribute("aria-current"), null);
  await page.keyboard.press("Escape");
  await content.and(page.locator("[data-open]")).waitFor({ state: "detached" });
  assert.equal(
    await trigger.evaluate((el) => el === document.activeElement),
    true,
  );
  await done();
});
