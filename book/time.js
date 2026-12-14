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
  const routes = new Map(Object.entries({"parismusees-320291197": "luxembourg", "parismusees-320294285": "chateau-eau", "parismusees-320291945": "notre-dame", "parismusees-320292157": "vendome", "parismusees-320290954": "saint-sulpice", "parismusees-320291211": "rivoli", "parismusees-320291262": "bourse", "parismusees-320291352": "louvre-colonnade", "parismusees-200009791": "innocents", "parismusees-320262846": "bastille", "parismusees-320050912": "saint-sulpice", "parismusees-320299869": "pont-royal", "parismusees-320295651": "madeleine", "parismusees-320295653": "madeleine-interior", "parismusees-320295656": "madeleine-interior", "parismusees-320290166": "tuileries", "parismusees-320290537": "hotel-de-ville", "parismusees-320295200": "madeleine", "parismusees-320289647": "tuileries", "parismusees-320291273": "luxembourg", "rijks-RP-P-1905-5496": "bastille", "rijks-RP-P-1905-5498": "hotel-de-ville", "rijks-RP-P-1905-5499": "palais-royal", "rijks-RP-P-1905-5500": "notre-dame", "rijks-RP-P-1905-5501": "tuileries", "rijks-RP-P-1905-5503": "porte-saint-denis", "rijks-RP-P-1905-5505": "louvre-colonnade", "rijks-RP-P-1905-5506": "pantheon", "rijks-RP-P-1908-258": "naples-palace", "rijks-RP-P-1908-1979": "brussels-townhall", "rijks-RP-P-1908-259": "bologna-towers", "parismusees-320292523": "trinite", "os-ekm-amalfi": "amalfi"}));
  const indirect = new Set(["parismusees-320289647", "parismusees-320290166", "parismusees-320291273", "parismusees-320295200", "parismusees-320295651"]);
  B.throughLink = (id,p) => {
    const site=routes.get(id);
    const state=indirect.has(id) ? "В сравнении по этому месту открывается другой лист или экземпляр, который не удалось подтвердить по ссылке музея. Это не точная пара выбранного листа." : site ? "Материалы относятся к одному месту. Разные точки съёмки не образуют точного наложения." : p?.pairs?.length ? "Для этого листа доступны отдельные ракурсы. История места не собрана." : p?.place ? "Место известно. Сопоставимый снимок ещё не проверен." : "Для временной ленты нужно подтвердить место и ракурс.";
    return '<div class="lt-tool" data-time-status><b>Сквозь время</b><p>'+E(state)+'</p>'+(site ? '<a class="btn" href="#/time/'+E(site)+'">Смотреть по эпохам →</a>' : '')+'</div>';
  };
  const kind = e => e.kind === 'archive' ? 'Архивное фото' : e.kind === 'now' ? 'Фото' : 'Лист';
  const lab = (e) => e.label || (e.kind === "now" ? (e.year ? String(e.year) : "сегодня") : e.year ? String(e.year) : "дата не указана");
  const STATUS = (e) => (e.status==="unverified" ? "Точка съёмки не проверена. Сравнивайте только общие ориентиры." : e.status==="lost_or_reconstructed" ? "Объект утрачен или перестроен. Кадры показывают место, а не точное совпадение." : /different|candidate|plane|approximate/i.test(e.status || "") ? "Лист и фото сняты с разных точек: сравниваются детали, а не накладываются." : "");

  async function viewIndex() {
    B.setTitle("Машина времени"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Машина времени" }]);
    let D; try { D = await loadT(); } catch (e) { return B.notFound(); }
    const by = {}; D.sites.forEach((s) => (by[s.city] = by[s.city] || []).push(s));
    const cities = Object.keys(by).sort((a, b) => (b === "Париж") - (a === "Париж") || a.localeCompare(b));
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Было и стало</p><h1>Машина времени</h1><p class="lede">Выберите место и двигайте время: от старого листа к сегодняшней фотографии. Даты относятся к изображениям. Если ракурсы различаются, сравнивайте отдельные детали.</p></section>
      ${cities.map((c) => `<h2>${E(c)}</h2><div class="tmgrid">${by[c].map((s) => { const a = s.eras.find((e) => e.kind === "then"), b = s.eras.find((e) => e.kind === "now"); return `<a class="tmcard" href="#/time/${E(s.id)}"><span class="tmpair"><img src="${E(a.img)}" alt="" loading="lazy">${b ? `<img src="${E(b.img)}" alt="" loading="lazy">` : ""}</span><b>${E(s.name)}</b><span class="small">${s.eras.length} ${s.eras.length < 5 ? "кадра" : "кадров"}</span></a>`; }).join("")}</div>`).join("")}
      ${B.dock({ href: "../poc/compare/", t: "Сравнить кадры", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
  }

  async function viewSite(id) {
    let D, g, P; try { [D, g, P] = await Promise.all([loadT(), B.loadGallery(), J("places.json")]); } catch (e) { return B.notFound(); }
    const i = D.sites.findIndex((x) => x.id === id), s = D.sites[i]; if (!s) return B.notFound();
    B.setTitle(s.name); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Машина времени", href: "#/time" }, { t: s.name }]);
    const hist = s.facts || (s.place ? (P.places.find((p) => p.id === s.place) || {}).facts : null);
    const rel = s.related.map((x) => g.by.get(x)).filter(Boolean);
    const nx = D.sites[i + 1] || D.sites[0], pv = D.sites[i - 1] || D.sites[D.sites.length - 1];
    B.app().innerHTML = `<div class="page-enter tm"><section class="chead compact"><p class="eyebrow">${E(s.city)} · Сквозь время · ${s.eras.length} ${s.eras.length < 5 ? "кадра" : "кадров"}</p><h1>${E(s.name)}</h1>${s.lead ? `<p class="lede">${E(s.lead)}</p>` : ""}</section>
      <figure class="tmstage" id="tmStage" tabindex="0" aria-label="Изображение эпохи. Стрелки влево и вправо или свайп меняют эпоху"><img class="tmimg on" id="tmA" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAACAkQBADs=" alt=""><img class="tmimg" id="tmB" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAACAkQBADs=" alt=""><p class="tm-image-error" id="tmImageError" role="status" hidden>Изображение этой эпохи не загрузилось.</p></figure>
      <p class="tmcap" id="tmCap" aria-live="polite"></p>
      <div class="tmscrub"><div class="tmticks" role="group" aria-label="Эпохи">${s.eras.map((e, k) => `<button type="button" class="tmtick" data-k="${k}" aria-pressed="${k === 0}">${E(lab(e))}<small>${E(kind(e))}</small></button>`).join("")}</div>
        <input type="range" id="tmRange" min="0" max="${s.eras.length - 1}" value="0" step="1" aria-label="Эпоха"></div>
      <p class="small tmwarn" id="tmWarn"></p>
      <p class="btn-row"><span id="tmPair"></span>${s.inside ? `<a class="btn ghost" href="#/inside/${E(s.inside)}">Войти внутрь</a>` : ""}${s.place ? `<a class="btn ghost" href="#/place/${E(s.place)}">История места</a>` : ""}</p>
      ${s.geo ? `<h2>Где это</h2><div id="tmMap" class="tmmap" role="region" aria-label="Карта: положение здания"></div><p class="small">Точка: здание по OpenStreetMap Nominatim (${s.geo.lat.toFixed(4)}, ${s.geo.lon.toFixed(4)}). Положения камер художника и фотографа не показаны и не смешиваются с ней.</p>` : ''}
      <h2>История здания</h2>${hist ? `<ol class="bio">${hist.map((f) => `<li class="bioev"><span class="when">${E(f.date || "")}</span><p>${E(f.text_ru)}</p><a class="src" href="${E(B.safe(f.source_url))}" target="_blank" rel="noopener">${E(f.source_name)} ↗</a></li>`).join("")}</ol>` : '<p class="small">История этого места в книге пока не написана: мы не пересказываем её без источников.</p>'}
      ${rel.length ? `<h2>Связанные работы</h2><div class="gmasonry rare">${rel.map((w) => `<a class="gt" href="#/art/${E(w.id)}"><img src="${E(w.th)}" alt="${E(tt(w))}" loading="lazy" width="200" height="${Math.round(200 * w.h / w.w)}"><span class="gcap"><b>${E(B.cut(tt(w), 40))}</b><span>${E(B.cut(w.a, 36))}</span></span></a>`).join("")}</div>` : ""}
      ${B.dock({ href: "#/time/" + nx.id, t: nx.name, small: "Следующее место" }, { href: "#/time/" + pv.id, t: pv.name })}</div>`;
    const A = document.getElementById("tmA"), Bm = document.getElementById("tmB"), cap = document.getElementById("tmCap"), rg = document.getElementById("tmRange"), warn = document.getElementById("tmWarn");
    let cur = -1, front = A;
    const show = (k) => {
      k = Math.max(0, Math.min(s.eras.length - 1, k)); if (k === cur) return; cur = k; const e = s.eras[k];
      const missing = document.getElementById("tmImageError");
      missing.hidden = true;
      const back = front === A ? Bm : A;
      back.onerror = () => { if (front === back) missing.hidden = false; };
      back.alt = `${kind(e)}: ${e.title || s.name}`;
      back.classList.add("on"); front.classList.remove("on"); front = back;
      back.src = e.img;
      cap.innerHTML = `<b>${E(kind(e))} · ${E(lab(e))}</b> ${E(B.cut(String(e.title || ""), 110))}<br><span class="small">${E(B.cut(String(e.credit || ""), 130))}${e.holder ? " · " + E(B.cut(String(e.holder), 70)) : ""} · ${E(B.cut(String(e.rights || ""), 70))}${e.url ? ` · <a href="${E(B.safe(e.url))}" target="_blank" rel="noopener">источник ↗</a>` : ""}</span>`;
      rg.value = String(k); document.querySelectorAll(".tmtick").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.k) === k))); warn.textContent = [e.note,STATUS(e)].filter(Boolean).join(" ");
      rg.setAttribute("aria-valuetext",kind(e)+" · "+lab(e));
      const active=document.querySelector('.tmtick[aria-pressed="true"]');
      if(active) { const row=active.parentElement;row.scrollLeft=active.offsetLeft-row.offsetLeft-(row.clientWidth-active.offsetWidth)/2; }
      const pair=e.pair && s.pairs.includes(e.pair) ? e.pair : null;
      document.getElementById("tmPair").innerHTML=pair ? '<a class="btn" href="../poc/compare/?view=originals#'+E(pair)+'">Сравнить исходные кадры →</a>' : '';
      if (/CC BY-SA 4[.]0/.test(e.rights||"")) cap.innerHTML+=' · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>';
      if (e.rights === "CC BY 2.0" && e.img.startsWith("img/time/")) cap.innerHTML+=' · <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener">CC BY 2.0</a>';
      if (e.rights === "CC0" && e.img.startsWith("img/time/")) cap.innerHTML+=' · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a>';
      if(e.img.startsWith("img/time/")) cap.innerHTML+=' · копия уменьшена';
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
