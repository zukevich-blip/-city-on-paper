const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const index = require("../../book/collector/index.json");
const base = new URL(process.argv[2]);
const output = process.argv[3];
const examples = [
  ["bs-parismusees-320290066", "Sainte-Chapelle"],
  ["al-p065", "Conservatoire"],
  ["bs-parismusees-320293396", "Collection Carnavalet"],
];

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const routes = [], writes = [], errors = [];
    page.on("request", request => {
      routes.push(request.url());
      if (!["GET", "HEAD"].includes(request.method())) writes.push(request.url());
    });
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => new URL(route.request().url()).origin === base.origin
      ? route.continue() : route.abort());
    await page.goto(new URL("#/collector", base).href);
    assert(!routes.some(url => /vision\.js|opencv|traineddata/.test(url)));
    await page.locator("#collectorStart").click();
    const report = [];
    for (const [id, label] of examples) {
      const row = index.rows.find(row => row.id === id);
      assert(row, id);
      const source = fs.readFileSync(path.resolve(__dirname, "../../book", row.image)).toString("base64");
      for (const variant of ["plain", "colored", "crop", "rotated", "occluded", "angle"]) {
        const encoded = await page.evaluate(async ([uri, variant]) => {
          const image = new Image();
          image.src = "data:image/jpeg;base64," + uri;
          await image.decode();
          const scale = Math.min(1, 820 / Math.max(image.width, image.height));
          const w = Math.round(image.width * scale), h = Math.round(image.height * scale);
          const stage = document.createElement("canvas");
          stage.width = variant === "rotated" ? h : w;
          stage.height = variant === "rotated" ? w : h;
          const c = stage.getContext("2d");
          if (variant === "rotated") { c.translate(h, 0); c.rotate(Math.PI / 2); }
          if (variant === "crop") c.drawImage(image, image.width * .1, image.height * .12, image.width * .8, image.height * .75, 0, 0, w, h);
          else if (variant === "angle") {
            // Projective family of parallel scanlines; horizontal scale and shear vary across the image.
            c.fillStyle = "#c7baa4"; c.fillRect(0, 0, w, h);
            for (let y = 0; y < h; y++) {
              const t = y / h, sy = t * .84 / (1 - .16 * t);
              c.drawImage(image, 0, sy * image.height, image.width, Math.max(1, image.height / h), w * (.04 + t * .08), y, w * (.9 - t * .21), 1);
            }
          } else c.drawImage(image, 0, 0, w, h);
          if (variant === "colored" || variant === "occluded") {
            c.fillStyle = variant === "colored" ? "#b3642499" : "#5b503d";
            if (variant === "colored") { c.globalCompositeOperation = "multiply"; c.fillRect(0, 0, w, h); }
            else c.fillRect(w * .08, h * .14, w * .37, h * .45);
          }
          return stage.toDataURL("image/jpeg", .89).split(",")[1];
        }, [source, variant]);
        await page.locator('#collectorLab input[type="file"]').setInputFiles({
          name: variant + ".jpg", mimeType: "image/jpeg", buffer: Buffer.from(encoded, "base64"),
        });
        await page.getByText("Возможные совпадения.", { exact: false }).waitFor({ timeout: 50000 });
        const shortlist = await page.locator("[data-results] button").evaluateAll(buttons => buttons.map(button => button.dataset.id));
        const rank = shortlist.indexOf(id) + 1;
        const progress = page.locator("[data-progress]");
        const item = { label, variant, rank, searchMs: Number(await progress.getAttribute("data-search-ms")),
          searchHeapMiB: Number(await progress.getAttribute("data-search-heap")) / 1048576 };
        if (rank) {
          await page.locator(`[data-id="${id}"]`).click();
          await page.locator("[data-comparison]").waitFor({ timeout: 50000 });
          const fit = await page.locator("[data-fit]").innerText();
          item.aligned = fit.startsWith("Совпало");
          item.alignMs = Number(await progress.getAttribute("data-align-ms"));
          item.alignHeapMiB = Number(await progress.getAttribute("data-align-heap")) / 1048576;
          if (variant === "plain" && id === examples[0][0]) {
            assert(item.aligned, fit);
            await page.locator("[data-mode]").selectOption("difference");
            await page.locator("[data-ocr]").click();
            await page.waitForFunction(() => document.querySelector("[data-ocr-status]").textContent.startsWith("Предварительный OCR"), null, { timeout: 50000 });
            item.ocr = (await page.locator("[data-ocr-status]").innerText()).match(/\d+%/)?.[0];
            await page.getByLabel("Высота листа, мм").fill("245");
            await page.getByLabel("Поля, издание, камень и состояние").fill("Поля обрезаны");
            await page.getByRole("button", { name: "Сохранить исследование" }).click();
            assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem("cop:collector-research:v1"))[key].height, id), "245");
          }
        }
        if (variant === "plain" && id === "al-p065") {
          await page.getByLabel("Начало полосы, %").fill("81");
          await page.getByLabel("Конец полосы, %").fill("96");
          await page.locator("[data-ocr]").click();
          await page.waitForFunction(() => !document.querySelector("[data-ocr]").disabled, null, { timeout: 50000 });
          item.ocrText = await page.locator("[data-inscription]").inputValue();
          assert.match(item.ocrText, /CONSERVATOIRE/i);
        }
        report.push(item);
        console.log(JSON.stringify(item));
      }
    }
    const coloredImpression = index.rows.find(row => row.id === "oa-wm-v3-84959614");
    await page.locator('#collectorLab input[type="file"]').setInputFiles(path.resolve(__dirname, "../../book", coloredImpression.image));
    await page.getByText("Возможные совпадения.", { exact: false }).waitFor({ timeout: 50000 });
    const independent = await page.locator("[data-results] button").evaluateAll(buttons => buttons.map(button => button.dataset.id));
    const otherRank = independent.indexOf("al-p065") + 1;
    assert(otherRank, independent.join(", "));
    await page.locator('[data-id="al-p065"]').click();
    await page.locator("[data-comparison]").waitFor({ timeout: 50000 });
    const crossCopy = { independent: "Rijksmuseum RP-P-2015-26-1660 → Heidelberg planche 65",
      rank: otherRank, fit: await page.locator("[data-fit]").innerText() };
    assert.match(crossCopy.fit, /^Совпало/);
    console.log(JSON.stringify(crossCopy));
    const exemplar = index.rows.find(row => row.id === "al-p065");
    await page.locator('#collectorLab input[type="file"]').setInputFiles(path.resolve(__dirname, "../../book", exemplar.image));
    await page.getByText("Возможные совпадения.", { exact: false }).waitFor({ timeout: 50000 });
    const sharedPrint = page.locator('[data-id="al-p016"]');
    if (await sharedPrint.count()) {
      await sharedPrint.click();
      await page.locator("[data-comparison]").waitFor({ timeout: 50000 });
      assert.match(await page.locator("[data-fit]").innerText(), /^Устойчивое совмещение не найдено/);
      console.log("PASS rejected shared caption for plates 65 and 16");
    }
    if (output) fs.writeFileSync(output, JSON.stringify({ transformed: report, crossCopy }, null, 2));
    assert(report.filter(row => row.rank === 1).length >= 12);
    assert(report.filter(row => row.aligned).length >= 12);
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
