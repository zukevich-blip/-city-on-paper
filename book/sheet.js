/* Sheet page parts: the lithograph viewer («световой стол»), the wall label that keeps COPY / WORK / EDITION / STATE apart, and the five-step path.
 * Nothing here invents data: an unknown field is shown as unknown. Size, state and edition appear only with their own source (sheet-model.json). */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  const E = (s) => B.esc(s);
  let M = null, disposeViewer = null;
  B.sheetViewerUnmount = () => disposeViewer?.();
  const model = () => M || (M = fetch("sheet-model.json").then((r) => r.json()).then((d) => d.works).catch(() => ({})));
  const STEPS = [["list", "Лист"], ["stand", "Точка стояния"], ["then", "Тогда и сейчас"], ["around", "Вокруг"], ["inside", "Внутри"]];
  const BASIS = { sheet: "лист целиком", work: "произведение, «Œuvre» музея: изображение или лист не уточнены", image: "изображение (в рамке, «trait carré»)", plate: "оттиск с доски", mount: "музейный монтаж, подложка" };
  const mm = (m) => `${m.height_mm} × ${m.width_mm} мм (${BASIS[m.basis] || "что измерено, не указано"}, <a href="${E(B.safe(m.source_url))}" target="_blank" rel="noopener">${E(m.source_name)} ↗</a>)`;
  const src = (o) => (o && o.source_url ? ` <a href="${E(B.safe(o.source_url))}" target="_blank" rel="noopener">источник ↗</a>` : "");

  // the viewer: a quiet dark frame, the whole sheet first, OpenSeadragon deep zoom (pinch, double tap, wheel, keys), controls outside the picture
  B.sheetViewer = (sh) => `<figure class="lsv" id="lsv"><div class="lsv-stage" id="lsvStage" tabindex="0" role="group" aria-label="Лист крупно. Стрелки двигают, плюс и минус приближают, 0 возвращает весь лист"><img id="zoomimg" src="${E(sh.image)}" alt="${E(sh.title)}" width="1280"></div>
    <div class="lsv-bar" role="toolbar" aria-label="Управление просмотром"><button type="button" class="btn ghost" id="lsvOut" aria-label="Отдалить">−</button><button type="button" class="btn ghost" id="lsvIn" aria-label="Приблизить">+</button><button type="button" class="btn ghost" id="lsvHome">Весь лист</button><button type="button" class="btn ghost" id="lsv100">100%</button><button type="button" class="btn ghost" id="lsvFull" aria-pressed="false">Во весь экран</button></div>
    <p class="small lsv-note" id="lsvNote" role="status">Файл не меняется; приближение только на экране.</p></figure>`;
  B.sheetViewerMount = async (sh) => {
    const wrap = document.getElementById("lsvStage"), img = document.getElementById("zoomimg"), note = document.getElementById("lsvNote"); if (!wrap) return;
    let v = null;
    try {
      const OSD = await B.loadOsd();
      if (!wrap.isConnected) return;
      wrap.classList.add("deep");
      v = OSD({ element: wrap, showNavigationControl: false, showNavigator: window.innerWidth >= 900, navigatorPosition: "BOTTOM_RIGHT", navigatorSizeRatio: 0.16, drawer: "canvas", placeholderFillStyle: "#2b2722", visibilityRatio: 1, minZoomImageRatio: 0.9, maxZoomPixelRatio: 3,
        gestureSettingsTouch: { pinchToZoom: true, clickToZoom: false, dblClickToZoom: true }, gestureSettingsMouse: { scrollToZoom: true, clickToZoom: false, dblClickToZoom: true }, tileSources: sh.tileSource || { type: "image", url: sh.image } });
      v.addHandler("open-failed", () => { note.textContent = "Просмотр вблизи не открылся; лист показан целиком."; wrap.classList.remove("deep"); });
      v.addHandler("open", () => { img.style.display = "none"; });
      const z = (f) => { v.viewport.zoomBy(f); v.viewport.applyConstraints(); };
      document.getElementById("lsvIn").onclick = () => z(1.5); document.getElementById("lsvOut").onclick = () => z(1 / 1.5);
      document.getElementById("lsvHome").onclick = () => v.viewport.goHome(); document.getElementById("lsv100").onclick = () => { v.viewport.zoomTo(v.viewport.imageToViewportZoom(1)); v.viewport.applyConstraints(); };
      const full = document.getElementById("lsvFull"); full.onclick = () => { const st = document.getElementById("lsv"); if (document.fullscreenElement) document.exitFullscreen(); else if (st.requestFullscreen) st.requestFullscreen(); else st.classList.toggle("pseudo-full"); };
      const fullscreenChanged = () => full.setAttribute("aria-pressed", String(Boolean(document.fullscreenElement)));
      document.addEventListener("fullscreenchange", fullscreenChanged);
      disposeViewer = () => {
        disposeViewer = null;
        document.removeEventListener("fullscreenchange", fullscreenChanged);
        if (window.__osd === v) delete window.__osd;
        v.destroy();
      };
      wrap.addEventListener("keydown", (e) => { if (e.key === "0") v.viewport.goHome(); });
      window.__osd = v;
    } catch (e) { note.textContent = "Просмотр вблизи сейчас недоступен; лист показан целиком."; }
  };

  // the label: title as printed, who in which role (as the source states), then the four entities and the size, each unknown stated as unknown
  B.sheetLabel = (sh, m, mine) => {
    if (!m) return "";
    const w = m.work, c = m.copy, ed = m.edition, st = m.state, ph = m.physical;
    const roles = w.creators.map((x) => `<li><b>${E(x.name)}</b> <span>${E(x.role || "роль в записи не указана")}</span></li>`).join("");
    return `<section class="lsv-label" aria-label="Паспорт листа"><p class="lsv-title"><i>${E(sh.title_original || sh.title)}</i></p><ul class="lsv-roles">${roles}</ul>
      ${w.after_another_artist ? '<p class="small">Лист сделан по рисунку другого художника.</p>' : ""}
      <dl class="facts lsv-four">
        <dt>Экземпляр</dt><dd>${E(c.holder)}, ${E(c.accession)}. Права: ${E(B.rightsShort(c.rights))}. ${c.other_copies.length ? `Другие экземпляры этого листа в собрании: ${c.other_copies.length}.` : ""} <a href="${E(B.safe(c.record_url))}" target="_blank" rel="noopener">запись музея ↗</a></dd>
        <dt>Произведение</dt><dd>${E([w.series && `серия «${w.series}»`, w.plate_no && `№ ${w.plate_no} (по названию записи)`, w.technique, w.date_text && `дата: ${w.date_text}`].filter(Boolean).join(" · ") || "серия, номер и дата в записи не указаны")}</dd>
        <dt>Издание</dt><dd>${ed.conflict ? "источники расходятся: " + ed.claims.map((c) => E([c.publisher, c.printer, c.issue].filter(Boolean).join(", ")) + " (" + E(c.source_name) + ")").join("; ") : ed.publishers.length || ed.printers.length ? E([ed.publishers.length && "издатель: " + ed.publishers.join(", "), ed.printers.length && "печатник: " + ed.printers.join(", "), ed.issue && "выпуск: " + ed.issue].filter(Boolean).join("; ")) + src(ed) : "издатель и печатник в записи с ролью не названы"}</dd>
        <dt>Состояние оттиска</dt><dd>${st.conflict ? "источники расходятся: " + st.claims.map((c) => E(c.label) + " (" + E(c.source_name) + ")").join("; ") : st.label ? E(st.label) + src(st) : "не указано в источниках"}</dd>
        <dt>Надписи на листе</dt><dd>${(w.inscriptions || []).length ? w.inscriptions.map((i) => E(i.text) + " (" + E(i.source_name) + ")").join("<br>") : "не указаны в источниках"}</dd>
        <dt>Размер</dt><dd>${ph.measurements.length ? ph.measurements.map(mm).join("<br>") + (ph.conflict.length ? "<br><b>Источники расходятся для: " + ph.conflict.map((b) => E(BASIS[b] || b)).join(", ") + ".</b>" : "") : "не указан: ждём сверку с каталогом"}</dd></dl>
      ${mine}</section>`;
  };

  B.sheetSteps = (id, step) => `<nav class="spine" role="tablist" aria-label="Путь по листу">${STEPS.map(([k, t], i) => `<button type="button" role="tab" class="spine-t" data-step="${k}" id="st-${k}" aria-controls="sp-${k}" aria-selected="${k === step}" tabindex="${k === step ? 0 : -1}"><span>${i + 1}</span>${t}</button>`).join("")}</nav>`;
  B.sheetSpineWire = (id, step) => {
    const tabs = [...document.querySelectorAll(".spine-t")];
    const go = (k, focus) => {
      tabs.forEach((t) => { const on = t.dataset.step === k; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
      STEPS.forEach(([s]) => { const p = document.getElementById("sp-" + s); if (p) p.hidden = s !== k; });
      history.replaceState(null, "", `#/sheet/${id}${k === "list" ? "" : "/" + k}`);
      if (focus) document.getElementById("st-" + k).focus();
      window.dispatchEvent(new Event("resize")); // maps inside a panel that was hidden measure themselves again
    };
    tabs.forEach((t, i) => { t.addEventListener("click", () => go(t.dataset.step)); t.addEventListener("keydown", (e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); go(tabs[(i + d + tabs.length) % tabs.length].dataset.step, true); } }); });
    go(step);
  };
  // the Benoist works that are not among the 102 open museum sheets (Commons copies, other holders) get the same sheet page, built from the fund record
  B.sheetFromFund = async (id) => {
    const g = await B.loadGallery(), w = g.by.get(id); if (!w || w.set !== "benoist") return null;
    const list = g.works.filter((x) => x.set === "benoist" && !x.id.startsWith("bs-")), i = list.findIndex((x) => x.id === id);
    const mk = (x) => (x ? { id: x.id, title: x.t } : null);
    return { id: w.id, fund: w.id, title: w.t, title_original: w.to, image: w.i, holder: w.m, accession: w.n, rights: w.r, rights_url: w.u, record_url: w.u, technique: null, creators: [], participants: [], impressions: [], _i: i, _n: list.length, _prev: mk(list[i - 1]), _next: mk(list[i + 1]) };
  };
  B.benoistExtra = async (host) => {
    if (!host) return; let g; try { g = await B.loadGallery(); } catch (e) { return; }
    const list = g.works.filter((x) => x.set === "benoist" && !x.id.startsWith("bs-")); if (!list.length) return;
    host.innerHTML = `<div class="lt-divider" aria-hidden="true"></div><h2>Ещё ${list.length} работ Бенуа из других собраний</h2><p class="small">Копии с Wikimedia Commons и записи других музеев. Права и источник указаны на странице каждой работы; кто что сделал, там же.</p><div class="gmasonry rare">${list.map((w) => `<a class="gt" href="#/sheet/${E(w.id)}"><img src="${E(w.th)}" alt="${E(B.cut(w.t, 60))}" loading="lazy" width="200" height="${Math.round(200 * w.h / w.w)}"><span class="gcap"><b>${E(B.cut(w.t, 40))}</b><span>${E(B.cut(w.a, 36))}</span></span></a>`).join("")}</div>`;
  };
  /* Related copies and disputed matches (tools.world.build_sheet_related): shown, never merged, never removed. */
  let REL;
  B.sheetRelated = (host, fid) => {
    (REL || (REL = fetch("sheet-related.json").then((r) => r.json()).then((d) => d.related).catch(() => ({})))).then((R) => {
      const list = R[fid]; if (!host || !host.isConnected || !list || !list.length) return;
      const kinds = { same_holder_other_copy: "возможно другой экземпляр того же листа (то же собрание)", disputed: "спорное совпадение (другое собрание, не подтверждено)" };
      host.innerHTML = `<h3>Похожие записи</h3><p class="small">Название почти совпадает. Это может быть тот же лист, другой оттиск или другой лист. Мы ничего не объединяли и не скрывали; решает проверка по оттиску.</p><ul class="lsv-rel">${list.map((r) => `<li><a href="${E(r.link)}">${E(r.title)}</a> <span class="small">${E(r.holder)} · ${E(kinds[r.kind] || "")}</span></li>`).join("")}</ul>`;
    });
  };
  B.sheetModel = model; B.SHEET_STEPS = STEPS.map((x) => x[0]);
})();
