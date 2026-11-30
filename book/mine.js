/* «Моя коллекция»: the visitor's own Benoist lithographs. Everything stays in this browser (localStorage) and moves only by the visitor's own
 * export/import file. No prices, no authenticity or value claims, nothing is sent anywhere. Matching to our register is a suggestion to confirm. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const KEY = "cop:mine:v1", MAX = 2000, BACKUP_KEY = "cop:mine:backup-at";
  const PID = /^p[a-z0-9]{6,24}$/, MAXP_ITEM = 4, MAXP = 60, MAXSIDE = 1600, MAXRAW = 30e6, MAXB64 = 1_200_000, MAXIMPORT = 70e6;
  const DURL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  const STATES = ["не знаю", "до подписи", "с подписью", "раскрашен вручную", "другое"];
  const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); return d && d.v === 1 && Array.isArray(d.items) ? d : { v: 1, items: [] }; } catch (e) { return { v: 1, items: [] }; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } };
  const uid = () => "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zа-я0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const toks = (s) => new Set(norm(s).split(" ").filter((x) => x.length > 2 && !/^(les|des|the|vue|vues|views|view|paris|dans|sur)$/.test(x)));
  const jac = (a, b) => { const A = toks(a), C = toks(b); if (!A.size || !C.size) return 0; let n = 0; A.forEach((x) => { if (C.has(x)) n++; }); return n / (A.size + C.size - n); };
  const clean = (x) => ({ id: String(x.id || uid()).slice(0, 40), fund: x.fund ? String(x.fund).slice(0, 80) : null, title: String(x.title || "").slice(0, 200), series: String(x.series || "").slice(0, 120), plate: String(x.plate || "").slice(0, 20),
    inscription: String(x.inscription || "").slice(0, 300), publisher: String(x.publisher || "").slice(0, 160), state: STATES.includes(x.state) ? x.state : "не знаю", h: Number(x.h) > 0 && Number(x.h) < 2000 ? Number(x.h) : null, w: Number(x.w) > 0 && Number(x.w) < 2000 ? Number(x.w) : null,
    note: String(x.note || "").slice(0, 600), photos: Array.isArray(x.photos) ? x.photos.filter((i) => PID.test(i)).slice(0, MAXP_ITEM) : [], status: x.status === "want" ? "want" : "have", added: Number(x.added) || Date.now(), updated: Number(x.updated) || Date.now() });

  /* Photos of the visitor's own prints: IndexedDB in this browser only. Re-encoded through a canvas (drops EXIF/GPS), longest side 1600 px, JPEG. */
  const idb = () => new Promise((res, rej) => { if (!window.indexedDB) return rej(new Error("no-idb")); let r; try { r = indexedDB.open("cop-mine-photos", 1); } catch (e) { return rej(e); }
    r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error("idb")); });
  const tx = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction("photos", mode); let out; const rq = fn(t.objectStore("photos")); if (rq) rq.onsuccess = () => { out = rq.result; };
    t.oncomplete = () => { db.close(); res(out); }; t.onerror = t.onabort = () => { db.close(); rej(t.error || new Error("tx")); }; }); };
  const pAll = () => tx("readonly", (s) => s.getAll()), pPut = (r) => tx("readwrite", (s) => s.put(r)), pDel = (id) => tx("readwrite", (s) => s.delete(id)), pClear = () => tx("readwrite", (s) => s.clear());
  const pid = () => "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const decode = async (blob) => { try { return await createImageBitmap(blob, { imageOrientation: "from-image" }); } catch (e) { /* older engines: plain decode */ }
    const u = URL.createObjectURL(blob); try { return await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("decode")); im.src = u; }); } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); } };
  async function normalize(file) {
    if (file.size > MAXRAW) throw new Error("Файл больше 30 МБ.");
    if (file.type && !/^image\/(jpeg|png|webp)$/i.test(file.type)) throw new Error("Нужен снимок JPEG, PNG или WebP (HEIC не поддерживается: снимите в «Наиболее совместимом» формате или экспортируйте в JPEG).");
    let bmp; try { bmp = await decode(file); } catch (e) { throw new Error("Не удалось прочитать изображение."); }
    const sw = bmp.width || bmp.naturalWidth, sh = bmp.height || bmp.naturalHeight; if (!sw || !sh) throw new Error("Пустое изображение.");
    const k = Math.min(1, MAXSIDE / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (!g) throw new Error("Браузер не может обработать снимок.");
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h); if (bmp.close) bmp.close();
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82)); if (!blob) throw new Error("Не удалось сохранить снимок.");
    return { blob, w, h };
  }
  const toUrl = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(blob); });
  const fromUrl = (u) => { const m = DURL.exec(u); if (!m) return null; const bin = atob(u.slice(u.indexOf(",") + 1)), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: "image/" + m[1] }); };
  const digest = async (blob) => { try { const b = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); } catch (e) { return ""; } };
  // rows hold an ArrayBuffer + type, not a Blob: Safari (notably in private windows) is unreliable at persisting Blobs in IndexedDB
  const toRow = async (blob) => ({ buf: await blob.arrayBuffer(), type: blob.type || "image/jpeg" });
  const blobOf = (r) => r.blob || new Blob([r.buf], { type: r.type || "image/jpeg" });
  const fmtMB = (n) => (n / 1048576).toFixed(n > 10485760 ? 0 : 1) + " МБ";
  const markBackup = () => { try { localStorage.setItem(BACKUP_KEY, new Date().toISOString().slice(0, 10)); } catch (e) { /* ignore */ } };
  const lastBackup = () => { try { return localStorage.getItem(BACKUP_KEY) || ""; } catch (e) { return ""; } };
  B.minePhotos = { normalize, fromUrl, toUrl, all: pAll, available: () => idb().then((db) => { db.close(); return true; }, () => false) };

  const saveBlob = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  B.mineToggle = (fundId, title) => { const d = load(), it = d.items.find((x) => x.fund === fundId); return `<p class="mine-row"><button type="button" class="btn ghost mine-btn" data-fund="${E(fundId)}" data-title="${E(title || "")}" data-st="have" aria-pressed="${Boolean(it && it.status === "have")}">Есть у меня</button><button type="button" class="btn ghost mine-btn" data-fund="${E(fundId)}" data-title="${E(title || "")}" data-st="want" aria-pressed="${Boolean(it && it.status === "want")}">Ищу</button><a href="#/mine">Моя коллекция →</a></p><p class="small">Отметка хранится только в этом браузере.</p>`; };
  B.mineWire = () => document.querySelectorAll(".mine-btn").forEach((b) => b.addEventListener("click", () => {
    const d = load(), f = b.dataset.fund, st = b.dataset.st; let it = d.items.find((x) => x.fund === f);
    if (it && it.status === st) d.items = d.items.filter((x) => x !== it); else if (it) { it.status = st; it.updated = Date.now(); } else d.items.push(clean({ fund: f, status: st, title: b.dataset.title || f }));
    save(d); document.querySelectorAll(".mine-btn").forEach((x) => { const i2 = d.items.find((y) => y.fund === f); x.setAttribute("aria-pressed", String(Boolean(i2 && i2.status === x.dataset.st))); });
  }));

  B.mineSpecimens = () => load().items.filter(item => item?.status === "have" && item.id)
    .map(({ id, title }) => ({ id, title }));

  B.mineCatalogueEntries = ids => {
    const keys = new Set(ids);
    return load().items.filter(item => keys.has(item?.fund));
  };

  async function view() {
    B.setTitle("Моя коллекция"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Листы Бенуа", href: "#/benoist" }, { t: "Моя коллекция" }]);
    const hash = location.hash;
    let g; try { g = await B.loadGallery(); } catch (e) { if (hash === location.hash) B.notFound(); return; }
    if (hash !== location.hash) return;
    const fundList = g.works.filter((w) => w.set === "benoist");
    const photoPass = async (d) => {
      const info = document.getElementById("mPhotoInfo"), exp = document.getElementById("mExportP");
      if (!info) return;
      if (!(await B.minePhotos.available())) { info.hidden = false; info.textContent = "Фото листов недоступны: этот браузер не даёт сохранять данные сайта (приватный режим?). Описания листов работают."; return; }
      let rows = []; try { rows = await pAll(); } catch (e) { /* ignore */ }
      let est = ""; try { if (navigator.storage && navigator.storage.estimate) { const q = await navigator.storage.estimate(); est = ` Занято сайтом: ${fmtMB(q.usage || 0)} из ~${fmtMB(q.quota || 0)}.`; } } catch (e) { /* ignore */ }
      if (!info.isConnected || !exp.isConnected) return;
      (window.__mineUrls || []).forEach((u) => URL.revokeObjectURL(u)); const byId = new Map(rows.map((r) => [r.id, r])), urls = window.__mineUrls = [];
      const last = lastBackup();
      info.hidden = false;
      info.textContent = `Фото вашего экземпляра хранятся только в этом браузере и никуда не отправляются. Метаданные снимка, включая место съёмки, удаляются при сохранении. Лимит: ${MAXP_ITEM} фото на лист, ${MAXP} всего.${est} ${last ? "Последняя копия: " + last + "." : d.items.length ? "Копию вы ещё не скачивали." : ""} Safari может очистить данные сайта при долгом неиспользовании, поэтому скачивайте копию с фото.`;
      exp.hidden = rows.length === 0;
      document.querySelectorAll(".mphotos").forEach((box) => {
        const it = d.items.find((x) => x.id === box.dataset.item); if (!it) return; box.hidden = false;
        const mine = (it.photos || []).filter((i) => byId.has(i));
        box.innerHTML = mine.map((i) => `<figure class="mph"><img data-p="${E(i)}" alt="Фото вашего экземпляра: ${E(it.title)}" width="96" loading="lazy"><button class="btn ghost mpdel" type="button" data-id="${E(it.id)}" data-p="${E(i)}">Убрать фото</button></figure>`).join("")
          + (mine.length < MAXP_ITEM && rows.length < MAXP ? `<label class="btn ghost mpadd-l">Добавить фото<input type="file" class="mpadd" data-id="${E(it.id)}" accept="image/jpeg,image/png,image/webp" hidden></label>` : "");
        box.querySelectorAll("img[data-p]").forEach((im) => { const r = byId.get(im.dataset.p); if (r) { const u = URL.createObjectURL(blobOf(r)); urls.push(u); im.src = u; } });
        box.querySelectorAll(".mpdel").forEach((b) => b.addEventListener("click", async () => { const d2 = load(), x = d2.items.find((y) => y.id === b.dataset.id); if (x) { x.photos = (x.photos || []).filter((i) => i !== b.dataset.p); x.updated = Date.now(); save(d2); } await pDel(b.dataset.p).catch(() => {}); draw("Фото убрано."); }));
        box.querySelectorAll(".mpadd").forEach((inp) => inp.addEventListener("change", async () => {
          const file = inp.files[0]; inp.value = ""; if (!file) return;
          try { const { blob, w, h } = await normalize(file), id = pid(); await pPut({ id, ...(await toRow(blob)), w, h, hash: await digest(blob), added: Date.now() });
            try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* ignore */ }
            const d2 = load(), x = d2.items.find((y) => y.id === inp.dataset.id); if (x) { x.photos = [...(x.photos || []), id].slice(0, MAXP_ITEM); x.updated = Date.now(); save(d2); } draw("Фото сохранено в этом браузере. Скачайте копию с фото, чтобы не потерять."); }
          catch (err) { draw(err && err.message && !/^(no-idb|idb|tx)$/.test(err.message) ? err.message : "Не удалось сохранить фото: нет места или браузер запрещает хранение."); }
        }));
      });
      window.addEventListener("hashchange", () => urls.forEach((u) => URL.revokeObjectURL(u)), { once: true });
    };
    const draw = (msg) => {
      const d = load(), have = d.items.filter((x) => x.status === "have"), want = d.items.filter((x) => x.status === "want");
      const linked = (x) => (x.fund ? g.by.get(x.fund) : null);
      const jersey = fundList.filter((w) => /Île de Jersey/i.test(w.to)), jHave = jersey.filter((w) => have.some((x) => x.fund === w.id)).length;
      B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Личное</p><h1>Моя коллекция</h1><p class="lede">Ваши листы Бенуа и список желаемого. Всё хранится только в этом браузере и никуда не отправляется. Мы не определяем подлинность и не оцениваем стоимость.</p></section>
        <p class="small" role="status" id="mMsg">${E(msg || "")}</p><p class="small" id="mPhotoInfo" hidden></p>
        <dl class="stats"><div><dt>Есть у вас</dt><dd>${have.length}</dd></div><div><dt>Ищете</dt><dd>${want.length}</dd></div><div><dt>Альбом Джерси</dt><dd>${jHave} из ${jersey.length}</dd></div><div><dt>Остальные серии</dt><dd>состав неизвестен</dd></div></dl>
        <p class="btn-row"><a class="btn ghost" href="#/raisonne">Научный каталог</a><a class="btn ghost" href="#/collector">Исследовать литографию</a><button class="btn" id="mExport" type="button">Скачать файл коллекции</button><button class="btn ghost" id="mExportP" type="button" hidden>Скачать копию с фото</button><label class="btn ghost" for="mImport">Загрузить файл</label><input type="file" id="mImport" accept="application/json,.json" hidden><button class="btn ghost" id="mClear" type="button">Очистить</button></p>
        <h2>Добавить свой лист</h2>
        <form id="mForm" class="mform"><label>Название на листе<input name="title" required maxlength="200"></label><label>Серия<input name="series" maxlength="120"></label><label>Номер планши<input name="plate" maxlength="20" inputmode="numeric"></label><label>Надпись на листе<input name="inscription" maxlength="300"></label><label>Издатель или печатник по подписи<input name="publisher" maxlength="160"></label>
          <label>Состояние оттиска (как видите вы)<select name="state">${STATES.map((s) => `<option>${E(s)}</option>`).join("")}</select></label><label>Высота, мм<input name="h" inputmode="decimal"></label><label>Ширина, мм<input name="w" inputmode="decimal"></label><label>Заметка<textarea name="note" maxlength="600" rows="2"></textarea></label>
          <button class="btn" type="submit">Добавить</button><p class="small">Различия состояний вы описываете сами: это ваше наблюдение, а не вывод архива.</p></form>
        <h2>Ваши листы</h2>${d.items.length ? `<ul class="cwlist">${d.items.map((x) => { const w = linked(x); const sugg = !x.fund ? fundList.map((f) => ({ f, s: Math.max(jac(x.title, f.to), jac(x.title, f.t)) })).filter((o) => o.s >= 0.5).sort((a, b) => b.s - a.s).slice(0, 2) : [];
          return `<li class="cw">${w ? `<a class="th" href="${E(w.link || "#/art/" + w.id)}"><img src="${E(w.th)}" alt="" width="96" loading="lazy"></a>` : '<span class="th none" aria-hidden="true">нет</span>'}<div><b>${w ? E(B.cut(w.t, 60)) : /^lib:[a-z0-9-]+:[a-z0-9-]+$/.test(x.fund || "") ? `<a href="#/library/${E(x.fund.split(":")[1])}/${E(x.fund.split(":")[2])}">${E(x.title)}</a>` : E(x.title)}</b> <span class="sub">${x.status === "want" ? "ищу" : "есть"}${x.series ? " · " + E(x.series) : ""}${x.plate ? " № " + E(x.plate) : ""} · ${E(x.state)}${x.h ? " · " + x.h + "×" + x.w + " мм" : ""}</span>${x.note ? `<span class="sub">${E(x.note)}</span>` : ""}
            ${x.fund ? `<p class="small"><a href="${E(B.catalogueReference(x.fund))}">Сверить с научным каталогом</a></p>` : ""}
            ${x.status === "have" ? `<p class="small"><a href="#/collector/${encodeURIComponent(x.id)}">Исследовать этот экземпляр</a></p>` : ""}
            ${sugg.map((o) => `<span class="sub">Возможное совпадение в нашем реестре: <a href="#/art/${E(o.f.id)}">${E(B.cut(o.f.t, 50))}</a> (сходство ${Math.round(o.s * 100)} %). <button class="btn ghost mlink" data-id="${E(x.id)}" data-f="${E(o.f.id)}" type="button">Это тот же лист</button></span>`).join("")}<div class="mphotos" data-item="${E(x.id)}" hidden></div><button class="btn ghost mdel" data-id="${E(x.id)}" type="button">Убрать</button></div></li>`; }).join("")}</ul>` : '<p class="small">Пока пусто. Отметьте «Есть у меня» на странице любого листа или добавьте свой лист выше.</p>'}
        ${B.dock({ href: "#/benoist", t: "Листы Бенуа", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
      document.getElementById("mForm").addEventListener("submit", (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const d2 = load(); if (d2.items.length >= MAX) return draw("Предел записей достигнут."); d2.items.push(clean({ ...f, h: f.h.replace(",", "."), w: f.w.replace(",", "."), status: "have" })); save(d2); draw("Добавлено."); });
      document.querySelectorAll(".mdel").forEach((b) => b.addEventListener("click", async () => { const d2 = load(), gone = d2.items.find((x) => x.id === b.dataset.id); d2.items = d2.items.filter((x) => x.id !== b.dataset.id); save(d2); if (gone) for (const i of gone.photos || []) await pDel(i).catch(() => {}); draw("Убрано."); }));
      document.querySelectorAll(".mlink").forEach((b) => b.addEventListener("click", () => { const d2 = load(), it = d2.items.find((x) => x.id === b.dataset.id); if (it) { it.fund = b.dataset.f; it.updated = Date.now(); save(d2); } draw("Связано по вашему подтверждению."); }));
      document.getElementById("mClear").addEventListener("click", () => { if (confirm("Удалить всю вашу коллекцию и фото из этого браузера? Скачанные файлы это не затронет.")) { save({ v: 1, items: [] }); pClear().then(() => draw("Очищено."), () => draw("Описания удалены, но фото стереть не удалось: очистите данные сайта в настройках браузера.")); } });
      document.getElementById("mExport").addEventListener("click", () => { const blob = new Blob([JSON.stringify({ v: 1, kind: "city-on-paper-my-collection", exported: new Date().toISOString().slice(0, 10), items: load().items.map((x) => ({ ...x, photos: [] })) }, null, 1)], { type: "application/json" }); saveBlob(blob, `moya-kollekciya-${new Date().toISOString().slice(0, 10)}.json`); markBackup(); draw("Файл коллекции скачан (без фото)."); });
      document.getElementById("mExportP").addEventListener("click", async () => { try { const d2 = load(), rows = (await pAll()).filter((r) => d2.items.some((x) => (x.photos || []).includes(r.id))), photos = [];
          for (const r of rows) photos.push({ id: r.id, w: r.w, h: r.h, data: await toUrl(blobOf(r)) });
          saveBlob(new Blob([JSON.stringify({ v: 2, kind: "city-on-paper-my-collection", exported: new Date().toISOString().slice(0, 10), items: d2.items, photos })], { type: "application/json" }), `moya-kollekciya-s-foto-${new Date().toISOString().slice(0, 10)}.json`); markBackup(); draw(`Копия с фото скачана: ${photos.length} фото.`); } catch (err) { draw("Не удалось собрать копию с фото."); } });
      document.getElementById("mImport").addEventListener("change", async (e) => {
        const f = e.target.files[0]; if (!f) return; if (f.size > MAXIMPORT) return draw("Файл слишком большой.");
        try { const j = JSON.parse(await f.text()); if (!j || ![1, 2].includes(j.v) || !Array.isArray(j.items)) throw new Error("format"); const d2 = load(); let add = 0, upd = 0, ph = 0, badPh = 0;
          const byId = new Map(); if (j.v === 2 && Array.isArray(j.photos)) for (const r of j.photos.slice(0, MAXP)) if (r && PID.test(r.id) && typeof r.data === "string" && r.data.length <= MAXB64) byId.set(r.id, r.data);
          let rows = []; try { rows = await pAll(); } catch (er) { rows = []; }
          const remap = new Map(), want = [];
          for (const raw of j.items.slice(0, MAX)) { if (raw && typeof raw === "object") for (const id of clean(raw).photos) { if (!byId.has(id)) badPh++; else if (!want.includes(id)) want.push(id); } }
          for (const old of want) {  // only photos an imported item points at; always re-encoded (drops metadata) and stored under a new id (never overwrites)
            try { const blob = fromUrl(byId.get(old)); if (!blob) { badPh++; continue; } const n = await normalize(blob), hash = await digest(n.blob), same = rows.find((r) => r.hash && r.hash === hash);
              if (same) { remap.set(old, same.id); continue; } if (rows.length >= MAXP) { badPh++; continue; }
              const rec = { id: pid(), ...(await toRow(n.blob)), w: n.w, h: n.h, hash, added: Date.now() }; await pPut(rec); rows.push(rec); remap.set(old, rec.id); ph++; } catch (er) { badPh++; }
          }
          for (const raw of j.items.slice(0, MAX)) { if (!raw || typeof raw !== "object") continue; const x = clean(raw), cur = d2.items.find((y) => y.id === x.id), pics = x.photos.map((i) => remap.get(i)).filter(Boolean);
            if (!cur) { if (d2.items.length < MAX) { x.photos = pics; d2.items.push(x); add++; } } else { if (x.updated > cur.updated) { const keep = cur.photos || []; Object.assign(cur, x); cur.photos = keep; upd++; } cur.photos = [...new Set([...(cur.photos || []), ...pics])].slice(0, MAXP_ITEM); } }
          const used = new Set(d2.items.flatMap((x) => x.photos || [])); for (const r of rows) if (!used.has(r.id)) await pDel(r.id).catch(() => {});  // no orphan blobs
          save(d2); draw(`Загружено: новых ${add}, обновлено ${upd}${j.v === 2 ? `, фото ${ph}${badPh ? `, отклонено ${badPh}` : ""}` : ""}.`); } catch (err) { draw("Файл не похож на файл коллекции этого музея."); }
      });
      photoPass(d);
    };
    draw();
  }
  B.routes.mine = view;
})();
