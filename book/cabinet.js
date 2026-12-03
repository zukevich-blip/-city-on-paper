/* «Кабинет редкостей» and the Paris walk. Everything shown is a real fund work; riddles reveal only what the sources state.
 * Chrono-palette = colours measured from the fund's own thumbnails (palette.json), not invented swatches. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const J = (u) => fetch(u).then((r) => r.json());
  const tt = (w) => B.cut(String(w.t || w.to || "").replace(/\s+/g, " "), 80);
  // riddles: the hint is a fact already stated in the book's sourced place dossiers or the sheet itself
  const RIDDLES = [
    { id: "tuileries", work: "bs-parismusees-320290166", at: [50, 42], era: "Исчезнувший Париж", answer: "Дворец Тюильри", hint: "Сегодня на этом месте сад между Лувром и площадью Согласия.", place: "#/place/tuileries" },
    { id: "madeleine", work: "bs-parismusees-320295651", at: [50, 38], era: "Фасад-храм", answer: "Церковь Мадлен", hint: "Замысел менялся с властью: храм славы Великой армии, потом церковь.", place: "#/place/madeleine" },
    { id: "hdv", work: "bs-parismusees-320290537", at: [50, 30], era: "Городской дом", answer: "Отель-де-Виль (Ратуша)", hint: "Название буквально значит «городской дом».", place: null },
    { id: "sc", work: "bs-parismusees-320290066", at: [50, 28], era: "Реликварий из камня", answer: "Сент-Шапель", hint: "Капелла на острове Сите, построенная для королевских реликвий.", place: "#/place/sainte-chapelle" },
  ];
  const WALK = [
    { name: "Площадь Согласия", lat: 48.8656, lon: 2.3212, re: /Concorde/i, note: "Ось от Лувра к Триумфальной арке." },
    { name: "Риволи и Лувр", lat: 48.8606, lon: 2.3376, re: /Louvre|Rivoli/i, note: "Аркады Риволи и достроенный ансамбль Лувра." },
    { name: "Сент-Шапель на острове Сите", lat: 48.8554, lon: 2.345, re: /Sainte[- ]Chapelle|Notre-Dame/i, note: "Средневековое сердце города." },
    { name: "Пантеон на холме Святой Женевьевы", lat: 48.8462, lon: 2.3464, re: /Panth/i, note: "Купольная доминанта Левого берега." },
    { name: "Итальянский бульвар", lat: 48.8714, lon: 2.3363, re: /Italiens/i, note: "Большие бульвары: стаффаж, витрины, экипажи." },
  ];

  async function viewCabinet() {
    B.setTitle("Кабинет редкостей"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Кабинет редкостей" }]);
    let g, pal; try { [g, pal] = await Promise.all([B.loadGallery(), J("palette.json")]); } catch (e) { return B.notFound(); }
    const rid = RIDDLES.map((r) => ({ ...r, w: g.by.get(r.work) })).filter((r) => r.w);
    const wide = [...g.works].filter((w) => w.k === "panorama").sort((a, b) => b.w / b.h - a.w / a.h).slice(0, 3);
    const photo = g.works.filter((w) => w.k === "photo").slice(0, 3);
    const inter = g.works.filter((w) => w.k === "interior").slice(0, 3);
    const jersey = g.works.filter((w) => /Île de Jersey/i.test(w.to)).slice(0, 4);
    const tile = (w) => `<a class="gt" href="#/art/${E(w.id)}"><img src="${E(w.th)}" alt="${E(tt(w))}" loading="lazy" width="200" height="${Math.round(200 * w.h / w.w)}"><span class="gcap"><b>${E(B.cut(tt(w), 40))}</b><span>${E(B.cut(w.a, 34))}</span></span></a>`;
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Пять миров · пятый</p><h1>Кабинет редкостей</h1>
      <p class="lede">Загадки на настоящих листах, редкие форматы и цвет эпох. Ответ показывается по нажатию, и каждый ведёт к источнику.</p><p class="btn-row"><a class="btn" href="#/raisonne">Научный каталог Бенуа</a><a class="btn ghost" href="#/mine">Моя коллекция</a></p></section>
      <section class="family" id="family"><h2>Экскурсия для двоих: взрослый и ребёнок</h2><div id="famBox"></div><button class="btn ghost" type="button" id="famNew">Другая картина</button></section>
      <h2>Узнайте здание по детали</h2>
      <div class="ridgrid">${rid.map((r) => `<figure class="riddle" data-id="${E(r.id)}"><div class="rzoom" role="img" aria-label="Деталь листа, нужно узнать здание" style="background-image:url('${E(r.w.i)}');background-position:${r.at[0]}% ${r.at[1]}%"></div>
        <figcaption><span class="eyebrow">${E(r.era)}</span><button class="btn ghost rshow" type="button">Показать ответ</button>
        <div class="rans" hidden><b>${E(r.answer)}</b><p>${E(r.hint)}</p><a href="#/art/${E(r.w.id)}">Лист целиком</a>${r.place ? ` · <a href="${r.place}">История места</a>` : ""}</div></figcaption></figure>`).join("")}</div>
      <h2>Цвет эпох</h2><p class="small">Измерено по миниатюрам фонда: ${pal.eras.map((e) => `${E(e.label)} — ${e.n} работ`).join("; ")}. Работы без даты не учитывались.</p>
      <div class="palette">${pal.eras.map((e) => `<div class="pal"><span class="pl">${E(e.label)}</span><span class="ps">${e.swatches.map((c) => `<i style="background:${E(c)}" title="${E(c)}"></i>`).join("")}</span></div>`).join("")}</div>
      <h2>Самые вытянутые панорамы</h2><div class="gmasonry rare">${wide.map(tile).join("")}</div>
      <h2>Фотохромы: цветные открытки 1890-х</h2><div class="gmasonry rare">${photo.map(tile).join("")}</div>
      <h2>Интерьеры</h2><div class="gmasonry rare">${inter.map(tile).join("")}</div>
      ${jersey.length ? `<h2>Альбом острова Джерси: листы Феликса Бенуа вне Парижа</h2><div class="gmasonry rare">${jersey.map(tile).join("")}</div>` : ""}
      ${B.dock({ href: "#/walk/1", t: "Прогулка по Парижу", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
    const fam = () => { const pool = g.works.filter((x) => x.w >= 700 && x.k !== "panorama"); const w = pool[Math.floor(Math.random() * pool.length)];
      document.getElementById("famBox").innerHTML = `<a href="#/art/${E(w.id)}"><img class="famimg" src="${E(w.i)}" alt="${E(tt(w))}" loading="lazy"></a><ol class="famq"><li><b>Что здесь?</b> Найдите три предмета и расскажите друг другу, что они делают.</li><li><b>Как это сделано?</b> Карандаш, краска или фотография? Подсказки: <a href="#/techniques">как это сделано</a>.</li><li><b>Что изменилось?</b> Подпись: ${E(tt(w))}${w.c ? ", " + E(w.c) : ""}${w.d ? ", " + E(w.d) : ""}. Как это место могло выглядеть сегодня? <a href="#/art/${E(w.id)}">Открыть работу</a></li></ol>`; };
    fam(); document.getElementById("famNew").addEventListener("click", fam);
    B.app().querySelectorAll(".rshow").forEach((b) => b.addEventListener("click", () => { const a = b.parentElement.querySelector(".rans"); a.hidden = !a.hidden; b.textContent = a.hidden ? "Показать ответ" : "Скрыть ответ"; }));
  }

  async function viewWalk(arg) {
    B.setTitle("Прогулка по Парижу Бенуа"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Прогулка по Парижу" }]);
    let g; try { g = await B.loadGallery(); } catch (e) { return B.notFound(); }
    const bn = g.works.filter((w) => w.set === "benoist");
    const n = Math.max(1, Math.min(WALK.length, Number(arg) || 1)), s = WALK[n - 1];
    const BLD = { 3: "sainte-chapelle", 4: "pantheon-paris" };
    const here = bn.filter((w) => s.re.test(w.to)).slice(0, 8);
    const pts = WALK.map((p, i) => `<a class="wpt${i + 1 === n ? " on" : ""}" href="#/walk/${i + 1}"><b>${i + 1}</b><span>${E(p.name)}</span></a>`).join("");
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Маршрут · ${n} из ${WALK.length}</p><h1>${E(s.name)}</h1><p class="lede">${E(s.note)}</p></section>
      <nav class="wlist" aria-label="Остановки">${pts}</nav>
      <div class="gmasonry rare">${here.length ? here.map((w) => `<a class="gt" href="#/art/${E(w.id)}"><img src="${E(w.th)}" alt="${E(tt(w))}" loading="lazy" width="220" height="${Math.round(220 * w.h / w.w)}"><span class="gcap"><b>${E(B.cut(tt(w), 44))}</b><span>${E(B.cut(w.a, 40))}</span></span></a>`).join("") : '<p class="small">Листов Бенуа для этой остановки в фонде нет.</p>'}</div>
      ${BLD[n] ? `<p class="btn-row"><a class="btn" href="#/inside/${BLD[n]}">Войти внутрь →</a></p>` : ""}<p class="small">Точка на карте: ${s.lat.toFixed(4)}, ${s.lon.toFixed(4)} (координаты места, не точка съёмки листа). <a href="https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=17/${s.lat}/${s.lon}" target="_blank" rel="noopener">Открыть на карте OpenStreetMap</a>. Листы Бенуа 1850–1860-х годов, это прогулка по сохранившимся видам, а не реконструкция маршрута того времени.</p>
      ${B.dock(n < WALK.length ? { href: "#/walk/" + (n + 1), t: WALK[n].name, small: "Следующая остановка" } : { href: "#/journeys", t: "Маршруты", small: "Дальше" }, n > 1 ? { href: "#/walk/" + (n - 1), t: WALK[n - 2].name } : { href: "#/", t: "Оглавление" })}</div>`;
  }

  B.routes.cabinet = viewCabinet;
  B.routes.walk = viewWalk;
})();
