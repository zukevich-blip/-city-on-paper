/* «Машина времени»: one page per place with its eras in order (historic prints, modern photographs), a scrubber with swipe and arrow keys,
 * the building on the map, the sourced history of the place and related works. The exact comparison and morph stay in poc/compare. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const J = (u) => fetch(u).then((r) => r.json());
  let T = null;
  const loadT = () => T || (T = J("time.json"));
  const tt = (w) => B.cut(String(w.t || w.to || "").replace(/\s+/g, " "), 60);
  const lab = (e) => (e.kind === "now" ? (e.year ? String(e.year) : "сегодня") : e.year ? String(e.year) : "дата не указана");
  const STATUS = (e) => (/different|candidate|plane/i.test(e.status || "") ? "Лист и фото сняты с разных точек: сравниваются детали, а не накладываются." : "");

  async function viewIndex() {
    B.setTitle("Машина времени"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Машина времени" }]);
    let D; try { D = await loadT(); } catch (e) { return B.notFound(); }
    const by = {}; D.sites.forEach((s) => (by[s.city] = by[s.city] || []).push(s));
    const cities = Object.keys(by).sort((a, b) => (b === "Париж") - (a === "Париж") || a.localeCompare(b));
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Было и стало</p><h1>Машина времени</h1><p class="lede">Выберите место и двигайте время: от старого листа к сегодняшней фотографии. Для точного сравнения и морфа откройте «Сравнить» на странице места.</p></section>
      ${cities.map((c) => `<h2>${E(c)}</h2><div class="tmgrid">${by[c].map((s) => { const a = s.eras.find((e) => e.kind === "then"), b = s.eras.find((e) => e.kind === "now"); return `<a class="tmcard" href="#/time/${E(s.id)}"><span class="tmpair"><img src="${E(a.img)}" alt="" loading="lazy">${b ? `<img src="${E(b.img)}" alt="" loading="lazy">` : ""}</span><b>${E(s.name)}</b><span class="small">${s.eras.length} ${s.eras.length < 5 ? "эпохи" : "эпох"}</span></a>`; }).join("")}</div>`).join("")}
      ${B.dock({ href: "../poc/compare/", t: "Точное сравнение", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
  }

  async function viewSite(id) {
    let D, g, P; try { [D, g, P] = await Promise.all([loadT(), B.loadGallery(), J("places.json")]); } catch (e) { return B.notFound(); }
    const i = D.sites.findIndex((x) => x.id === id), s = D.sites[i]; if (!s) return B.notFound();
    B.setTitle(s.name); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Машина времени", href: "#/time" }, { t: s.name }]);
    const hist = s.place ? (P.places.find((p) => p.id === s.place) || {}).facts : null;
    const rel = s.related.map((x) => g.by.get(x)).filter(Boolean);
    const nx = D.sites[i + 1] || D.sites[0], pv = D.sites[i - 1] || D.sites[D.sites.length - 1];
    B.app().innerHTML = `<div class="page-enter tm"><section class="chead compact"><p class="eyebrow">${E(s.city)} · ${s.eras.length} ${s.eras.length < 5 ? "эпохи" : "эпох"}</p><h1>${E(s.name)}</h1></section>
      <figure class="tmstage" id="tmStage" tabindex="0" aria-label="Изображение эпохи. Стрелки влево и вправо или свайп меняют эпоху"><img class="tmimg on" id="tmA" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAACAkQBADs=" alt=""><img class="tmimg" id="tmB" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAACAkQBADs=" alt=""></figure>
      <p class="tmcap" id="tmCap" aria-live="polite"></p>
      <div class="tmscrub"><div class="tmticks" role="group" aria-label="Эпохи">${s.eras.map((e, k) => `<button type="button" class="tmtick" data-k="${k}" aria-pressed="${k === 0}">${E(lab(e))}<small>${e.kind === "now" ? "сейчас" : "тогда"}</small></button>`).join("")}</div>
        <input type="range" id="tmRange" min="0" max="${s.eras.length - 1}" value="0" step="1" aria-label="Эпоха"></div>
      <p class="small tmwarn" id="tmWarn"></p>
      <p class="btn-row"><a class="btn" href="../poc/compare/#${E(s.pairs[0])}">Сравнить точно, с морфом →</a>${s.inside ? `<a class="btn ghost" href="#/inside/${E(s.inside)}">Войти внутрь</a>` : ""}${s.place ? `<a class="btn ghost" href="#/place/${E(s.place)}">История места</a>` : ""}</p>
      <h2>Где это</h2>${s.geo ? `<div id="tmMap" class="tmmap" role="region" aria-label="Карта: положение здания"></div><p class="small">Точка: здание по OpenStreetMap Nominatim (${s.geo.lat.toFixed(4)}, ${s.geo.lon.toFixed(4)}). Положения камер художника и фотографа не показаны и не смешиваются с ней.</p>` : '<p class="small">Координаты здания не определены.</p>'}
      <h2>История здания</h2>${hist ? `<ol class="bio">${hist.map((f) => `<li class="bioev"><span class="when">${E(f.date || "")}</span><p>${E(f.text_ru)}</p><a class="src" href="${E(B.safe(f.source_url))}" target="_blank" rel="noopener">${E(f.source_name)} ↗</a></li>`).join("")}</ol>` : '<p class="small">История этого места в книге пока не написана: мы не пересказываем её без источников.</p>'}
      ${rel.length ? `<h2>Связанные работы</h2><div class="gmasonry rare">${rel.map((w) => `<a class="gt" href="#/art/${E(w.id)}"><img src="${E(w.th)}" alt="${E(tt(w))}" loading="lazy" width="200" height="${Math.round(200 * w.h / w.w)}"><span class="gcap"><b>${E(B.cut(tt(w), 40))}</b><span>${E(B.cut(w.a, 36))}</span></span></a>`).join("")}</div>` : ""}
      ${B.dock({ href: "#/time/" + nx.id, t: nx.name, small: "Следующее место" }, { href: "#/time/" + pv.id, t: pv.name })}</div>`;
    const A = document.getElementById("tmA"), Bm = document.getElementById("tmB"), cap = document.getElementById("tmCap"), rg = document.getElementById("tmRange"), warn = document.getElementById("tmWarn");
    let cur = -1, front = A;
    const show = (k) => {
      k = Math.max(0, Math.min(s.eras.length - 1, k)); if (k === cur) return; cur = k; const e = s.eras[k];
      const back = front === A ? Bm : A; back.src = e.img; back.alt = `${e.kind === "now" ? "Сегодня" : "Тогда"}: ${e.title || s.name}`; back.classList.add("on"); front.classList.remove("on"); front = back;
      cap.innerHTML = `<b>${E(e.kind === "now" ? "Сейчас" : "Тогда")} · ${E(lab(e))}</b> ${E(B.cut(String(e.title || ""), 110))}<br><span class="small">${E(B.cut(String(e.credit || ""), 130))}${e.holder ? " · " + E(B.cut(String(e.holder), 70)) : ""} · ${E(B.cut(String(e.rights || ""), 70))}${e.url ? ` · <a href="${E(B.safe(e.url))}" target="_blank" rel="noopener">источник ↗</a>` : ""}</span>`;
      rg.value = String(k); document.querySelectorAll(".tmtick").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.k) === k))); warn.textContent = STATUS(e);
    };
    show(0);
    rg.addEventListener("input", () => show(Number(rg.value)));
    document.querySelectorAll(".tmtick").forEach((b) => b.addEventListener("click", () => show(Number(b.dataset.k))));
    const st = document.getElementById("tmStage");
    st.addEventListener("keydown", (ev) => { if (ev.key === "ArrowRight") { show(cur + 1); ev.preventDefault(); } if (ev.key === "ArrowLeft") { show(cur - 1); ev.preventDefault(); } });
    let x0 = null; st.addEventListener("pointerdown", (ev) => { x0 = ev.clientX; }); st.addEventListener("pointerup", (ev) => { if (x0 !== null && Math.abs(ev.clientX - x0) > 40) show(cur + (ev.clientX < x0 ? 1 : -1)); x0 = null; });
    if (s.geo && window.L) { try { const map = L.map("tmMap", { scrollWheelZoom: false }).setView([s.geo.lat, s.geo.lon], 16); L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map); L.marker([s.geo.lat, s.geo.lon], { icon: L.divIcon({ className: "cop-pin", html: "<i></i>", iconSize: [22, 22], iconAnchor: [11, 11] }), interactive: false, keyboard: false }).addTo(map); } catch (e) { /* map is optional */ } }
  }

  B.routes.time = (arg) => (arg ? viewSite(arg) : viewIndex());
})();
