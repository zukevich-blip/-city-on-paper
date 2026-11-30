// «Моя коллекция»: фото собственных оттисков. Локальное хранение (IndexedDB), удаление EXIF/GPS, резервная копия с фото, безопасный импорт.
// Usage: node tests/browser/qa_mine_photos.js http://127.0.0.1:8765/book/ [shots-dir]
const pw = require("playwright");
const engine = process.argv[4] === "webkit" ? pw.webkit : pw.chromium;
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const [, , base, shots] = process.argv; // 4th argument: chromium (default) or webkit
if (!base) throw Error("Usage: qa_mine_photos.js <url of book/> [dir]");
if (shots) fs.mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"} ${name} ${detail}`); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "copph-"));
// a 3000×2000 JPEG carrying EXIF with GPS and a camera tag, a PNG, a text file posing as JPEG, an SVG
execFileSync("python3", ["-c", `
import sys
from PIL import Image
im = Image.new("RGB", (3000, 2000), (180, 150, 110))
for x in range(0, 3000, 50):
    for y in range(0, 2000, 50): im.putpixel((x, y), (20, 20, 20))
ex = Image.Exif(); ex[0x010F] = "SecretCameraMaker"; ex[0x8825] = {1: "N", 2: (48.0, 51.0, 12.0), 3: "E", 4: (2.0, 17.0, 40.0)}
im.save(sys.argv[1] + "/gps.jpg", "JPEG", exif=ex)
Image.new("RGB", (400, 300), (10, 80, 160)).save(sys.argv[1] + "/blue.png")
for i, c in enumerate([(160, 40, 40), (40, 160, 40), (200, 200, 20)]): Image.new("RGB", (400 + 10 * i, 300), c).save(sys.argv[1] + f"/c{i}.png")
Image.new("RGB", (350, 250), (90, 20, 140)).save(sys.argv[1] + "/green.png")
open(sys.argv[1] + "/fake.jpg", "w").write("this is not an image")
open(sys.argv[1] + "/x.svg", "w").write("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>")
`, tmp]);
const hasGps = (buf) => buf.includes(Buffer.from("Exif")) || buf.includes(Buffer.from("SecretCameraMaker")) || buf.includes(Buffer.from("GPS"));

(async () => {
  const browser = await engine.launch();
  for (const v of [{ name: "iphone-390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { name: "desktop-1280", viewport: { width: 1280, height: 900 } }]) {
    const ctx = await browser.newContext({ ...v, acceptDownloads: true }), page = await ctx.newPage(), errs = [], external = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    const own = new URL(base).origin; // the museum itself may be local or the live https address
    page.on("request", (r) => { const u = r.url(); if (!u.startsWith(own) && !/^(data:|blob:)/.test(u)) external.push(u); });
    await page.route(/tile\.openstreetmap|raw\.githubusercontent|nominatim|panoramax|commons\.wikimedia/, (r) => r.abort());
    const status = () => page.locator("#mMsg").innerText();
    const dbCount = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open("cop-mine-photos", 1); r.onsuccess = () => { const q = r.result.transaction("photos").objectStore("photos").count(); q.onsuccess = () => { r.result.close(); res(q.result); }; }; r.onerror = () => res(-1); }));
    await page.goto(base + "#/mine", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#mForm");
    await page.fill('#mForm [name="title"]', "Mon exemplaire"); await page.locator('#mForm button[type="submit"]').click(); await page.waitForSelector(".cwlist li");
    await page.waitForSelector(".mpadd", { state: "attached" });
    check(`${v.name}: photo info states local storage, metadata removal and the backup advice`, /только в этом браузере/.test(await page.locator("#mPhotoInfo").innerText()) && /место съёмки/.test(await page.locator("#mPhotoInfo").innerText()) && /скачивайте копию/.test(await page.locator("#mPhotoInfo").innerText()));
    await page.setInputFiles(".mpadd", path.join(tmp, "gps.jpg"));
    try { await page.waitForSelector(".mph img", { timeout: 20000 }); } catch (e) { console.log("DIAG status:", await page.locator("#mMsg").innerText(), "| errors:", errs.join(" | ")); throw e; }
    await page.waitForFunction(() => { const i = document.querySelector(".mph img"); return i && i.complete && i.naturalWidth > 0; });
    const info = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open("cop-mine-photos", 1); r.onsuccess = () => { const q = r.result.transaction("photos").objectStore("photos").getAll(); q.onsuccess = async () => { const row = q.result[0]; const buf = new Uint8Array(row.buf); let s = ""; for (let i = 0; i < Math.min(buf.length, 4000); i++) s += String.fromCharCode(buf[i]); res({ n: q.result.length, type: row.type, w: row.w, h: row.h, size: row.buf.byteLength, exif: /Exif|SecretCameraMaker|GPS/.test(s) }); r.result.close(); }; }; }));
    check(`${v.name}: photo is stored locally as one JPEG, longest side 1600 px, camera and GPS metadata gone`, info.n === 1 && info.type === "image/jpeg" && Math.max(info.w, info.h) === 1600 && !info.exif && info.size < 900000, JSON.stringify(info));
    await page.reload({ waitUntil: "domcontentloaded" }); await page.waitForSelector(".mph img");
    check(`${v.name}: photo survives a reload`, (await page.locator(".mph img").count()) === 1);
    await page.setInputFiles(".mpadd", path.join(tmp, "fake.jpg")); await page.waitForFunction(() => /Нужен снимок|Не удалось/.test(document.getElementById("mMsg").textContent));
    check(`${v.name}: a text file posing as JPEG is refused with a message, nothing stored`, (await dbCount()) === 1 && /Не удалось прочитать|Нужен снимок/.test(await status()));
    await page.setInputFiles(".mpadd", path.join(tmp, "x.svg")); await page.waitForFunction(() => /Нужен снимок/.test(document.getElementById("mMsg").textContent));
    check(`${v.name}: SVG is refused (script-carrying format)`, (await dbCount()) === 1);
    await page.setInputFiles(".mpadd", { name: "huge.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(31e6) }); await page.waitForFunction(() => /больше 30/.test(document.getElementById("mMsg").textContent));
    check(`${v.name}: a file over 30 MB is refused before decoding`, (await dbCount()) === 1);
    for (let i = 0; i < 3; i++) { await page.setInputFiles(".mpadd", path.join(tmp, `c${i}.png`)); await page.waitForFunction((n) => document.querySelectorAll(".mph img").length === n, i + 2); }
    check(`${v.name}: per-item limit of 4 photos hides the add button`, (await page.locator(".mph img").count()) === 4 && (await page.locator(".mpadd").count()) === 0);
    if (shots) await page.screenshot({ path: `${shots}/${v.name}-mine-photos.png`, fullPage: true });
    // backup with photos
    const [dl] = await Promise.all([page.waitForEvent("download"), page.locator("#mExportP").click()]); const f = path.join(tmp, `${v.name}-backup.json`); await dl.saveAs(f);
    const raw = fs.readFileSync(f), exp = JSON.parse(raw.toString("utf8"));
    check(`${v.name}: backup with photos is v2, holds 4 JPEG/PNG data URLs without camera or GPS tags`, exp.v === 2 && exp.photos.length === 4 && exp.photos.every((p) => /^data:image\/(jpeg|png|webp);base64,/.test(p.data)) && !hasGps(Buffer.from(exp.photos.map((p) => Buffer.from(p.data.split(",")[1], "base64").subarray(0, 4000).toString("latin1")).join(""), "latin1")));
    await page.waitForFunction(() => /Последняя копия/.test(document.getElementById("mPhotoInfo").textContent));
    check(`${v.name}: the page tells when the last backup was made`, /Последняя копия: \d{4}-\d\d-\d\d/.test(await page.locator("#mPhotoInfo").innerText()));
    const [dl1] = await Promise.all([page.waitForEvent("download"), page.locator("#mExport").click()]); const f1 = path.join(tmp, `${v.name}-plain.json`); await dl1.saveAs(f1);
    check(`${v.name}: plain export stays v1 and carries no photo references`, JSON.parse(fs.readFileSync(f1, "utf8")).v === 1 && JSON.parse(fs.readFileSync(f1, "utf8")).items.every((x) => (x.photos || []).length === 0));
    // clear everything, restore from backup
    page.once("dialog", (d) => d.accept()); await page.locator("#mClear").click(); await page.waitForFunction(() => /Очищено/.test(document.getElementById("mMsg").textContent));
    check(`${v.name}: clearing removes the photos from the browser too`, (await dbCount()) === 0 && (await page.locator(".mph img").count()) === 0);
    await page.setInputFiles("#mImport", { name: "backup.json", mimeType: "application/json", buffer: raw });
    await page.waitForFunction(() => /Загружено|Файл не похож/.test(document.getElementById("mMsg").textContent));
    check(`${v.name}: restore acknowledges the backup and four photos`, /Загружено: новых 1.*фото 4/.test(await status()), await status());
    await page.waitForFunction(() => document.querySelectorAll(".mph img").length === 4);
    for (const image of await page.locator(".mph img").all()) {
      await image.scrollIntoViewIfNeeded();
      check(`${v.name}: restored photo decodes when scrolled into view`, await image.evaluate(img => img.decode().then(() => img.naturalWidth > 0, () => false)));
    }
    check(`${v.name}: restoring the backup brings all 4 photos back and they render`, (await dbCount()) === 4);
    // a plain v1 file must not wipe photo refs of an existing item
    await page.setInputFiles("#mImport", f1); await page.waitForFunction(() => /новых 0/.test(document.getElementById("mMsg").textContent));
    await page.waitForFunction(() => document.querySelectorAll(".mph img").length === 4);
    check(`${v.name}: importing the photo-less file keeps the existing photos`, (await page.locator(".mph img").count()) === 4);
    // hostile v2 file: svg data URL, bad base64, oversize, bad id, and a valid photo to prove partial acceptance
    const b64 = (f, mime) => `data:${mime};base64,` + fs.readFileSync(path.join(tmp, f)).toString("base64");
    const rowsOf = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open("cop-mine-photos", 1); r.onsuccess = () => { const q = r.result.transaction("photos").objectStore("photos").getAll(); q.onsuccess = async () => { const out = []; for (const x of q.result) { const buf = new Uint8Array(x.buf); let s = ""; for (let i = 0; i < Math.min(buf.length, 4000); i++) s += String.fromCharCode(buf[i]); out.push({ id: x.id, w: x.w, h: x.h, size: x.buf.byteLength, exif: /Exif|SecretCameraMaker|GPS/.test(s) }); } r.result.close(); res(out); }; }; }));
    const before = await rowsOf(), victim = before[0];
    const evil = { v: 2, kind: "city-on-paper-my-collection", items: [{ id: "evil1", title: "Evil", status: "have", photos: ["pevil0001", "pevil0002", "pevil0003", "pgood0001", "../x"] }],
      photos: [{ id: "pevil0001", data: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" }, { id: "pevil0002", data: "data:image/jpeg;base64,@@@not-base64@@@" }, { id: "pevil0003", data: "data:image/jpeg;base64," + "A".repeat(1_300_000) },
        { id: "pgood0001", w: 350, h: 250, data: b64("green.png", "image/png") }, { id: "../x", data: b64("green.png", "image/png") }] };
    const ef = path.join(tmp, `${v.name}-evil.json`); fs.writeFileSync(ef, JSON.stringify(evil));
    await page.setInputFiles("#mImport", ef); await page.waitForFunction(() => /новых 1.*фото 1.*отклонено 3/.test(document.getElementById("mMsg").textContent));
    check(`${v.name}: hostile backup — SVG, bad base64, oversize and bad ids are rejected, the one valid photo is kept`, (await dbCount()) === 5, await status());
    // D3: a file whose photo id equals an existing id must not overwrite that photo
    const clash = { v: 2, kind: "city-on-paper-my-collection", items: [{ id: "evil2", title: "Clash", status: "have", photos: [victim.id] }], photos: [{ id: victim.id, w: 1, h: 1, data: b64("green.png", "image/png") }] };
    const cf = path.join(tmp, `${v.name}-clash.json`); fs.writeFileSync(cf, JSON.stringify(clash));
    await page.setInputFiles("#mImport", cf); await page.waitForFunction(() => /новых 1/.test(document.getElementById("mMsg").textContent) && /Clash/.test(document.body.innerText));
    const after = await rowsOf(), v2 = after.find((r) => r.id === victim.id);
    check(`${v.name}: an imported photo never overwrites an existing one (same id in the file)`, v2 && v2.w === victim.w && v2.size === victim.size, JSON.stringify({ victim, v2 }));
    // D1: imported photos are re-encoded: camera and GPS metadata do not survive an import
    const ex = { v: 2, kind: "city-on-paper-my-collection", items: [{ id: "evil3", title: "Exif", status: "have", photos: ["pexif0001"] }], photos: [{ id: "pexif0001", w: 3000, h: 2000, data: b64("gps.jpg", "image/jpeg").slice(0, 1_190_000) }] };
    const gj = fs.readFileSync(path.join(tmp, "gps.jpg")); if (gj.length * 1.34 < 1_190_000) { fs.writeFileSync(path.join(tmp, "ex.json"), JSON.stringify({ ...ex, photos: [{ ...ex.photos[0], data: b64("gps.jpg", "image/jpeg") }] }));
      await page.setInputFiles("#mImport", path.join(tmp, "ex.json")); await page.waitForFunction(() => /Exif/.test(document.body.innerText));
      check(`${v.name}: imported photos are re-encoded, camera and GPS metadata are dropped`, (await rowsOf()).every((r) => !r.exif)); }
    // D2: photos no item points at are never stored (no orphans filling the cap)
    const orphans = { v: 2, kind: "city-on-paper-my-collection", items: [], photos: Array.from({ length: 20 }, (_, i) => ({ id: "porph" + String(i).padStart(4, "0"), data: b64("green.png", "image/png") })) };
    const before2 = (await dbCount()); fs.writeFileSync(path.join(tmp, "orph.json"), JSON.stringify(orphans));
    await page.setInputFiles("#mImport", path.join(tmp, "orph.json")); await page.waitForFunction(() => /Загружено: новых 0/.test(document.getElementById("mMsg").textContent));
    check(`${v.name}: unreferenced photos in a backup are not stored (no orphan blobs)`, (await dbCount()) === before2);
    // removing a photo and an item cleans storage
    await page.locator(".mpdel").first().click(); await page.waitForFunction(() => /Фото убрано/.test(document.getElementById("mMsg").textContent));
    check(`${v.name}: «Убрать фото» deletes the blob`, (await dbCount()) === before2 - 1);
    while ((await page.locator(".mdel").count()) > 0) { const n = await page.locator(".mdel").count(); await page.locator(".mdel").first().click(); await page.waitForFunction((n) => document.querySelectorAll(".mdel").length === n - 1, n); }
    check(`${v.name}: removing the entries deletes their photos`, (await dbCount()) === 0);
    check(`${v.name}: nothing went over the network`, external.length === 0, external.slice(0, 3).join(","));
    check(`${v.name}: no page errors`, errs.length === 0, errs.join(" | "));
    await ctx.close();
  }
  // storage unavailable: the text collection still works and the page says why photos are off
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage();
  await page.addInitScript(() => { Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true }); });
  const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
  await page.goto(base + "#/mine", { waitUntil: "domcontentloaded" }); await page.waitForSelector("#mForm");
  await page.fill('#mForm [name="title"]', "Sans photos"); await page.locator('#mForm button[type="submit"]').click(); await page.waitForSelector(".cwlist li");
  await page.waitForFunction(() => /Фото листов недоступны/.test(document.getElementById("mPhotoInfo").textContent));
  check("no IndexedDB: text collection works, photos are switched off with an honest message, no add button", (await page.locator(".mpadd").count()) === 0 && (await page.locator(".cwlist li").count()) === 1 && errs.length === 0, errs.join("|"));
  await ctx.close();
  await browser.close();
  console.log(bad ? `\n${bad} FAILED` : "\nall passed");
  process.exit(bad ? 1 : 0);
})();
