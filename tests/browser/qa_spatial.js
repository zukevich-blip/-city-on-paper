"use strict";
const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright");

const base = new URL(process.argv[2] || "http://127.0.0.1:8765/book/");
const engine = process.argv[3] || "chromium";

async function run() {
  const browser = engine === "webkit"
    ? await webkit.launch()
    : await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    for (const [profile, device] of [
      ["phone", devices["iPhone 13"]],
      ["tablet", devices["iPad Mini"]],
    ]) {
      const page = await browser.newPage(device);
      const requests = [];
      page.on("request", request => requests.push(new URL(request.url()).pathname));
      await page.goto(new URL("spatial/", base).href);
      assert.equal(await page.locator(".works a").count(), 3);
      assert.equal(await page.locator(".works img[loading=lazy]").count(), 3);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      assert(!requests.some(url => url.endsWith("/webgl.mjs")));
      await page.locator("#angle").fill("12");
      assert.equal(await page.locator("#scene").evaluate(node => node.style.getPropertyValue("--angle")), "12deg");
      await page.locator("#reset").click();
      assert.equal(await page.locator("#angle").inputValue(), "0");

      await page.locator("#enable").click();
      await page.waitForFunction(() => !document.getElementById("enable").disabled);
      assert(requests.some(url => url.endsWith("/webgl.mjs")));
      const active = await page.locator("#enable").getAttribute("aria-pressed") === "true";
      if (engine === "chromium") assert(active, "Chromium software WebGL must render");
      if (active) {
        await page.locator("#renderer canvas").waitFor();
        const before = await page.locator("#renderer canvas").screenshot();
        await page.locator("#angle").fill("-10");
        const after = await page.locator("#renderer canvas").screenshot();
        assert(!before.equals(after), "Changing angle changes rendered pixels");
        assert(await page.evaluate(() => {
          const canvas = document.querySelector("#renderer canvas");
          return canvas.width > 0 && canvas.height > 0 && canvas.width <= 1536 && canvas.height <= 1024;
        }));
        await page.locator("#enable").click();
        await page.locator("#enable").click();
        await page.locator("#renderer canvas").waitFor();
        const canLose = await page.locator("#renderer canvas").evaluate(canvas => {
          const extension = canvas.getContext("webgl").getExtension("WEBGL_lose_context");
          extension?.loseContext();
          return Boolean(extension);
        });
        if (canLose) {
          await page.waitForFunction(() => document.getElementById("status").textContent.includes("потерян"));
        } else {
          await page.locator("#enable").click();
        }
      } else {
        assert.match(await page.locator("#status").innerText(), /WebGL недоступен/);
      }
      assert.equal(await page.locator("#renderer canvas").count(), 0);
      assert.match(await page.locator("#status").innerText(), /2\.5D/);
      console.log(`${engine} ${profile}: lazy renderer, ${active ? "WebGL and switch-off" : "native fallback"}, 2.5D controls passed`);
      await page.close();
    }

    const page = await browser.newPage({ viewport: { width: 320, height: 700 } });
    await page.route("**/webgl.mjs", route => route.abort());
    await page.goto(new URL("spatial/", base).href);
    await page.locator("#enable").click();
    await page.waitForFunction(() => document.getElementById("status").textContent.includes("недоступен"));
    assert.equal(await page.locator("#renderer canvas").count(), 0);
    assert.equal(await page.locator(".works a").count(), 3);
    console.log(`${engine}: failed module request retains the exhibit and 2.5D`);
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
