const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright");

(async () => {
  const base = new URL(process.argv[2]);
  const browser = await (process.argv[3] === "webkit" ? webkit : chromium).launch();
  try {
    for (const name of ["iPhone 13", "iPad Mini"]) {
      const page = await browser.newPage(devices[name]);
      await page.route("**/*", route => new URL(route.request().url()).origin === base.origin
        ? route.continue() : route.abort());
      const catalogue = [];
      const assets = [];
      page.on("request", req => {
        const path = new URL(req.url()).pathname;
        assets.push(path);
        if (/\/gallery-data\/|\/gallery\.json$|\/eras\/data\/atlas\.json$/.test(path)) catalogue.push(path);
      });
      const response = page.waitForResponse(res => res.url().endsWith("/gallery-data/index.json"));
      await page.goto(base + "#/gallery");
      await page.waitForSelector(".gmasonry .gt");
      const bytes = (await (await response).body()).length;
      assert(bytes < 85_000);
      assert.equal(catalogue.length, 1);
      assert(catalogue[0].endsWith("/gallery-data/index.json"));
      assert.equal(await page.locator(".gmasonry .gt").count(), 72);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
      const first = await page.locator(".gmasonry .gt").first().getAttribute("href");
      await page.locator("#gmore").click();
      await page.waitForFunction(href => document.querySelector(".gmasonry .gt")?.getAttribute("href") !== href, first);
      assert(catalogue.some(path => path.endsWith("/gallery-data/1.json")));
      assert.equal(await page.locator(".gmasonry .gt").count(), 72);
      await page.locator(".gmasonry .gt").first().click();
      const similar = page.getByRole("button", {name: "Похожие изображения"});
      await similar.waitFor();
      assert(!assets.some(path => path.endsWith("/visual.js")));
      await similar.click();
      await page.getByRole("heading", {name: "Похожие изображения", exact: true}).waitFor();
      assert.equal(assets.filter(path => path.includes("/visual-data/")).length, 1);
      const id = "parismusees-320291945";
      await page.goto(base + "#/art/" + id);
      const alias = page.locator(`.artpage[data-art="bs-${id}"]`);
      await alias.waitFor();
      assert.equal(new URL(page.url()).hash, "#/art/bs-" + id);
      assert.equal(await alias.locator(".attrib a").getAttribute("href"), "#/author/philippe-benoist");
      await alias.locator(`a[href="#/sheet/${id}"]`).first().click();
      await page.locator(".plate:not(.artpage) #lsvStage").waitFor();
      assert.equal(new URL(page.url()).hash, "#/sheet/" + id);
      console.log(`${name}: ${bytes} catalogue bytes, one request, pagination, lazy similar results and Benoist links passed`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
