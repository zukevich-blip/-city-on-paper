const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright");
const base = new URL(process.argv[2]);
const fs = require("node:fs");
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

async function accessibility(page) {
  await page.addScriptTag({ content: axe });
  const results = await page.evaluate(() => window.axe.run(".rc", {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
  }));
  assert.deepEqual(results.violations.map(v => [v.id, v.nodes.map(n => n.target)]), []);
}

(async () => {
  const engine = process.argv[3] === "webkit" ? webkit : chromium;
  const browser = await engine.launch();
  try {
    for (const device of engine === webkit ? [devices["iPhone 13"], devices["iPad (gen 7)"]] : [{ viewport: { width: 390, height: 844 } }, { viewport: { width: 1280, height: 900 } }]) {
      const context = await browser.newContext({ ...device, reducedMotion: "reduce" });
      const page = await context.newPage();
      const errors = [], requested = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("request", request => requested.push(new URL(request.url()).pathname));
      await page.route("**/*", route => new URL(route.request().url()).origin === base.origin
        ? route.continue() : route.abort());
      const open = hash => page.goto(new URL(hash, base).href);
      await open("#/raisonne");
      await page.locator("#rcResults li").first().waitFor();
      const total = await page.locator("#rcCount").innerText();
      assert.match(total, /1–36 из \d+/);
      for (const count of [6, 68, 19, 8]) assert(await page.locator(".rc-panel li").filter({ hasText: new RegExp(" · " + count + "$") }).count());
      await accessibility(page);
      assert(!requested.some(path => /\/(gallery|atlas)\.json$/.test(path)));
      await page.locator("#rcNext").click();
      assert.match(await page.locator("#rcCount").innerText(), /37–72 из \d+/);
      await page.locator("#rcAccess").selectOption("catalogue");
      assert.match(await page.locator("#rcCount").innerText(), /1–\d+ из \d+/);
      await page.locator("#rcAccess").selectOption("");
      await page.locator("#rcEdition").selectOption("album-paris-dans-sa-splendeur-1861");
      await page.locator("#rcQuery").fill("BEN-PDS-PL-065");
      await page.route("https://digi.ub.uni-heidelberg.de/**", route => route.fulfill({
        contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="18"/>',
      }));
      await page.locator("#rcView").selectOption("visual");
      await page.locator('#rcResults img[loading="lazy"]').waitFor();
      await page.locator("#rcView").selectOption("text");
      assert.equal(await page.locator("#rcResults img").count(), 0);
      await page.locator("#rcResults a").first().click();
      await page.getByText("Рисунок и авторство", { exact: true }).waitFor();
      assert.equal(await page.locator(".rc-panel summary").count(), 5);
      assert.match(await page.locator(".rc-panel").nth(2).innerText(), /Mathieu[\s\S]+Bachelier/);
      assert(await page.getByRole("link", { name: /три состояния/ }).isVisible());
      assert(await page.getByRole("link", { name: /Wikimedia Commons/ }).count() > 0);
      assert(await page.getByText("Подпись независимо сверена по цифровой копии оригинала.").isVisible());
      await accessibility(page);
      await open("#/raisonne/BEN-BC-CM-112309907");
      await page.getByRole("heading", { name: /dessin préparatoire/ }).waitFor();
      assert(await page.getByText("Редакционные решения").isVisible());
      await page.getByText("Редакционные решения").click();
      assert(await page.getByText(/показываем одну карточку рисунка/).isVisible());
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
      assert.match(decodeURIComponent(new URL(page.url()).hash), /^#\/raisonne\/cat:[a-f0-9]{16}$/);
      assert.match(await page.locator("#rcPersonal").innerText(), /Моя планша[\s\S]+245 × 320 мм/);
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("cop:mine:v1"))), snapshot);
      await page.getByLabel("Заметка к этой записи").fill("Следы раскраски");
      await page.getByRole("button", { name: "Сохранить заметку" }).click();
      const download = page.waitForEvent("download");
      await page.getByRole("button", { name: "Экспорт заметок" }).click();
      const exported = fs.readFileSync(await (await download).path());
      await page.evaluate(() => localStorage.removeItem("cop:catalogue-notes:v1"));
      await open("#/raisonne/BEN-PDS-PL-065");
      await page.getByLabel("Импорт заметок").setInputFiles({ name: "notes.json", mimeType: "application/json", buffer: exported });
      await page.getByText("Заметки добавлены.", { exact: false }).waitFor();
      assert.equal(await page.getByLabel("Заметка к этой записи").inputValue(), "Следы раскраски");

      const delayedPlate = page.waitForRequest("**/library/bretagne-contemporaine.json");
      await page.route("**/library/bretagne-contemporaine.json", async route => {
        await new Promise(resolve => setTimeout(resolve, 300));
        await route.continue();
      });
      await page.reload();
      await page.locator("#rcNotes").waitFor();
      await open("#/raisonne/BEN-BC-CM-112309907");
      await delayedPlate;
      const delayedResponse = page.waitForResponse("**/library/bretagne-contemporaine.json");
      await open("#/raisonne");
      await page.locator("#rcResults").waitFor();
      await delayedResponse;
      assert.equal(await page.locator(".rc h1").textContent(), "Научный каталог Бенуа");
      assert.deepEqual(errors, []);
      console.log(`PASS ${device.viewport.width}px catalogue facets, plate 65, ambiguous and missing links, local collection`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
