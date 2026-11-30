const assert = require("node:assert/strict");
const { chromium, devices } = require("playwright");
const base = new URL(process.argv[2]);

(async () => {
  const browser = await chromium.launch();
  try {
    for (const device of [devices["iPhone 13"], { viewport: { width: 1280, height: 900 } }]) {
      const context = await browser.newContext(device);
      const page = await context.newPage();
      const errors = [], requested = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("request", request => requested.push(new URL(request.url()).pathname));
      await page.route("**/*", route => new URL(route.request().url()).origin === base.origin
        ? route.continue() : route.abort());
      const open = hash => page.goto(new URL(hash, base).href);
      await open("#/raisonne");
      await page.locator("#rcResults li").first().waitFor();
      assert.match(await page.locator("#rcCount").innerText(), /1–36 из 397/);
      assert(!requested.some(path => /\/(gallery|atlas)\.json$/.test(path)));
      await page.locator("#rcNext").click();
      assert.match(await page.locator("#rcCount").innerText(), /37–72 из 397/);
      await page.locator("#rcAccess").selectOption("catalogue");
      assert.match(await page.locator("#rcCount").innerText(), /1–36 из 43/);
      await page.locator("#rcAccess").selectOption("");
      await page.locator("#rcEdition").selectOption("album-paris-dans-sa-splendeur-1861");
      await page.locator("#rcQuery").fill("BEN-PDS-PL-065");
      await page.locator("#rcResults a").first().click();
      await page.locator(".rc-panel").first().waitFor();
      assert.equal(await page.locator(".rc-panel summary").count(), 5);
      assert.match(await page.locator(".rc-panel").nth(2).innerText(), /Mathieu[\s\S]+Bachelier/);
      assert(await page.getByRole("link", { name: /три состояния/ }).isVisible());
      assert(await page.locator(".rc-panel").last().locator("a").count() > 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));

      await open("#/raisonne/BEN-NS-PL-001");
      await page.getByText("Место в издании установлено. Просмотр этой планши пока недоступен.").waitFor();
      assert.equal(await page.getByRole("link", { name: "Планша в библиотеке" }).count(), 0);

      await open("#/raisonne-ref/gm-gc-benoist-27559230");
      await page.getByText("У этой записи несколько соответствий. Откройте нужную карточку.").waitFor();
      assert.equal(await page.locator(".rc-list a").count(), 2);
      await open("#/raisonne-ref/unknown-record");
      await page.getByText("Для этой записи пока нет соответствия.").waitFor();

      const snapshot = { v: 1, items: [{ id: "test", fund: "lib:paris-dans-sa-splendeur:65", title: "Моя планша", status: "have", state: "с подписью", h: 245, w: 320 }] };
      await page.evaluate(value => localStorage.setItem("cop:mine:v1", JSON.stringify(value)), snapshot);
      await open("#/mine");
      await page.getByRole("link", { name: "Сверить с научным каталогом" }).click();
      await page.locator("#rcPersonal").waitFor();
      assert.equal(new URL(page.url()).hash, "#/raisonne/BEN-PDS-PL-065");
      assert.match(await page.locator("#rcPersonal").innerText(), /Моя планша[\s\S]+245 × 320 мм/);
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("cop:mine:v1"))), snapshot);
      assert.deepEqual(errors, []);
      console.log(`PASS ${device.viewport.width}px catalogue facets, plate 65, ambiguous and missing links, local collection`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
