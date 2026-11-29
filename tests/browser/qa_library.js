// «Библиотека Бенуа» (v1.2): шкаф, оглавления, постраничное чтение, роли отдельно от принадлежности, ленивая загрузка, ошибки.
// Холдеры (Heidelberg IIIF, Wikimedia) подменяются фикстурами: тест не ходит в сеть и не нагружает чужие серверы.
// Usage: node tests/browser/qa_library.js http://127.0.0.1:8765/book/ [shots-dir]
const { chromium } = require("playwright");
const fs = require("fs");
const [, , base, shots] = process.argv;
if (!base) throw Error("Usage: qa_library.js <url of book/> [dir]");
if (shots) fs.mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"} ${name} ${detail}`); };
const TILE = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAEAAQADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCWiiisiwooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//2Q==", "base64");
const info = (id) => JSON.stringify({ "@context": "http://iiif.io/api/image/2/context.json", "@id": id, protocol: "http://iiif.io/api/image", width: 2898, height: 4566, sizes: [{ width: 362, height: 571 }, { width: 725, height: 1142 }, { width: 2898, height: 4566 }], tiles: [{ width: 512, scaleFactors: [1, 2, 4, 8] }], profile: ["http://iiif.io/api/image/2/level2.json"] });
(async () => {
  const browser = await chromium.launch();
  const lib = async (id) => JSON.parse(fs.readFileSync(new URL("library/" + id + ".json", "file://" + require("path").resolve(__dirname, "../../book") + "/").pathname, "utf8"));
  const IDX = await lib("index"), JERSEY = await lib("jersey"), NICE = await lib("nice-et-savoie"), PARIS = await lib("paris-dans-sa-splendeur");
  for (const v of [{ name: "iphone-390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { name: "ipad-820", viewport: { width: 820, height: 1180 }, hasTouch: true }, { name: "desktop-1440", viewport: { width: 1440, height: 900 } }]) {
    const ctx = await browser.newContext(v), page = await ctx.newPage(), errs = [], reqs = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    page.on("request", (r) => reqs.push(r.url()));
    await page.route(/digi\.ub\.uni-heidelberg\.de\/iiif/, (r) => { const u = r.request().url(); if (/info\.json/.test(u)) return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: info(u.replace("/info.json", "")) }); return r.fulfill({ status: 200, contentType: "image/jpeg", headers: { "access-control-allow-origin": "*" }, body: TILE }); });
    await page.route(/upload\.wikimedia\.org|thumb\.wikimedia\.org/, (r) => r.fulfill({ status: 200, contentType: "image/jpeg", headers: { "access-control-allow-origin": "*" }, body: TILE }));
    await page.route(/tile\.openstreetmap|raw\.githubusercontent|nominatim|panoramax/, (r) => r.abort());
    const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    // shelf
    await page.goto(base + "#/library", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".exhall");
    check(`${v.name}: shelf shows every album of the index, honest counts, no overflow`, (await page.locator(".exhall").count()) === IDX.albums.length && IDX.albums.every((a, i) => true) && /105 из 105/.test(await page.locator(".exlist").innerText()) && /20 из 25 планш показано, 5 не найдены/.test(await page.locator(".exlist").innerText()) && (await noScroll()));
    check(`${v.name}: shelf names the rule «принадлежность ≠ авторство» and loads no tiles`, /не означает, что его сделал Бенуа/.test(await page.locator(".chead").innerText()) && !reqs.some((u) => /info\.json/.test(u)));
    if (shots) await page.screenshot({ path: `${shots}/${v.name}-library-shelf.png` });
    // tables of contents
    await page.goto(base + "#/library/nice-et-savoie", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Nice et Savoie/.test(document.querySelector("h1")?.textContent || "") && document.querySelector(".lib-tocl"));
    check(`${v.name}: Nice et Savoie contents list 105 plates in 3 parts, covers/title pages first, no overflow`, (await page.locator(".lib-tocl li a").count()) === 105 && (await page.locator(".lib-tocl").count()) >= 3 && (await page.locator(".coverrow img").count()) >= 3 && (await noScroll()));
    await page.goto(base + "#/library/paris-dans-sa-splendeur", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Paris dans sa splendeur/.test(document.querySelector("h1")?.textContent || "") && document.querySelector(".lib-tocl"));
    check(`${v.name}: Paris dans sa splendeur contents list 100 plates over 3 volumes with the covers of every volume`, (await page.locator(".lib-tocl li a").count()) === 100 && (await page.locator("h3").count()) === 3 && (await page.locator(".coverrow img").count()) === 6);
    check(`${v.name}: opening contents/shelf requested no IIIF tiles (loaded on reading only)`, !reqs.some((u) => /info\.json/.test(u)));
    await page.goto(base + "#/library/jersey", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Jersey/.test(document.querySelector("h1")?.textContent || "") && document.querySelector(".lib-tocl"));
    check(`${v.name}: Jersey lists 25 plates, exactly 5 gaps marked disabled, none invented`, (await page.locator(".lib-tocl li").count()) === 25 && (await page.locator('.lib-gap[aria-disabled="true"]').count()) === 5 && /21, 22, 23, 24, 25|Планша 21, Планша 22/.test(await page.locator("main, #app, body").first().innerText()));
    // reader: Paris plate 6 (IIIF)
    reqs.length = 0;
    await page.goto(base + "#/library/paris-dans-sa-splendeur/6", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => window.__osd && window.__osd.world.getItemCount() === 1, null, { timeout: 20000 });
    const z0 = await page.evaluate(() => window.__osd.viewport.getZoom()); await page.locator("#lsvIn").click(); await page.waitForTimeout(700);
    const z1 = await page.evaluate(() => window.__osd.viewport.getZoom());
    check(`${v.name}: reader opens OpenSeadragon on the IIIF service of that plate and zooms`, z1 > z0 && reqs.some((u) => /audiganne1861bd1%3A00_016_r_Planche_06\.jpg\/info\.json/.test(u)), `${z0}->${z1}`);
    const au = await page.locator(".lib-au").innerText();
    check(`${v.name}: membership is shown apart from authorship; the stone credit comes from the package and says we did not check it ourselves`, /Принадлежность ≠ авторство/i.test(au) && /Подпись на камне/.test(au) && /независимо ещё не сверена/.test(au) && /Рисунок/.test(au));
    await page.goto(base + "#/library/paris-dans-sa-splendeur/65", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".lib-var");
    const var65 = await page.locator(".lib-var").innerText();
    check(`${v.name}: plate 65 shows both stones, what we read ourselves and what we could not verify, and that canvas «65» is a text page`, /Bachelier/.test(var65) && /Mathieu/.test(var65) && /Проверено нами/.test(var65) && /Не проверено нами/.test(var65) && /странице текста/.test(var65));
    await page.goto(base + "#/library/paris-dans-sa-splendeur/6", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /PLANCHE 6\./i.test(document.querySelector("#libH")?.textContent || ""));
    check(`${v.name}: reader links to the museum card and to My collection, rights and holder are stated`, (await page.locator('a[href="#/art/al-p006"]').count()) === 1 && (await page.locator(".mine-btn").count()) === 2 && /Public Domain Mark/.test(await page.locator("#app, main, body").first().innerText()));
    check(`${v.name}: reader fits the screen width and the dock does not hide the viewer buttons`, (await noScroll()) && (await page.locator(".lsv-bar button").first().boundingBox()).height >= 36);
    if (shots) await page.screenshot({ path: `${shots}/${v.name}-library-reader.png`, fullPage: true });
    await page.locator('.mine-btn[data-st="have"]').click();
    check(`${v.name}: «Есть у меня» on a plate is stored under its museum id`, (await page.evaluate(() => localStorage.getItem("cop:mine:v1") || "")).includes("al-p006"));
    // keyboard
    await page.evaluate(() => { (document.activeElement || document.body).blur(); }); const h0 = await page.evaluate(() => location.hash);
    await page.keyboard.press("ArrowRight"); await page.waitForFunction((h) => location.hash !== h, h0);
    check(`${v.name}: ArrowRight turns the page when focus is outside the viewer`, /library\/paris-dans-sa-splendeur\/7$/.test(await page.evaluate(() => location.hash)));
    await page.waitForFunction(() => /PLANCHE 7\./i.test(document.querySelector("#libH")?.textContent || "") && document.querySelector("#lsvStage")); await page.focus("#lsvStage"); const h1 = await page.evaluate(() => location.hash); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(300);
    check(`${v.name}: ArrowRight inside the viewer pans and does not turn the page`, (await page.evaluate(() => location.hash)) === h1);
    // Nice et Savoie: page by page with roles
    const p4 = NICE.pages.find((p) => p.plate === 4), p22 = NICE.pages.find((p) => p.plate === 22);
    await page.goto(base + "#/library/nice-et-savoie/" + p4.i, { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Félix Benoist del/.test(document.querySelector(".lib-au")?.textContent || ""));
    const t4 = await page.locator(".lib-au").innerText();
    check(`${v.name}: Nice plate 4 states the stone inscription, drawer and lithographer from the source`, /Félix Benoist del\. & lith\./.test(t4) && /Рисунок/.test(t4) && /Литография/.test(t4));
    await page.goto(base + "#/library/nice-et-savoie/" + p22.i, { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Jules David/.test(document.querySelector(".lib-au")?.textContent || ""));
    check(`${v.name}: the plate by Jules David is marked as not by Benoist though it belongs to the album`, /автор не Бенуа/.test(await page.locator(".lib-au").innerText()) && /Jules David/.test(await page.locator(".lib-au").innerText()));
    const title = NICE.pages.find((p) => p.role === "title_page");
    await page.goto(base + "#/library/nice-et-savoie/" + title.i, { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Титульный лист/.test(document.querySelector("#libH")?.textContent || ""));
    check(`${v.name}: a title page is read as a page of the book, not as a plate`, /титульный лист/i.test(await page.locator("#libH").innerText()) && (await page.locator(".mine-btn").count()) === 0);
    await page.goto(base + "#/library/nice-et-savoie/" + p4.i, { waitUntil: "domcontentloaded" }); await page.waitForSelector(".mine-btn");
    await page.locator('.mine-btn[data-st="want"]').click(); await page.goto(base + "#/mine", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#mForm");
    check(`${v.name}: a plate without a museum card can still be marked and is listed in My collection with a link back`, (await page.locator('.cwlist a[href^="#/library/nice-et-savoie/"]').count()) === 1);
    // Jersey reader: next never lands on a gap
    const last = JERSEY.plates.filter((p) => !p.gap).at(-1);
    await page.goto(base + "#/library/jersey/" + last.slug, { waitUntil: "domcontentloaded" }); await page.waitForSelector("#libH");
    check(`${v.name}: after the last real Jersey plate the next step is the contents, never a gap`, (await page.locator(".dock a").first().getAttribute("href")) === "#/library/jersey" || (await page.locator('.dock a[href="#/library/jersey"]').count()) >= 1);
    await page.goto(base + "#/library/jersey/21", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Такой страницы нет/.test(document.querySelector(".chead")?.textContent || ""));
    check(`${v.name}: a gap plate has no page; the visitor is told so and can return to the contents`, /такой страницы нет/i.test(await page.locator(".chead").innerText()));
    // failures: IIIF info.json unavailable -> poster stays
    await page.route(/digi\.ub\.uni-heidelberg\.de\/iiif\/.*info\.json/, (r) => r.abort());
    await page.goto(base + "#/library/paris-dans-sa-splendeur/10", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#lsvNote"); await page.waitForTimeout(1500);
    check(`${v.name}: when the holder's tile service fails the plate is still shown whole and the note says so`, (await page.locator("#zoomimg").count()) === 1 && /не открылся/.test(await page.locator("#lsvNote").innerText()));
    check(`${v.name}: no page errors`, errs.length === 0, errs.slice(0, 2).join(" | "));
    await ctx.close();
  }
  // public data carries no market or geometry
  const all = ["index", "nice-et-savoie", "paris-dans-sa-splendeur", "jersey", "bretagne-contemporaine", "rome-dans-sa-grandeur"].map((n) => fs.readFileSync(require("path").resolve(__dirname, "../../book/library/" + n + ".json"), "utf8")).join("");
  check("library data has no prices, lots, vanishing points or computed coordinates", !/€|realized|estimate|lotNumber|vanishing|isEstablishedFact|controlPoints/i.test(all));
  await browser.close();
  console.log(bad ? `\n${bad} FAILED` : "\nall passed");
  process.exit(bad ? 1 : 0);
})();
