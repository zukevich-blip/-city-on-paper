// Машина времени, исчезнувшие пространства, библиотека альбомов, «Сегодня», жесты и клавиатура. Usage: node tests/browser/qa_immersive.js http://127.0.0.1:8765/book/ [shots-dir]
const { chromium } = require("playwright");
const fs = require("fs");
const [, , base, shots] = process.argv;
if (!base) throw Error("Usage: qa_immersive.js <url of book/> [dir]");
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
    const loaded = (sel) => page.waitForFunction((s) => { const a = [...document.querySelectorAll(s)]; return a.length > 0 && a.every((i) => i.complete && i.naturalWidth > 0); }, sel, { timeout: 20000 }).then(() => true, () => false);
    const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    // time machine
    await page.goto(base + "#/time", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".tmcard");
    check(`${v.name}: time machine lists 20+ places with a then/now pair each`, (await page.locator(".tmcard").count()) >= 20); await shot("50-time-index");
    await page.goto(base + "#/time/notre-dame", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".tmtick");
    const nTicks = await page.locator(".tmtick").count();
    check(`${v.name}: era scrubber has several eras and a first image that opens`, nTicks >= 3 && await loaded(".tmimg.on"));
    await page.locator("#tmStage").focus(); const cap0 = await page.locator("#tmCap").innerText();
    await page.keyboard.press("ArrowRight");
    check(`${v.name}: arrow key changes the era and the caption`, (await page.locator("#tmCap").innerText()) !== cap0 && (await page.locator('.tmtick[aria-pressed="true"]').getAttribute("data-k")) === "1");
    await page.locator(".tmtick").last().click(); const lastCap = await page.locator("#tmCap").innerText();
    const currentPhoto = lastCap.startsWith("Фото · ") && /benoitdd/.test(lastCap) && /CC BY-SA 4\.0/.test(lastCap)
      && (await page.locator('#tmCap a[href^="https://api.panoramax.xyz/"]').count()) === 1;
    check(`${v.name}: last era is a modern photo with author, source and licence`, currentPhoto && await loaded(".tmimg.on"));
    const href = await page.locator("#tmPair a").getAttribute("href", { timeout: 5000 });
    const compare = href ? new URL(href, page.url()) : null;
    check(`${v.name}: compare opens unwarped originals with the selected pair id`, compare !== null
      && compare.pathname.endsWith("/poc/compare/") && compare.searchParams.get("view") === "originals"
      && compare.hash === "#notre_dame-pm320291945-33acc54c");
    check(`${v.name}: map, history and related works sections exist, history says when it is not written`, (await page.locator(".tmmap, .page-enter p.small").count()) > 0 && /история здания/i.test(await page.locator(".page-enter").innerText()));
    check(`${v.name}: time page has no horizontal scroll`, await noScroll()); await shot("51-time-site");
    await page.goto(base + "#/time/madeleine", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".bioev");
    check(`${v.name}: Madeleine history carries sources`, (await page.locator(".bioev .src").count()) >= 5);
    // lost spaces
    await page.goto(base + "#/lost", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".exhall");
    check(`${v.name}: seven spaces`, (await page.locator(".exhall").count()) === 7); await shot("52-lost");
    await page.goto(base + "#/lost/shtiglits", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".lsbar");
    check(`${v.name}: step viewer shows 1 of 7 and previous is disabled`, /1 из 7/.test(await page.locator("#lsNum").innerText()) && await page.locator("#lsPrev").isDisabled());
    await page.locator("#lsNext").click(); check(`${v.name}: next step`, /2 из 7/.test(await page.locator("#lsNum").innerText()));
    await page.locator("#lsDet summary").click(); await page.locator(".lscrop").first().click();
    check(`${v.name}: six detail fragments and an enlarged one`, (await page.locator(".lscrop").count()) === 6 && await page.locator("#lsBig").isVisible());
    check(`${v.name}: missing plan is stated, nothing invented`, /не найден/.test(await page.locator(".page-enter").innerText())); await shot("53-lost-space");
    await page.goto(base + "#/lost/madeleine", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".lsbar");
    check(`${v.name}: dossier space brings the authentic plan`, await page.waitForSelector(".insgrid img", { timeout: 10000 }).then(() => true, () => false) && await loaded(".insgrid img"));
    check(`${v.name}: no horizontal scroll (lost)`, await noScroll());
    // albums
    await page.goto(base + "#/albums", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".exhall");
    check(`${v.name}: album shelf has two books with publisher data`, (await page.locator(".exhall").count()) === 2); await shot("54-albums");
    await page.goto(base + "#/album/paris-dans-sa-splendeur/0", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".albumcover");
    const ac = await page.locator(".albumcover").innerText();
    check(`${v.name}: album cover page has publisher block and a table of contents by volume`, /издатель/i.test(ac) && /оглавление/i.test(ac) && (await page.locator(".tocalb li").count()) >= 2 && /henri charpentier/i.test(ac));
    await page.goto(base + "#/album/jersey/0", { waitUntil: "domcontentloaded" }); await page.waitForFunction(() => /Jersey/.test(document.querySelector(".albumview h1, .albumview .eyebrow")?.textContent || ""));
    check(`${v.name}: Jersey album states that the publisher/year/cover are not in the sources`, /не указан/i.test(await page.locator(".albumcover").innerText()) && /не найден/i.test(await page.locator(".albumcover").innerText()));
    await page.goto(base + "#/album/jersey/3", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".albumplate");
    check(`${v.name}: plate links to its work page`, (await page.locator('.albumplate a[href^="#/art/gm-"]').count()) === 1);
    // today + diary
    await page.goto(base + "#/journey/italiya-xix", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".jstop");
    await page.goto(base + "#/today", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#diaryReset");
    check(`${v.name}: today page and a private diary that counted the visit`, /Маршрутов пройдено: 1 из 5/.test(await page.locator(".facts-list").innerText()) && /только в этом браузере/.test(await page.locator(".page-enter").innerText())); await shot("55-today");
    // art page rights note
    await page.goto(base + "#/art/gm-gc-benoist-35081329", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".facts");
    check(`${v.name}: rights line explains the licence (CC BY-SA)`, /указать автора/.test(await page.locator(".facts").innerText()));
    check(`${v.name}: no page errors`, errs.length === 0, errs.join(" | "));
    await ctx.close();
  }
  await browser.close();
  const bad = results.filter((r) => !r).length;
  console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})();
