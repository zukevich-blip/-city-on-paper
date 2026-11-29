// Страница листа: просмотрщик, этикетка из четырёх сущностей, путь из пяти шагов, «Моя коллекция» (экспорт/импорт, без сети).
// Usage: node tests/browser/qa_sheet.js http://127.0.0.1:8765/book/ [shots-dir]
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");
const [, , base, shots] = process.argv;
if (!base) throw Error("Usage: qa_sheet.js <url of book/> [dir]");
if (shots) fs.mkdirSync(shots, { recursive: true });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${detail}`); };
(async () => {
  const browser = await chromium.launch();
  for (const v of [{ name: "iphone-390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { name: "ipad-820", viewport: { width: 820, height: 1180 }, hasTouch: true }, { name: "desktop-1280", viewport: { width: 1280, height: 900 } }]) {
    const ctx = await browser.newContext({ ...v, acceptDownloads: true }), page = await ctx.newPage(), errs = [], external = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    page.on("request", (r) => { const u = r.url(); if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(u)) external.push(u); });
    await page.route(/tile\.openstreetmap|raw\.githubusercontent|nominatim|panoramax|commons\.wikimedia/, (r) => r.abort());
    const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${v.name}-${n}.png` }); };
    const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    await page.goto(base + "#/sheet/parismusees-320291945", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".lsv-four");
    await page.waitForFunction(() => window.__osd && window.__osd.world.getItemCount() === 1, null, { timeout: 15000 });
    check(`${v.name}: viewer is OpenSeadragon on a dark frame with controls outside the picture`, (await page.locator("#lsvStage canvas").count()) >= 1 && (await page.locator(".lsv-bar button").count()) === 5 && (await page.locator(".lsv-bar button").first().evaluate((e) => e.getBoundingClientRect().height)) >= 43);
    const z0 = await page.evaluate(() => window.__osd.viewport.getZoom()); await page.locator("#lsvIn").click(); await page.waitForTimeout(800);
    const z1 = await page.evaluate(() => window.__osd.viewport.getZoom()); await page.locator("#lsv100").click(); await page.waitForTimeout(800);
    const z2 = await page.evaluate(() => window.__osd.viewport.getZoom()); await page.locator("#lsvHome").click(); await page.waitForTimeout(800);
    check(`${v.name}: zoom in, 100 % and whole sheet work`, z1 > z0 && z2 !== z1 && Math.abs((await page.evaluate(() => window.__osd.viewport.getZoom())) - z0) < 0.05 * z0 + 0.01, `${z0}/${z1}/${z2}`);
    const four = await page.locator(".lsv-four").innerText();
    check(`${v.name}: label names copy, work, edition, state and size and says unknown plainly`, /экземпляр/i.test(four) && /произведение/i.test(four) && /издание/i.test(four) && /состояние оттиска/i.test(four) && /не указано в источниках/.test(four) && (/\d+ × \d+ мм/.test(four) || /не указан: ждём сверку/.test(four)));  // size either shown with its source or stated unknown
    check(`${v.name}: five steps, first selected, panels in tab roles`, (await page.locator(".spine-t").count()) === 5 && (await page.locator('.spine-t[aria-selected="true"]').getAttribute("data-step")) === "list" && (await page.locator('.sp[role="tabpanel"]:not([hidden])').count()) === 1);
    await page.locator("#st-list").focus(); await page.keyboard.press("ArrowRight");
    check(`${v.name}: arrow key moves to the next step, URL follows, only that panel is visible`, (await page.evaluate(() => location.hash)).endsWith("/sheet/parismusees-320291945/stand") && (await page.locator("#sp-stand").isVisible()) && !(await page.locator("#sp-list").isVisible()));
    check(`${v.name}: step «Точка стояния» says it is an estimate, not a measurement`, /оценка, а не измерение/.test(await page.locator("#sp-stand").innerText()));
    await page.locator("#st-then").click(); check(`${v.name}: «Тогда и сейчас» shows the comparison`, (await page.locator("#sp-then .cmpframe").count()) === 1 && (await page.locator("#sp-then").isVisible()));
    await page.locator("#st-around").click(); await page.waitForSelector("#placemap", { state: "visible" }); check(`${v.name}: «Вокруг» shows the map`, await page.locator("#placemap").isVisible());
    await page.goto(base + "#/sheet/parismusees-320295651/inside", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#sp-inside:not([hidden])");
    check(`${v.name}: a deep link opens the «Внутри» step directly`, await page.locator("#sp-inside").isVisible());
    check(`${v.name}: no horizontal scroll`, await noScroll()); await shot("70-sheet");
    // the Big Book: every Benoist work of the fund has the same sheet page, and the hub lists them all
    await page.goto(base + "#/sheet/gm-gc-benoist-81477925", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Работа Бенуа/.test(document.querySelector(".chead")?.textContent || "") && document.querySelector(".lsv-four") && document.querySelectorAll(".mine-btn").length === 2, null, { timeout: 15000 });
    check(`${v.name}: a Commons-held Benoist work opens as a full sheet page (viewer, label, five steps, collection toggle)`, (await page.locator(".spine-t").count()) === 5 && (await page.locator(".mine-btn").count()) === 2 && /работа бенуа/i.test(await page.locator(".chead").innerText()) && /экземпляр/i.test(await page.locator(".lsv-four").innerText()));
    await page.goto(base + "#/art/gm-gc-benoist-81477925", { waitUntil: "domcontentloaded" }); await page.waitForSelector('a[href="#/sheet/gm-gc-benoist-81477925"]');
    check(`${v.name}: the work page of a Benoist work leads to its sheet page`, true);
    await page.goto(base + "#/benoist", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => document.querySelectorAll("#bsExtra .gt").length >= 55, null, { timeout: 15000 });
    check(`${v.name}: the Benoist hub lists the other works and links to My collection`, (await page.locator("#bsExtra .gt").count()) >= 55 && (await page.locator('a[href="#/mine"]').count()) >= 1 && /ещё \d+ работ бенуа/i.test(await page.locator("#bsExtra").innerText()));
    await page.goto(base + "#/sheet/gm-gc-benoist-81477925", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /работа бенуа/i.test(document.querySelector(".chead")?.textContent || "") && document.querySelector(".lsv-four"), null, { timeout: 15000 });
    check(`${v.name}: a work with no sourced size says so plainly`, /не указан: ждём сверку/.test(await page.locator(".lsv-four").innerText()));
    // Gemini Stage 1 enrichment: size of the image and of the museum mount are shown apart, each with its source; unverified roles stay out
    await page.goto(base + "#/sheet/parismusees-320289563", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /433 × 600/.test(document.querySelector(".lsv-four")?.textContent || ""), null, { timeout: 15000 });
    const sz = await page.locator(".lsv-four").innerText();
    check(`${v.name}: image size and museum mount size are shown apart, each with its source, and the roles without a field source are not shown as facts`, /433 × 600 мм \(произведение/.test(sz) && /502 × 702 мм \(музейный монтаж/.test(sz) && /Paris Musées/.test(sz) && !/Daziaro/.test(sz) && /издатель и печатник в записи с ролью не названы/.test(sz));
    // my collection
    await page.goto(base + "#/sheet/parismusees-320291945", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".mine-btn");
    await page.locator('.mine-btn[data-st="have"]').click(); check(`${v.name}: «Есть у меня» is remembered on the page`, (await page.locator('.mine-btn[data-st="have"]').getAttribute("aria-pressed")) === "true");
    await page.goto(base + "#/mine", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#mForm");
    check(`${v.name}: leaving the sheet releases its OpenSeadragon instance`, await page.evaluate(() => !window.__osd));
    check(`${v.name}: collection lists the marked sheet and the Jersey counter is a known 0 of 20`, /1/.test(await page.locator(".stats dd").first().innerText()) && /0 из 20/.test(await page.locator(".stats").innerText()) && /состав неизвестен/.test(await page.locator(".stats").innerText()));
    await page.fill('#mForm [name="title"]', "Colonne de la place Vendome"); await page.fill('#mForm [name="series"]', "Vues de Paris"); await page.fill('#mForm [name="plate"]', "7"); await page.selectOption('#mForm [name="state"]', "до подписи"); await page.fill('#mForm [name="h"]', "245"); await page.fill('#mForm [name="w"]', "320"); await page.fill('#mForm [name="note"]', "куплен на ярмарке, секретная цена 123");
    await page.locator('#mForm button[type="submit"]').click(); await page.waitForSelector(".mlink");
    check(`${v.name}: a free entry gets a neutral «possible match» to confirm, never an automatic one`, /Возможное совпадение/.test(await page.locator(".cwlist").innerText()) && /Это тот же лист/.test(await page.locator(".cwlist").innerText()));
    await page.locator(".mlink").first().click(); check(`${v.name}: confirming links it to our sheet`, (await page.locator('.cwlist a[href^="#/sheet/"]').count()) >= 2);
    const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#mExport").click()]); const f = path.join(os.tmpdir(), "cop-" + Date.now() + ".json"); await dl.saveAs(f);
    const exp = JSON.parse(fs.readFileSync(f, "utf8"));
    check(`${v.name}: export is a plain JSON file with both entries and the visitor's own fields`, exp.v === 1 && exp.items.length === 2 && exp.items.some((x) => x.state === "до подписи" && x.h === 245 && /секретная цена/.test(x.note)));
    page.once("dialog", (d) => d.accept()); await page.locator("#mClear").click(); await page.waitForFunction(() => /Очищено/.test(document.querySelector('[role="status"]').textContent));
    await page.setInputFiles("#mImport", f); await page.waitForFunction(() => /Загружено: новых 2/.test(document.querySelector('[role="status"]').textContent));
    check(`${v.name}: import brings the collection back without loss`, (await page.locator(".cwlist li").count()) === 2);
    fs.writeFileSync(f, "{not json"); await page.setInputFiles("#mImport", f); await page.waitForFunction(() => /не похож/.test(document.querySelector('[role="status"]').textContent));
    check(`${v.name}: a broken file is refused with a message, the collection stays`, (await page.locator(".cwlist li").count()) === 2);
    check(`${v.name}: nothing the visitor typed went over the network (only local files were requested)`, external.length === 0 || external.every((u) => !/секретная|123|Vendome/i.test(decodeURIComponent(u))), external.slice(0, 3).join(","));
    const geminiId = "gm-parismusees-320288773";
    await page.evaluate(id => {
      const key = "cop:mine:v1";
      const collection = JSON.parse(localStorage.getItem(key));
      collection.items.push({ id: "integration-test", fund: id, title: id, status: "want" });
      localStorage.setItem(key, JSON.stringify(collection));
    }, geminiId);
    await page.reload();
    const geminiLink = page.locator(`.cwlist a.th[href="#/art/${geminiId}"]`);
    await geminiLink.click();
    await page.locator(`.artpage[data-art="${geminiId}"]`).waitFor();
    check(`${v.name}: saved Gemini fund ID opens the existing art route`, new URL(page.url()).hash === "#/art/" + geminiId);
    await page.goto(base + "#/sheet/parismusees-320291197", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".lsv-rel", { timeout: 15000 });
    const rel = await page.locator("#sheetRelated").innerText();
    check(`${v.name}: nearly identical titles are shown as related records, marked unconfirmed, with links and nothing removed`, /Похожие записи/.test(rel) && /не подтверждено|решает проверка/.test(rel) && (await page.locator(".lsv-rel a").count()) >= 1);
    check(`${v.name}: no page errors`, errs.length === 0, errs.join(" | ")); await shot("71-mine");
    await ctx.close();
  }
  await browser.close();
  const bad = results.filter((r) => !r).length;
  console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})();
