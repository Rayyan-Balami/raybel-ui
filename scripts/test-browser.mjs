/**
 * Behaviour and WAI-ARIA pattern tests of the kit's own interactive components, in a real
 * browser against the built component pages. Run by `pnpm test:browser`, which builds first.
 * Once per machine: `pnpm exec playwright install chromium`.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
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

/**
 * A fresh docs page of one component. `demos` is its live examples, so a test never matches the
 * site's own chrome or the code tabs. Any error on the page fails the test that asked for it.
 */
async function open(name, options = {}) {
  const page = await browser.newPage({ reducedMotion: "reduce", ...options });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(`${ORIGIN}/**`, serve);
  await page.goto(`${ORIGIN}/docs/components/${name}`, {
    waitUntil: "networkidle",
  });
  return {
    page,
    errors,
    demos: page.locator("article [data-pagefind-ignore]"),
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
  const { demos, done } = await open("image");
  const image = demos.locator('img[data-slot="image"]').first();
  await image.scrollIntoViewIfNeeded();
  await demos.locator('img[data-slot="image"][data-loaded]').first().waitFor();
  await done();
});

test("theme toggle: a menu that applies and remembers the choice", async () => {
  const { page, demos, done } = await open("theme-toggle");
  const toggle = demos.locator("rb-theme-toggle").first();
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
  await demos
    .locator('ui-menu-radio-group[value="dark"]')
    .first()
    .waitFor({ state: "attached" });
  await done();
});

test("code block: Show more is a disclosure", async () => {
  const { page, demos, done } = await open("code-block");
  const block = demos
    .locator("rb-code-block")
    .filter({ has: page.locator("rb-code-block-expand") })
    .first();
  await block.scrollIntoViewIfNeeded();
  await checkPattern(block.locator("rb-code-block-expand"), "disclosure");
  await done();
});

test("code block: only an overflowing one takes focus", async () => {
  const { demos, done } = await open("code-block");
  const content = demos.locator("rb-code-block-content").first();
  assert.equal(await demos.locator("pre[tabindex]").count(), 0);
  await content.evaluate((el) => {
    el.style.width = "80px";
  });
  await demos
    .locator("rb-code-block-content[tabindex='0']")
    .first()
    .waitFor({ state: "attached" });
  await content.evaluate((el) => {
    el.style.width = "4000px";
  });
  await content.and(demos.locator(":not([tabindex])")).waitFor();
  await done();
});

test("heatmap: keys read cells, the legend pins a level", async () => {
  const { page, demos, done } = await open("heatmap");
  const heatmap = demos.locator("rb-heatmap[interactive]").first();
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

  const step = heatmap.locator("rb-heatmap-step button").nth(2);
  await step.click();
  assert.equal(await step.getAttribute("aria-pressed"), "true");
  await heatmap.locator("rb-heatmap-cell[data-dim]").first().waitFor();
  await done();
});

test("lightbox: a cropped picture is enlarged as it looks", async () => {
  const { page, demos, done } = await open("lightbox");
  const picture = demos.locator("img.rounded-md").first();
  await picture.scrollIntoViewIfNeeded();
  await demos.locator("img.rounded-md[data-loaded]").first().waitFor();
  await picture.evaluate((el) => {
    el.style.width = "400px";
    el.style.objectFit = "cover";
  });
  const box = await picture.boundingBox();
  await picture.click();
  await page.waitForFunction((own) => {
    const frame = [...document.querySelectorAll("rb-lightbox-frame")].find(
      (el) => el.firstElementChild,
    );
    if (!frame) return false;
    const { width, height } = frame.getBoundingClientRect();
    const fit = getComputedStyle(frame.firstElementChild).objectFit;
    return (
      fit === "cover" &&
      width > 500 &&
      Math.abs(width / height / own - 1) < 0.02
    );
  }, box.width / box.height);
  await done();
});

test("lightbox: a new item replaces the old at once, moving in from that side", async () => {
  const { page, demos, done } = await open("lightbox", {
    reducedMotion: "no-preference",
  });
  await demos.locator("rb-lightbox-trigger button").first().click();
  const content = page.locator("[data-part=content][data-shown]");
  await content.waitFor();
  await page.waitForTimeout(600);
  const frames = () =>
    content.evaluate((el) =>
      [...el.querySelectorAll("rb-lightbox-frame")].map((frame) => {
        const box = frame.getBoundingClientRect();
        return {
          x: box.left + box.width / 2 - innerWidth / 2,
          opacity: +getComputedStyle(frame).opacity,
        };
      }),
    );
  await page.keyboard.press("ArrowRight");
  const early = await frames();
  assert.equal(early.length, 1, "an old item is left behind");
  assert.ok(early[0].opacity >= 0.5, `it faded to ${early[0].opacity}`);
  assert.ok(early[0].x >= 0 && early[0].x <= 30, `it was ${early[0].x}px away`);
  await page.waitForTimeout(600);
  const [settled] = await frames();
  assert.equal(settled.opacity, 1);
  assert.ok(Math.abs(settled.x) < 1, `it stopped ${settled.x}px off`);
  await done();
});

test("lightbox: a dialog that moves through its items", async () => {
  const { page, demos, done } = await open("lightbox");
  const group = demos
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
  const { page, demos, done } = await open("lightbox");
  const group = demos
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
  const { page, demos, done } = await open("combobox");
  const box = demos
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

test("switch: focus shows", async () => {
  const { page, demos, done } = await open("switch");
  const toggle = demos
    .locator("ui-switch[data-checked]:not([data-disabled])")
    .first();
  await toggle.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  assert.equal(
    await toggle.evaluate((el) => getComputedStyle(el).outlineStyle),
    "solid",
  );
  await done();
});

test("switch: a click leaves no focus border", async () => {
  const { page, demos, done } = await open("switch");
  // Held as an element: the selector would move on once the click checks it.
  const toggle = await demos
    .locator("ui-switch:not([data-checked]):not([data-disabled])")
    .first()
    .elementHandle();
  const border = () =>
    toggle.evaluate((el) => getComputedStyle(el).borderTopColor);
  await toggle.scrollIntoViewIfNeeded();
  const rest = await border();
  // On, then off again.
  await toggle.click();
  await toggle.click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(500);
  assert.equal(await border(), rest);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(500);
  assert.notEqual(await border(), rest);
  await done();
});

test("label: a click focuses its control without a ring", async () => {
  for (const [name, tag] of [
    ["checkbox", "ui-checkbox"],
    ["switch", "ui-switch"],
    ["radio-group", "ui-radio"],
  ]) {
    const { page, demos, done } = await open(name);
    const control = demos
      .locator(`ui-label ${tag}:not([data-disabled])`)
      .first();
    await control.scrollIntoViewIfNeeded();
    const box = await control.boundingBox();
    await page.mouse.click(box.x + box.width + 30, box.y + box.height / 2);
    assert.deepEqual(
      await control.evaluate((el) => [
        el.matches(":focus"),
        el.matches(":focus-visible"),
      ]),
      [true, false],
      name,
    );
    await done();
  }
});

test("docs: the sidebar stays where it was across pages", async () => {
  const { page, done } = await open("switch");
  await page.setViewportSize({ width: 1280, height: 500 });
  const list = page.locator("aside[aria-label=Sidebar]");
  await list.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const before = await list.evaluate((el) => el.scrollTop);
  assert.ok(before > 0);
  await list.getByRole("link", { name: "Toast" }).click();
  await page.waitForURL(/\/toast$/);
  assert.equal(await list.evaluate((el) => el.scrollTop), before);
  await done();
});

test("table: only an overflowing one takes focus", async () => {
  const { demos, done } = await open("table");
  const scroller = demos.locator("rb-table-scroller").first();
  assert.equal(await scroller.getAttribute("tabindex"), null);
  await scroller.evaluate((el) => {
    el.style.width = "80px";
  });
  await demos.locator("rb-table-scroller[tabindex='0']").first().waitFor();
  await done();
});

/** Demos that show what happens when a file is not there. */
const MISSING = /missing-(avatar|image)/;

test("every component page: no errors, no sideways scroll on a phone", async () => {
  const names = readdirSync(join(ROOT, "apps/www/src/content/docs/components"))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.replace(".mdx", ""));
  const problems = [];
  for (const name of names) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    page.on("pageerror", (error) => problems.push(`${name}: ${error.message}`));
    page.on("response", (response) => {
      if (response.status() >= 400 && !MISSING.test(response.url()))
        problems.push(`${name}: ${response.status()} ${response.url()}`);
    });
    await page.route(`${ORIGIN}/**`, serve);
    await page.goto(`${ORIGIN}/docs/components/${name}`, {
      waitUntil: "load",
    });
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    if (over > 0) problems.push(`${name}: scrolls sideways by ${over}px`);
    await page.close();
  }
  assert.deepEqual(problems, []);
});
