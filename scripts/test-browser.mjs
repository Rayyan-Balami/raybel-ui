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

test("lightbox: the api waits for it to open, and a cancelled move stays put", async () => {
  const { page, done } = await playground();
  const group = page
    .locator("rb-lightbox")
    .filter({ has: page.locator("rb-lightbox-trigger").nth(2) })
    .first();
  const result = await group.evaluate(async (el) => {
    const wait = () => new Promise((resolve) => setTimeout(resolve, 600));
    const open = () => el.querySelector('[data-part="content"][data-open]');
    const current = () =>
      el.querySelectorAll("rb-lightbox-trigger > [data-active]").length;
    const trigger = el.querySelector("rb-lightbox-trigger button");
    trigger.click();
    await wait();
    el.api.close();
    await wait();
    el.api.next();
    const whileClosed = current();

    const events = [];
    for (const type of ["openchange", "indexchange"])
      el.addEventListener(type, (event) => {
        if (event.target !== el) return;
        events.push(`${type} ${event.detail.value}`);
        if (type === "indexchange") event.preventDefault();
      });
    trigger.click();
    await wait();
    el.api.next();
    await wait();
    const stayed = el.querySelector("rb-lightbox-count")?.textContent;
    el.api.close();
    await wait();
    // Opening another item is refused before anything says the lightbox opened.
    el.querySelectorAll("rb-lightbox-trigger button")[1].click();
    await wait();
    return { whileClosed, stayed, events, open: !!open() };
  });
  assert.equal(result.whileClosed, 0);
  if (result.stayed) assert.match(result.stayed, /^1 \//);
  assert.deepEqual(result.events, [
    "openchange true",
    "indexchange 1",
    "openchange false",
    "indexchange 1",
  ]);
  assert.equal(result.open, false);
  await done();
});

test("combobox: the trigger follows the value, also after a move", async () => {
  const { page, done } = await playground();
  const box = page
    .locator("ui-combobox")
    .filter({ has: page.locator("[data-combobox-label]") })
    .first();
  const label = box.locator("[data-combobox-label]").first();
  const placeholder = await label.textContent();
  const value = await box
    .locator("ui-combobox-item")
    .first()
    .getAttribute("value");
  await box.evaluate((el, next) => el.setAttribute("value", next), value);
  await page.waitForFunction(
    ([node, empty]) => node.textContent !== empty,
    [await label.elementHandle(), placeholder],
  );
  // Out of the page and back, then cleared: the first placeholder returns.
  await box.evaluate((el) => {
    const parent = el.parentElement;
    el.remove();
    return new Promise((resolve) =>
      setTimeout(() => resolve(parent.append(el)), 100),
    );
  });
  await page.waitForTimeout(200);
  await box.evaluate((el) => {
    el.value = null;
  });
  await page.waitForTimeout(100);
  assert.equal((await label.textContent()).trim(), placeholder.trim());
  await done();
});

test("switch and table: focus shows, and only an overflowing table takes it", async () => {
  const { page, done } = await playground();
  const toggle = page.locator("ui-switch[data-checked]:not([data-disabled])");
  await toggle.first().focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  assert.equal(
    await toggle.first().evaluate((el) => getComputedStyle(el).outlineStyle),
    "solid",
  );
  const scroller = page.locator("rb-table-scroller").first();
  assert.equal(await scroller.getAttribute("tabindex"), null);
  await scroller.evaluate((el) => {
    el.style.width = "80px";
  });
  await page.locator("rb-table-scroller[tabindex='0']").first().waitFor();
  await done();
});
