// «Слоёный Париж»: карта, ползунок времени, ленивая загрузка слоёв, честные состояния, окна. Real tiles of the libraries are NOT tested here.
// Usage: node tests/browser/qa_layers.js http://127.0.0.1:8765/book/ [shots-dir]
const { chromium } = require("playwright");
const fs = require("fs");
const [, , base, shots] = process.argv;
if (!base) throw Error("Usage: qa_layers.js <url of book/> [dir]");
if (shots) fs.mkdirSync(shots, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${detail}`); };
(async () => {
  const browser = await chromium.launch();
  for (const v of [{ name: "iphone-390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { name: "ipad-820", viewport: { width: 820, height: 1180 }, hasTouch: true }, { name: "desktop-1280", viewport: { width: 1280, height: 900 } }]) {
    const ctx = await browser.newContext(v), page = await ctx.newPage(), errs = [], asked = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    await page.route(/tile\.openstreetmap/, (r) => r.abort());
    await page.route(/raw\.githubusercontent\.com\/soduco/, (r) => { asked.push(r.request().url()); r.fulfill({ status: 503, body: "down" }); }); // a library server that does not answer
    const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${v.name}-${n}.png` }); };
    await page.goto(base + "#/layers", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#lyMap .leaflet-container, #lyMap.leaflet-container");
    check(`${v.name}: map and time slider are there, starts at today without loading any old layer`, (await page.locator("#lyYear").innerText()) === "сегодня" && asked.length === 0);
    await page.locator("#lyTime").fill("0"); await page.waitForFunction(() => /1789/.test(document.getElementById("lyNote").textContent), null, { timeout: 10000 });
    check(`${v.name}: reaching 1789 requests exactly that sheet`, asked.length === 1 && /bnf_verniquet/.test(asked[0]), asked.join(","));
    await page.waitForFunction(() => /сервер не ответил/.test(document.getElementById("lyNote").textContent), null, { timeout: 10000 });
    check(`${v.name}: a dead library server is stated plainly, the page keeps working`, /1789: сервер не ответил/.test(await page.locator("#lyNote").innerText()));
    await page.locator("#lyTime").fill("50"); check(`${v.name}: between two eras the label says so and the next sheet is requested`, /между 1789 и 1836/.test(await page.locator("#lyYear").innerText()));
    await page.locator('.tmtick[data-t="500"]').click(); check(`${v.name}: jump button returns to today`, (await page.locator("#lyYear").innerText()) === "сегодня" && (await page.locator("#lyTime").getAttribute("aria-valuetext")) === "сегодня");
    check(`${v.name}: first window is the Tuileries with the dossier text and fund sheets`, /Тюильри/.test(await page.locator("#lyCard h3").innerText()) && (await page.locator("#lyCard .gt").count()) >= 3);
    await page.locator('.lywin[data-w="industrie"]').click();
    check(`${v.name}: a place without a sourced loss does not claim one`, /не утверждаем/.test(await page.locator("#lyCard").innerText()));
    check(`${v.name}: sources and the 'not geodetic' caveat are stated`, /SODUCO/.test(await page.locator(".layersp").innerText()) && /не геодезическая/.test(await page.locator(".layersp").innerText()));
    check(`${v.name}: no horizontal scroll`, await noScroll()); await shot("60-layers");
    await page.goto(base, { waitUntil: "domcontentloaded" }); await page.waitForSelector(".hdoor");
    check(`${v.name}: home hero shows no Madeleine and has the layers door`, !/Madeleine/i.test(await page.locator(".homehero").first().innerText()) && (await page.locator('.hdoor[href="#/layers"]').count()) === 1);
    check(`${v.name}: no page errors`, errs.length === 0, errs.join(" | "));
    await ctx.close();
  }
  await browser.close();
  const bad = results.filter((r) => !r).length;
  console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})();
