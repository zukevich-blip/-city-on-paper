/* «Моя коллекция»: the visitor's own Benoist lithographs. Everything stays in this browser (localStorage) and moves only by the visitor's own
 * export/import file. No prices, no authenticity or value claims, nothing is sent anywhere. Matching to our register is a suggestion to confirm. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const KEY = "cop:mine:v1", MAX = 2000;
  const STATES = ["не знаю", "до подписи", "с подписью", "раскрашен вручную", "другое"];
  const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); return d && d.v === 1 && Array.isArray(d.items) ? d : { v: 1, items: [] }; } catch (e) { return { v: 1, items: [] }; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } };
  const uid = () => "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zа-я0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const toks = (s) => new Set(norm(s).split(" ").filter((x) => x.length > 2 && !/^(les|des|the|vue|vues|views|view|paris|dans|sur)$/.test(x)));
  const jac = (a, b) => { const A = toks(a), C = toks(b); if (!A.size || !C.size) return 0; let n = 0; A.forEach((x) => { if (C.has(x)) n++; }); return n / (A.size + C.size - n); };
  const clean = (x) => ({ id: String(x.id || uid()).slice(0, 40), fund: x.fund ? String(x.fund).slice(0, 80) : null, title: String(x.title || "").slice(0, 200), series: String(x.series || "").slice(0, 120), plate: String(x.plate || "").slice(0, 20),
    inscription: String(x.inscription || "").slice(0, 300), publisher: String(x.publisher || "").slice(0, 160), state: STATES.includes(x.state) ? x.state : "не знаю", h: Number(x.h) > 0 && Number(x.h) < 2000 ? Number(x.h) : null, w: Number(x.w) > 0 && Number(x.w) < 2000 ? Number(x.w) : null,
    note: String(x.note || "").slice(0, 600), status: x.status === "want" ? "want" : "have", added: Number(x.added) || Date.now(), updated: Number(x.updated) || Date.now() });

  B.mineToggle = (fundId) => { const d = load(), it = d.items.find((x) => x.fund === fundId); return `<p class="mine-row"><button type="button" class="btn ghost mine-btn" data-fund="${E(fundId)}" data-st="have" aria-pressed="${Boolean(it && it.status === "have")}">Есть у меня</button><button type="button" class="btn ghost mine-btn" data-fund="${E(fundId)}" data-st="want" aria-pressed="${Boolean(it && it.status === "want")}">Ищу</button><a href="#/mine">Моя коллекция →</a></p><p class="small">Отметка хранится только в этом браузере.</p>`; };
  B.mineWire = () => document.querySelectorAll(".mine-btn").forEach((b) => b.addEventListener("click", () => {
    const d = load(), f = b.dataset.fund, st = b.dataset.st; let it = d.items.find((x) => x.fund === f);
    if (it && it.status === st) d.items = d.items.filter((x) => x !== it); else if (it) { it.status = st; it.updated = Date.now(); } else d.items.push(clean({ fund: f, status: st, title: f }));
    save(d); document.querySelectorAll(".mine-btn").forEach((x) => { const i2 = d.items.find((y) => y.fund === f); x.setAttribute("aria-pressed", String(Boolean(i2 && i2.status === x.dataset.st))); });
  }));

  async function view() {
    B.setTitle("Моя коллекция"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Листы Бенуа", href: "#/benoist" }, { t: "Моя коллекция" }]);
    const hash = location.hash;
    let g; try { g = await B.loadGallery(); } catch (e) { if (hash === location.hash) B.notFound(); return; }
    if (hash !== location.hash) return;
    const fundList = g.works.filter((w) => w.set === "benoist");
    const draw = (msg) => {
      const d = load(), have = d.items.filter((x) => x.status === "have"), want = d.items.filter((x) => x.status === "want");
      const linked = (x) => (x.fund ? g.by.get(x.fund) : null);
      const jersey = fundList.filter((w) => /Île de Jersey/i.test(w.to)), jHave = jersey.filter((w) => have.some((x) => x.fund === w.id)).length;
      B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Личное</p><h1>Моя коллекция</h1><p class="lede">Ваши листы Бенуа и список желаемого. Всё хранится только в этом браузере и никуда не отправляется. Мы не определяем подлинность и не оцениваем стоимость.</p></section>
        <p class="small" role="status">${E(msg || "")}</p>
        <dl class="stats"><div><dt>Есть у вас</dt><dd>${have.length}</dd></div><div><dt>Ищете</dt><dd>${want.length}</dd></div><div><dt>Альбом Джерси</dt><dd>${jHave} из ${jersey.length}</dd></div><div><dt>Остальные серии</dt><dd>состав неизвестен</dd></div></dl>
        <p class="btn-row"><button class="btn" id="mExport" type="button">Скачать файл коллекции</button><label class="btn ghost" for="mImport">Загрузить файл</label><input type="file" id="mImport" accept="application/json,.json" hidden><button class="btn ghost" id="mClear" type="button">Очистить</button></p>
        <h2>Добавить свой лист</h2>
        <form id="mForm" class="mform"><label>Название на листе<input name="title" required maxlength="200"></label><label>Серия<input name="series" maxlength="120"></label><label>Номер планши<input name="plate" maxlength="20" inputmode="numeric"></label><label>Надпись на листе<input name="inscription" maxlength="300"></label><label>Издатель или печатник по подписи<input name="publisher" maxlength="160"></label>
          <label>Состояние оттиска (как видите вы)<select name="state">${STATES.map((s) => `<option>${E(s)}</option>`).join("")}</select></label><label>Высота, мм<input name="h" inputmode="decimal"></label><label>Ширина, мм<input name="w" inputmode="decimal"></label><label>Заметка<textarea name="note" maxlength="600" rows="2"></textarea></label>
          <button class="btn" type="submit">Добавить</button><p class="small">Различия состояний вы описываете сами: это ваше наблюдение, а не вывод архива.</p></form>
        <h2>Ваши листы</h2>${d.items.length ? `<ul class="cwlist">${d.items.map((x) => { const w = linked(x); const sugg = !x.fund ? fundList.map((f) => ({ f, s: Math.max(jac(x.title, f.to), jac(x.title, f.t)) })).filter((o) => o.s >= 0.5).sort((a, b) => b.s - a.s).slice(0, 2) : [];
          return `<li class="cw">${w ? `<a class="th" href="${E(w.link || "#/art/" + w.id)}"><img src="${E(w.th)}" alt="" width="96" loading="lazy"></a>` : '<span class="th none" aria-hidden="true">нет</span>'}<div><b>${E(w ? B.cut(w.t, 60) : x.title)}</b> <span class="sub">${x.status === "want" ? "ищу" : "есть"}${x.series ? " · " + E(x.series) : ""}${x.plate ? " № " + E(x.plate) : ""} · ${E(x.state)}${x.h ? " · " + x.h + "×" + x.w + " мм" : ""}</span>${x.note ? `<span class="sub">${E(x.note)}</span>` : ""}
            ${sugg.map((o) => `<span class="sub">Возможное совпадение в нашем реестре: <a href="#/art/${E(o.f.id)}">${E(B.cut(o.f.t, 50))}</a> (сходство ${Math.round(o.s * 100)} %). <button class="btn ghost mlink" data-id="${E(x.id)}" data-f="${E(o.f.id)}" type="button">Это тот же лист</button></span>`).join("")}<button class="btn ghost mdel" data-id="${E(x.id)}" type="button">Убрать</button></div></li>`; }).join("")}</ul>` : '<p class="small">Пока пусто. Отметьте «Есть у меня» на странице любого листа или добавьте свой лист выше.</p>'}
        ${B.dock({ href: "#/benoist", t: "Листы Бенуа", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
      document.getElementById("mForm").addEventListener("submit", (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const d2 = load(); if (d2.items.length >= MAX) return draw("Предел записей достигнут."); d2.items.push(clean({ ...f, h: f.h.replace(",", "."), w: f.w.replace(",", "."), status: "have" })); save(d2); draw("Добавлено."); });
      document.querySelectorAll(".mdel").forEach((b) => b.addEventListener("click", () => { const d2 = load(); d2.items = d2.items.filter((x) => x.id !== b.dataset.id); save(d2); draw("Убрано."); }));
      document.querySelectorAll(".mlink").forEach((b) => b.addEventListener("click", () => { const d2 = load(), it = d2.items.find((x) => x.id === b.dataset.id); if (it) { it.fund = b.dataset.f; it.updated = Date.now(); save(d2); } draw("Связано по вашему подтверждению."); }));
      document.getElementById("mClear").addEventListener("click", () => { if (confirm("Удалить всю вашу коллекцию из этого браузера?")) { save({ v: 1, items: [] }); draw("Очищено."); } });
      document.getElementById("mExport").addEventListener("click", () => { const blob = new Blob([JSON.stringify({ v: 1, kind: "city-on-paper-my-collection", exported: new Date().toISOString().slice(0, 10), items: load().items }, null, 1)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `moya-kollekciya-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
      document.getElementById("mImport").addEventListener("change", async (e) => {
        const f = e.target.files[0]; if (!f) return; if (f.size > 2_000_000) return draw("Файл слишком большой.");
        try { const j = JSON.parse(await f.text()); if (!j || j.v !== 1 || !Array.isArray(j.items)) throw new Error("format"); const d2 = load(); let add = 0, upd = 0;
          for (const raw of j.items.slice(0, MAX)) { if (!raw || typeof raw !== "object") continue; const x = clean(raw), cur = d2.items.find((y) => y.id === x.id); if (!cur) { if (d2.items.length < MAX) { d2.items.push(x); add++; } } else if (x.updated > cur.updated) { Object.assign(cur, x); upd++; } }
          save(d2); draw(`Загружено: новых ${add}, обновлено ${upd}.`); } catch (err) { draw("Файл не похож на файл коллекции этого музея."); }
      });
    };
    draw();
  }
  B.routes.mine = view;
})();
