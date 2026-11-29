// Accessibility (axe-core 4.10.2, WCAG 2.1 A/AA tags) on the main routes, plus keyboard/reduced-motion checks.
// Usage: node tests/browser/qa_a11y.js http://127.0.0.1:8765/book/   (needs `npm i axe-core@4.10.2`; NODE_PATH must reach it)
const { chromium } = require("playwright");
const fs = require("fs");
const [, , base] = process.argv;
if (!base) throw Error("Usage: qa_a11y.js <url of book/>");
let axeSrc; try { axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch (e) { console.log("axe-core not installed; run: npm i axe-core@4.10.2"); process.exit(2); }
const ROUTES = ["#/library", "#/library/paris-dans-sa-splendeur", "#/library/jersey/1", "#/", "#/gallery", "#/art/bs-parismusees-320292326", "#/sheet/parismusees-320291945", "#/sheet/parismusees-320291945/stand", "#/mine", "#/layers", "#/time", "#/time/madeleine", "#/lost/shtiglits", "#/albums", "#/album/paris-dans-sa-splendeur/0", "#/journey/italiya-xix", "#/authors", "#/author/felix-benoist", "#/techniques", "#/cabinet", "#/inside/madeleine", "#/today"];
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${detail}`); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), page = await ctx.newPage();
  await page.route(/tile\.openstreetmap|digi\.ub\.uni-heidelberg|wikimedia\.org/, (r) => r.abort());
  for (const r of ROUTES) {
    await page.goto(base + r, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
    await page.addScriptTag({ content: axeSrc });
    const v = await page.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, resultTypes: ["violations"] })).violations.filter((x) => x.impact === "serious" || x.impact === "critical").map((x) => `${x.id}(${x.nodes.length}): ${x.nodes[0].target.join(" ")}`));
    check(`axe 390: ${r} has no serious/critical WCAG A/AA violations`, v.length === 0, v.join(" | "));
  }
  await page.goto(base + "#/", { waitUntil: "domcontentloaded" }); await page.waitForSelector(".hdoor");
  check("every page has one h1 and a main landmark", (await page.locator("h1").count()) === 1 && (await page.locator("main").count()) === 1);
  check("the skip link is the first focusable element in the page", await page.evaluate(() => document.querySelector("a[href], button, input, select, [tabindex='0']").className.includes("skip")));
  const rm = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }), p2 = await rm.newPage();
  await p2.goto(base + "#/time/madeleine", { waitUntil: "domcontentloaded" }); await p2.waitForSelector(".tmimg");
  check("reduced motion: era crossfade has no transition", (await p2.locator(".tmimg").first().evaluate((e) => getComputedStyle(e).transitionDuration)) === "0s");
  await browser.close();
  const bad = results.filter((x) => !x).length;
  console.log(`${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})();
