// Авторы, маршруты, техники, блок «Кто что сделал», навигация пяти миров. Usage: node tests/browser/qa_museum.js http://127.0.0.1:8765/book/ [shots-dir]
const { chromium } = require("playwright");
const fs = require("fs");
const [, , base, shots] = process.argv;
if (!base) throw Error("Usage: qa_museum.js <url of book/> [dir]");
if (shots) fs.mkdirSync(shots, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${detail}`); };
(async () => {
  const browser = await chromium.launch();
  for (const v of [{ name: "iphone-390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { name: "ipad-820", viewport: { width: 820, height: 1180 }, hasTouch: true }, { name: "desktop-1280", viewport: { width: 1280, height: 900 } }]) {
    const ctx = await browser.newContext(v), page = await ctx.newPage(), errs = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${v.name}-${n}.png` }); };
    const loaded = (sel) => page.waitForFunction((s) => { const a = [...document.querySelectorAll(s)]; return a.length > 0 && a.every((i) => i.complete && i.naturalWidth > 0); }, sel, { timeout: 20000 }).then(() => true, () => false);
    const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    await page.goto(base + "#/authors", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".exhall");
    const cards = await page.locator(".exhall").evaluateAll((a) => a.map((x) => x.querySelector("b").textContent));
    check(`${v.name}: authors are people, Philippe and Félix Benoist separate`, cards.includes("Филипп Бенуа") && cards.includes("Феликс Бенуа") && !cards.some((c) => /Гийом|Guillaume/.test(c)) && cards.length >= 10, cards.length + "");
    await shot("40-authors");
    await page.goto(base + "#/author/felix-benoist", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".gmasonry .gt");
    check(`${v.name}: Félix page lists his works and names the other Benoist separately`, (await page.locator(".gmasonry .gt").count()) >= 40 && /Гийом-Филипп Бенуа, учитывается отдельно/.test(await page.locator(".page-enter").innerText()));
    await page.goto(base + "#/author/ukhtomsky", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Ухтомск/.test(document.querySelector(".chead h1")?.textContent || ""));
    check(`${v.name}: Ukhtomsky page carries Wikidata dates with a source link`, (await page.locator('a[href*="wikidata.org"]').count()) === 1 && /1818/.test(await page.locator(".chead").innerText()));
    check(`${v.name}: author pictures open`, await loaded(".gmasonry .gt img")); check(`${v.name}: no horizontal scroll (author)`, await noScroll()); await shot("41-author");
    await page.goto(base + "#/journeys", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".exhall");
    check(`${v.name}: five journeys`, (await page.locator(".exhall").count()) === 5);
    for (const id of ["ischeznuvshiy-parizh", "imperiya-dvortsy", "italiya-xix", "london-architektura", "puteshestviya-na-vostok"]) {
      await page.goto(base + "#/journey/" + id, { waitUntil: "domcontentloaded" }); await page.waitForSelector(".jstop");
      const n = await page.locator(".jstop").count(); const cap = await page.locator(".jstop figcaption").first().innerText();
      check(`${v.name}: journey ${id} has stops, each captioned with holder and rights`, n >= 8 && /·/.test(cap) && (await page.locator(".jstop figcaption .small").count()) >= n);
    }
    check(`${v.name}: first stops open`, await loaded(".jstop img[loading=eager]")); check(`${v.name}: no horizontal scroll (journey)`, await noScroll()); await shot("42-journey");
    await page.goto(base + "#/techniques", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".tech");
    check(`${v.name}: seven techniques each with a source link and an example from the fund`, (await page.locator(".tech").count()) === 7 && (await page.locator(".tech a[href^=https]").count()) >= 7 && (await page.locator(".techex").count()) >= 6);
    await shot("43-techniques");
    await page.goto(base + "#/art/gm-gc-benoist-81477925", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".attrib");
    const att = await page.locator(".attrib").innerText();
    check(`${v.name}: «Кто что сделал» states status, role, digital copy and author link`, /Указано в подписи файла/.test(att) && /Цифровая копия/.test(att) && (await page.locator('.attrib a[href^="#/author/"]').count()) === 1); await shot("44-attrib");
    await page.goto(base + "#/art/bs-os-labw-freiburg-2", { waitUntil: "domcontentloaded" }).catch(() => {});
    await page.goto(base + "#/story/madeleine", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".story, .chead");
    check(`${v.name}: story alias opens, not a dead end`, !(await page.locator("body").innerText()).includes("Такой страницы нет"));
    await page.goto(base + "#/story/nonexistent", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".wlist");
    check(`${v.name}: unknown story offers real ones`, (await page.locator(".wlist a").count()) >= 3);
    await page.goto(base + "#/cabinet", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#famBox .famq");
    check(`${v.name}: family excursion gives three questions and a picture`, (await page.locator(".famq li").count()) === 3 && await loaded(".famimg"));
    await page.goto(base, { waitUntil: "domcontentloaded" }); await page.waitForSelector(".hdoor");
    check(`${v.name}: home has five world doors and the second-level links`, (await page.locator(".hdoor").count()) === 5 && (await page.locator(".hmore a").count()) >= 5);
    await page.goto(base + "#/cabinet", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".bk-worlds a");
    check(`${v.name}: world strip is visible and every item is a 44px target`, await page.locator(".bk-worlds").evaluate((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && [...e.querySelectorAll("a")].every((a) => a.getBoundingClientRect().height >= 43); }));
    check(`${v.name}: no page errors`, errs.length === 0, errs.join(" | "));
    await ctx.close();
  }
  await browser.close();
  const bad = results.filter((r) => !r).length;
  console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})();
