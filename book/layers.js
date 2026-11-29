/* «Слоёный Париж»: five old atlas sheets (SODUCO / Allmaps, images from the libraries' IIIF servers, nothing copied) stacked like tracing paper over
 * the modern OSM base, crossfaded by a time slider; and «windows»: places where something changed, each with the fund's pictures. Nothing is declared
 * lost unless the place dossier says so with a source; for the rest the visitor sees it on the layers. Georeferencing is by control points, not geodetic. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const J = (u) => fetch(u).then((r) => r.json());
  const RAW = "https://raw.githubusercontent.com/soduco/allmaps_annotations/main/output/";
  const SHEETS = [
    { y: 1789, t: "Атлас Верньке, BnF", id: "bnf_verniquet_37", u: RAW + "bnf_verniquet/annotation_bnf_verniquet.json" },
    { y: 1836, t: "Атлас Жакубе, BHVP", id: "bhvp_jacoubet_32", u: RAW + "bhvp_jacoubet/annotation_bhvp_jacoubet.json" },
    { y: 1868, t: "Муниципальный атлас, BHdV", id: "atlas_municipal_1868_bhdv_2", u: RAW + "bhdv_atlas_municipal_1868/annotation_bhdv_atlas_municipal_1868.json" },
    { y: 1888, t: "Муниципальный атлас, BHdV", id: "atlas_municipal_1888_bhdv_2", u: RAW + "bhdv_atlas_municipal_1888/annotation_bhdv_atlas_municipal_1888.json" },
    { y: 1900, t: "Муниципальный атлас, BHdV", id: "atlas_municipal_1900_bhdv_2", u: RAW + "bhdv_atlas_municipal_1900/annotation_bhdv_atlas_municipal_1900.json" },
  ];
  // windows: a landmark point (±100 m, a pointer for the eye, NOT a georeferencing result) and fund works that show the place
  const WIN = [
    { id: "tuileries", name: "Дворец Тюильри", lat: 48.8625, lon: 2.3319, place: "tuileries", time: "tuileries", works: ["bs-parismusees-320290166", "bs-parismusees-320289647", "bs-rijks-RP-P-1905-5501", "bs-parismusees-320210218"], hint: "Сдвиньте время к 1789: на карте виден дворец между павильонами. Потом к 1900 и к сегодняшней основе." },
    { id: "industrie", name: "Дворец промышленности, Елисейские Поля", lat: 48.8663, lon: 2.3135, works: ["bs-parismusees-320298071", "bs-parismusees-320293393", "bs-parismusees-320150835", "bs-parismusees-320298080"], hint: "Сравните слои 1868 и 1900 с современной основой: что стоит на этом месте в каждом из них." },
    { id: "gallery-halles", name: "Центральный рынок и Невинные", lat: 48.8615, lon: 2.3472, time: "innocents", works: ["bs-parismusees-200009791", "bs-parismusees-320289470", "ex-nga-219318"], hint: "Лист показывает рынок и фонтан. Проверьте, как меняется квартал от Верньке к 1900 году." },
    { id: "chateau-eau", name: "Шато-д'О, площадь Республики", lat: 48.8675, lon: 2.364, time: "chateau-eau", works: ["bs-parismusees-320294285"], hint: "Лист «Шато-д'О и цветочный рынок». Найдите это место на слоях 1836 и 1888." },
  ];
  const tt = (w) => B.cut(String(w.t || w.to || "").replace(/\s+/g, " "), 60);

  async function view(arg) {
    B.setTitle("Слоёный Париж"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Слоёный Париж" }]);
    let g, P; try { [g, P] = await Promise.all([B.loadGallery(), J("places.json")]); } catch (e) { return B.notFound(); }
    const sel = WIN.find((w) => w.id === arg) || WIN[0];
    B.app().innerHTML = `<div class="page-enter layersp"><section class="chead compact"><p class="eyebrow">Карты как калька</p><h1>Слоёный Париж</h1><p class="lede">Пять атласов 1789–1900 лежат друг на друге над сегодняшней картой. Двигайте время и смотрите, где вырос город и что исчезло. Выберите «окно» ниже: лист того места и подсказка, что искать.</p></section>
      <div id="lyMap" class="lymap" role="region" aria-label="Карта Парижа со слоями старых планов"></div>
      <div class="lyctl"><label for="lyTime"><span class="lt-legend">Время</span> <b id="lyYear" aria-live="polite">сегодня</b></label><input id="lyTime" type="range" min="0" max="500" value="500" step="1" aria-valuetext="сегодня">
        <div class="tmticks" role="group" aria-label="Перейти к эпохе">${SHEETS.map((s, i) => `<button type="button" class="tmtick" data-t="${i * 100}">${s.y}</button>`).join("")}<button type="button" class="tmtick" data-t="500">сегодня</button></div></div>
      <p class="small" id="lyNote" aria-live="polite">Загрузка слоёв начинается, когда вы доходите до эпохи.</p>
      <h2>Окна: места, где что-то изменилось</h2>
      <div class="tmticks" role="group" aria-label="Выбор окна">${WIN.map((w) => `<button type="button" class="tmtick lywin" data-w="${E(w.id)}" aria-pressed="${w.id === sel.id}">${E(B.cut(w.name, 26))}</button>`).join("")}</div>
      <div id="lyCard"></div>
      <p class="small">Карты: проект SODUCO (привязки Allmaps), изображения с серверов BnF, BHVP и Bibliothèque de l'Hôtel de Ville, мы их не копируем; условия использования остаются у библиотек. Привязка по опорным точкам, не геодезическая. Основа: © OpenStreetMap. Точки «окон» ориентиры (±100 м), а не результат привязки.</p>
      ${B.dock({ href: "#/time", t: "Машина времени", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
    const card = (w) => {
      const fund = w.works.map((i) => g.by.get(i)).filter(Boolean), pl = w.place ? (P.places.find((p) => p.id === w.place) || {}) : null, lost = pl && pl.lede_ru;
      document.getElementById("lyCard").innerHTML = `<section class="lycard"><h3>${E(w.name)}</h3>${lost ? `<p>${E(lost)}</p>` : '<p class="small">Источника, который утверждал бы, что здесь что-то исчезло, у нас для этого места нет, поэтому мы не утверждаем. Сравните слои сами.</p>'}<p class="small"><b>Что искать:</b> ${E(w.hint)}</p>
        <div class="gmasonry rare">${fund.map((x) => `<a class="gt" href="#/art/${E(x.id)}"><img src="${E(x.th)}" alt="${E(tt(x))}" loading="lazy" width="200" height="${Math.round(200 * x.h / x.w)}"><span class="gcap"><b>${E(B.cut(tt(x), 40))}</b><span>${E(B.cut(x.a, 36))}</span></span></a>`).join("")}</div>
        <p class="btn-row">${w.time ? `<a class="btn" href="#/time/${E(w.time)}">Это место: тогда и сейчас →</a>` : ""}${w.place ? `<a class="btn ghost" href="#/place/${E(w.place)}">История места</a>` : ""}</p></section>`;
    };
    card(sel);
    const note = document.getElementById("lyNote");
    if (!window.L) { document.getElementById("lyMap").textContent = "Карта сейчас недоступна."; return; }
    const map = L.map("lyMap", { scrollWheelZoom: false }).setView([sel.lat, sel.lon], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
    const mk = L.marker([sel.lat, sel.lon], { icon: L.divIcon({ className: "cop-pin", html: "<i></i>", iconSize: [22, 22], iconAnchor: [11, 11] }), interactive: false, keyboard: false }).addTo(map);
    const st = SHEETS.map(() => ({ layer: null, state: "idle" }));
    const status = () => { note.textContent = SHEETS.map((s, i) => st[i].state === "idle" ? null : `${s.y}: ${st[i].state === "ok" ? "слой готов" : st[i].state === "load" ? "загружаю…" : "сервер не ответил"}`).filter(Boolean).join(" · ") || "Загрузка слоёв начинается, когда вы доходите до эпохи."; };
    const ensure = async (i) => {
      if (st[i].state !== "idle") return; st[i].state = "load"; status();
      try {
        const [{ WarpedMapLayer }, page] = await Promise.all([import("../eras/vendor/allmaps-leaflet-beta55/layer.js"), fetch(SHEETS[i].u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })]);
        const ann = (page.items || []).find((x) => x.id === SHEETS[i].id); if (!ann) throw new Error("no annotation");
        const layer = new WarpedMapLayer(undefined, { opacity: 0, zIndex: 250 + i }); const res = layer.addGeoreferenceAnnotation(ann);
        if (!res.length || res.every((x) => x instanceof Error)) throw new Error("bad annotation");
        layer.addTo(map); st[i].layer = layer; st[i].state = "ok"; apply();
      } catch (e) { st[i].state = "fail"; }
      status();
    };
    const t = () => Number(document.getElementById("lyTime").value) / 100;
    const apply = () => {
      const v = t(); document.getElementById("lyYear").textContent = v >= 4.95 ? "сегодня" : v <= 0.05 ? "1789" : `между ${SHEETS[Math.floor(v)].y} и ${SHEETS[Math.min(4, Math.ceil(v))].y}`;
      document.getElementById("lyTime").setAttribute("aria-valuetext", document.getElementById("lyYear").textContent);
      SHEETS.forEach((s, i) => { const o = Math.max(0, 1 - Math.abs(v - i)); if (o > 0) ensure(i); if (st[i].layer && st[i].layer.setOpacity) st[i].layer.setOpacity(v > 4.99 ? 0 : o); });
    };
    document.getElementById("lyTime").addEventListener("input", apply);
    document.querySelectorAll(".tmtick[data-t]").forEach((b) => b.addEventListener("click", () => { document.getElementById("lyTime").value = b.dataset.t; apply(); }));
    document.querySelectorAll(".lywin").forEach((b) => b.addEventListener("click", () => { const w = WIN.find((x) => x.id === b.dataset.w); document.querySelectorAll(".lywin").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); card(w); map.setView([w.lat, w.lon], 16); mk.setLatLng([w.lat, w.lon]); }));
    apply();
  }
  B.routes.layers = view;
})();
