const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit, devices } = require("playwright");
const index = require("../../book/collector/index.json");
const base = new URL(process.argv[2]);
const output = process.argv[3];
const safari = process.argv[4] === "webkit";
const fileSelector = "[data-sheet-photo]";
const examples = [
  ["bs-parismusees-320290066", "Sainte-Chapelle"],
  ["al-p065", "Conservatoire"],
  ["bs-parismusees-320293396", "Collection Carnavalet"],
  ["bs-parismusees-200009791", "Fontaine des Innocents"],
];

(async () => {
  const browser = await (safari ? webkit : chromium).launch();
  try {
    const page = await browser.newPage(safari ? devices["iPhone 13"] : { viewport: { width: 390, height: 844 } });
    const routes = [], writes = [], errors = [];
    page.on("request", request => {
      routes.push(request.url());
      if (!["GET", "HEAD"].includes(request.method())) writes.push(request.url());
    });
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => new URL(route.request().url()).origin === base.origin
      ? route.continue() : route.abort());
    await page.addInitScript(() => {
      if (localStorage.getItem("cop:research-qa-seeded")) return;
      localStorage.setItem("cop:research-qa-seeded", "yes");
      localStorage.setItem("cop:mine:v1", JSON.stringify({ v: 1, items: [
        { id: "qa-specimen-a", title: "Мой оттиск A", status: "have" },
        { id: "qa-specimen-b", title: "Мой оттиск B", status: "have" },
      ] }));
      localStorage.setItem("cop:collector-research:v1", JSON.stringify({ "old-work": {
        recorded: "2026-11-29T12:00:00.000Z", title: "Прежняя запись", notes: "Сохранено до обновления",
      } }));
      const NativeWorker = window.Worker;
      window.qaWorkers = { created: 0, terminated: 0 };
      window.Worker = class extends NativeWorker {
        constructor(...args) { super(...args); window.qaWorkers.created++; }
        terminate() {
          if (!this.qaTerminated) { window.qaWorkers.terminated++; this.qaTerminated = true; }
          return super.terminate();
        }
      };
    });
    await page.goto(new URL("#/collector/qa-specimen-a", base).href);
    assert(!routes.some(url => /vision\.js|opencv|traineddata/.test(url)));
    await page.locator("#collectorStart").click();
    const report = [];
    for (const [id, label] of (safari ? examples.slice(0, 2) : examples)) {
      const row = index.rows.find(row => row.id === id);
      assert(row, id);
      const source = fs.readFileSync(path.resolve(__dirname, "../../book", row.image)).toString("base64");
      for (const variant of (safari ? ["plain", "angle"] : ["plain", "colored", "crop", "rotated", "occluded", "angle", "glare", "blur", "glass"])) {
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
          } else if (variant === "blur") {
            const reduced = document.createElement("canvas");
            reduced.width = Math.round(w / 4); reduced.height = Math.round(h / 4);
            reduced.getContext("2d").drawImage(image, 0, 0, reduced.width, reduced.height);
            c.drawImage(reduced, 0, 0, w, h);
          } else c.drawImage(image, 0, 0, w, h);
          if (variant === "glare" || variant === "glass") {
            const gradient = variant === "glare" ? c.createRadialGradient(w * .45,h * .45,0,w * .45,h * .45,w * .3)
              : c.createLinearGradient(0,h,w,0);
            gradient.addColorStop(0, variant === "glare" ? "#fffffff5" : "#8ba7c25e");
            gradient.addColorStop(.5, variant === "glare" ? "#fff9" : "#f0f7ff93");
            gradient.addColorStop(1, "#fff0");
            c.fillStyle = gradient;
            c.fillRect(0,0,w,h);
            if (variant === "glass") {
              c.strokeStyle = "#faffffae"; c.lineWidth = Math.max(2,w * .012);
              c.beginPath(); c.moveTo(w * .15,0); c.lineTo(w * .88,h); c.stroke();
            }
          }
          if (variant === "colored" || variant === "occluded") {
            c.fillStyle = variant === "colored" ? "#b3642499" : "#5b503d";
            if (variant === "colored") { c.globalCompositeOperation = "multiply"; c.fillRect(0, 0, w, h); }
            else c.fillRect(w * .08, h * .14, w * .37, h * .45);
          }
          return stage.toDataURL("image/jpeg", .89).split(",")[1];
        }, [source, variant]);
        await page.locator(fileSelector).setInputFiles({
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
            await page.waitForFunction(() => (!document.querySelector("[data-ocr]").disabled && /исходном разрешении/.test(document.querySelector("[data-ocr-status]").textContent)), null, { timeout: 50000 });
            item.ocr = (await page.locator("[data-ocr-status]").innerText()).match(/\d+%/)?.[0];
            await page.getByLabel("Высота листа, мм").fill("245");
            await page.getByLabel("Поля, издание, камень и состояние").fill("Поля обрезаны");
            await page.getByRole("button", { name: "Сохранить исследование" }).click();
            await page.getByLabel("Высота листа, мм").fill("246");
            await page.getByRole("button", { name: "Сохранить исследование" }).click();
            await page.locator("[data-specimen]").selectOption("qa-specimen-b");
            await page.getByLabel("Высота листа, мм").fill("300");
            await page.getByRole("button", { name: "Сохранить исследование" }).click();
            const timeline = await page.evaluate(() => JSON.parse(localStorage.getItem("cop:collector-research:v2")));
            assert.deepEqual(timeline.filter(x => x.specimenId === "qa-specimen-a").map(x => x.height), ["246", "245"]);
            assert.equal(timeline.find(x => x.specimenId === "qa-specimen-b").museumId, id);
            assert(timeline.some(x => x.id === "legacy:old-work"));
            await page.locator("[data-saved] > summary").click();
            const download = page.waitForEvent("download");
            await page.locator("[data-backup]").click();
            const backup = fs.readFileSync(await (await download).path());
            await page.evaluate(() => localStorage.removeItem("cop:collector-research:v2"));
            const file = { name: "backup.json", mimeType: "application/json", buffer: backup };
            await page.locator("[data-restore]").setInputFiles(file);
            await page.getByText("Добавлено исследований: 3.", { exact: false }).waitFor();
            await page.locator("[data-restore]").setInputFiles(file);
            await page.getByText("Добавлено исследований: 0.", { exact: false }).waitFor();
            await page.locator("[data-saved] > summary").click();
          }
        }
        if (variant === "plain" && id === "al-p065") {
          const original = path.resolve(__dirname, "../../book", row.image);
          for (const kind of ["caption", "margin", "back"]) {
            await page.locator(`[data-detail="${kind}"]`).setInputFiles(original);
            await page.locator("[data-fragment]").click();
            await page.locator("[data-original] canvas").waitFor();
            assert.deepEqual(await page.locator("[data-original] canvas").evaluate(c => [c.width,c.height]), [797,1280]);
          }
          await page.locator("[data-source]").selectOption("caption");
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
    await page.locator(fileSelector).setInputFiles(path.resolve(__dirname, "../../book", coloredImpression.image));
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
    await page.locator(fileSelector).setInputFiles(path.resolve(__dirname, "../../book", exemplar.image));
    await page.getByText("Возможные совпадения.", { exact: false }).waitFor({ timeout: 50000 });
    const sharedPrint = page.locator('[data-id="al-p016"]');
    if (await sharedPrint.count()) {
      await sharedPrint.click();
      await page.locator("[data-comparison]").waitFor({ timeout: 50000 });
      assert.match(await page.locator("[data-fit]").innerText(), /^Устойчивое совмещение не найдено/);
      console.log("PASS rejected shared caption for plates 65 and 16");
    }
    let secondCopy;
    if (!safari) {
      const from = index.rows.find(row => row.id === "bs-parismusees-200009791");
      const to = "bs-parismusees-320289470";
      await page.locator(fileSelector).setInputFiles(path.resolve(__dirname, "../../book", from.image));
      await page.getByText("Возможные совпадения.", { exact: false }).waitFor({ timeout: 50000 });
      const candidates = await page.locator("[data-results] button").evaluateAll(list => list.map(button => button.dataset.id));
      secondCopy = { from: from.id, to, rank: candidates.indexOf(to) + 1 };
      if (secondCopy.rank) {
        await page.locator(`[data-id="${to}"]`).click();
        await page.locator("[data-comparison]").waitFor({ timeout: 50000 });
        secondCopy.fit = await page.locator("[data-fit]").innerText();
      }
      console.log(JSON.stringify(secondCopy));
    }
    if (!safari) {
      // A real museum image outside the Benoist index. A shortlist is a suggestion, not a match.
      const outside = "oa-nga-35121";
      assert(!index.rows.some(row => row.id === outside));
      await page.locator(fileSelector).setInputFiles(path.resolve(__dirname, "../../book/img/gallery/nga-35121.jpg"));
      await page.getByText("Возможные совпадения.", { exact: false }).waitFor({ timeout: 50000 });
      await page.locator("[data-unidentified]").click();
      await page.getByRole("button", { name: "Сохранить исследование" }).click();
      assert(await page.evaluate(() => JSON.parse(localStorage.getItem("cop:collector-research:v2")).some(x => x.specimenId === "qa-specimen-b" && x.museumId === "")));
    }
    // The details path works before any shortlist and releases an OCR worker on navigation.
    await page.locator("[data-unidentified]").click();
    await page.locator('[data-detail="caption"]').setInputFiles(path.resolve(__dirname, "../../book", exemplar.image));
    await page.locator("[data-ocr]").click();
    await page.waitForFunction(() => window.qaWorkers.created > window.qaWorkers.terminated);
    await page.evaluate(() => { location.hash = "#/raisonne"; });
    await page.locator("#rcQuery").waitFor();
    await page.waitForFunction(() => window.qaWorkers.created === window.qaWorkers.terminated, null, { timeout: 50000 });
    await page.evaluate(() => { location.hash = "#/collector/qa-specimen-a"; });
    await page.locator("#collectorStart").click();

    await page.locator(fileSelector).setInputFiles(path.resolve(__dirname, "../../book", exemplar.image));
    await page.locator("[data-cancel]").click();
    await page.getByText("Обработка отменена.").waitFor();
    await page.locator(fileSelector).setInputFiles(path.resolve(__dirname, "../../book", coloredImpression.image));
    await page.waitForFunction(() => window.qaWorkers.created > window.qaWorkers.terminated);
    await page.evaluate(() => { location.hash = "#/raisonne"; });
    await page.locator("#rcQuery").waitFor();
    await page.waitForFunction(() => window.qaWorkers.created === window.qaWorkers.terminated);
    console.log("PASS workers released after cancellation and navigation");
    if (output) fs.writeFileSync(output, JSON.stringify({ transformed: report, crossCopy, secondCopy }, null, 2));
    assert(report.filter(row => row.rank === 1).length >= (safari ? 3 : 18));
    assert(report.filter(row => row.aligned).length >= (safari ? 3 : 18));
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
