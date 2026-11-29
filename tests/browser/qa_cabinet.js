// Кабинет редкостей, прогулка по Парижу, сквозная навигация «пять миров». Usage: node tests/browser/qa_cabinet.js http://127.0.0.1:8765/book/ [shots-dir]
const { chromium } = require("playwright");
const fs = require("fs");
const [, , base, shots] = process.argv;
if (!base) throw Error("Usage: qa_cabinet.js <url of book/> [dir]");
if (shots) fs.mkdirSync(shots, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${detail}`); };
(async () => {
  const browser = await chromium.launch();
  for (const v of [{ name: "iphone-390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { name: "ipad-820", viewport: { width: 820, height: 1180 }, hasTouch: true }, { name: "desktop-1280", viewport: { width: 1280, height: 900 } }]) {
    const ctx = await browser.newContext(v), page = await ctx.newPage(), errs = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    await page.route(/tile\.openstreetmap/, (r) => r.abort());
    const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${v.name}-${n}.png` }); };
    const loaded = (sel) => page.waitForFunction((s) => { const a = [...document.querySelectorAll(s)]; return a.length > 0 && a.every((i) => i.complete && i.naturalWidth > 0); }, sel, { timeout: 15000 }).then(() => true, () => false);
    await page.goto(base + "#/cabinet", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".riddle");
    check(`${v.name}: four riddles, answers hidden`, (await page.locator(".riddle").count()) === 4 && (await page.locator(".rans:visible").count()) === 0);
    await page.locator(".rshow").first().click();
    check(`${v.name}: answer opens with a link to the whole sheet`, (await page.locator(".rans:visible a").first().getAttribute("href")).startsWith("#/art/"));
    check(`${v.name}: chrono-palette is measured (>=3 eras with 6 swatches)`, (await page.locator(".pal").count()) >= 3 && (await page.locator(".pal").first().locator("i").count()) === 6);
    await page.locator(".gmasonry.rare img").first().scrollIntoViewIfNeeded();
    check(`${v.name}: cabinet pictures really open`, await loaded(".gmasonry.rare img:nth-of-type(1)"));
    check(`${v.name}: worlds navigation is present with five entries`, (await page.locator(".bk-worlds a").count()) === 5);
    check(`${v.name}: no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await shot("30-cabinet");
    await page.goto(base + "#/walk/1", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".wlist");
    check(`${v.name}: walk has five stops`, (await page.locator(".wpt").count()) === 5);
    let withSheets = 0;
    for (let i = 1; i <= 5; i++) { await page.goto(base + "#/walk/" + i, { waitUntil: "domcontentloaded" }); await page.waitForSelector(".wlist"); await page.waitForFunction((n) => document.querySelector(".wpt.on b").textContent === String(n), i); if (await page.locator(".gmasonry.rare .gt").count()) withSheets++; }
    check(`${v.name}: every stop shows Benoist sheets from the fund`, withSheets === 5, String(withSheets)); await shot("31-walk");
    check(`${v.name}: map text says the pin is the place, not the camera, and that this is not a reconstruction`, /не точка съёмки/.test(await page.locator(".page-enter .small").last().innerText()) && /не реконструкция/.test(await page.locator(".page-enter .small").last().innerText()));
    check(`${v.name}: no page errors`, errs.length === 0, errs.join(" | "));
    await ctx.close();
  }
  await browser.close();
  const bad = results.filter((r) => !r).length;
  console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})();
