/* Authors' collections, thematic journeys, techniques. People, not surnames; every claim about a work is the record's own. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const J = (u) => fetch(u).then((r) => r.json());
  const tt = (w) => B.cut(String(w.t || w.to || "").replace(/\s+/g, " "), 70);
  const yr = (w) => { const m = String(w.d || "").match(/\b(1[5-9]\d\d)\b/); return m ? m[1] : ""; };
  const roleLine = (w) => (w.at ? w.at.roles.map(([n, r]) => n + (r ? ` (${r})` : "")).join("; ") : w.a);
  const tile = (w) => `<a class="gt" href="#/art/${E(w.id)}"><img src="${E(w.th)}" alt="${E(tt(w))}" loading="lazy" width="220" height="${Math.round(220 * w.h / w.w)}"><span class="gcap"><b>${E(B.cut(tt(w), 46))}</b><span>${E(B.cut(roleLine(w), 54))}${yr(w) ? " · " + yr(w) : ""}</span></span></a>`;

  async function viewAuthors() {
    B.setTitle("Авторы"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Авторы" }]);
    let A, g; try { [A, g] = await Promise.all([J("authors.json"), B.loadGallery()]); } catch (e) { return B.notFound(); }
    const ppl = A.people.filter((p) => p.n > 0);
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Персональные коллекции</p><h1>Авторы</h1><p class="lede">Люди, а не фамилии: Филипп и Феликс Бенуа учитываются отдельно, а лист «по рисунку другого» стоит в коллекции того, кто его вырезал на камне или металле, и ссылается на автора рисунка.</p></section>
      <div class="exlist">${ppl.map((p) => { const w = g.by.get(p.cover[0]); const l = p.life; return `<a class="exhall" href="#/author/${E(p.key)}">${w ? `<img src="${E(w.i)}" alt="" loading="lazy">` : ""}<span class="cap"><span class="where">${l ? `${l.born}–${l.died || ""}` : "годы жизни не подтверждены Wikidata"} · ${p.n} работ</span><b>${E(p.name)}</b><span class="hook">${E(B.cut(p.note, 140))}</span></span></a>`; }).join("")}</div>
      ${B.dock({ href: "#/journeys", t: "Маршруты", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
  }

  async function viewAuthor(key) {
    let A, g; try { [A, g] = await Promise.all([J("authors.json"), B.loadGallery()]); } catch (e) { return B.notFound(); }
    const p = A.people.find((x) => x.key === key); if (!p || !p.n) return B.notFound();
    B.setTitle(p.name); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Авторы", href: "#/authors" }, { t: p.name }]);
    const ws = p.ids.map((i) => g.by.get(i)).filter(Boolean).sort((a, b) => (yr(a) || "9999").localeCompare(yr(b) || "9999") || a.id.localeCompare(b.id));
    const l = p.life, isB = /^benoist|^philippe|^felix/.test(p.key);
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">${l ? `${l.born}–${l.died || ""}` : "Коллекция"}</p><h1>${E(p.name)}</h1>
      <p class="lede">${E(p.note)}</p>${l ? `<p class="small">${E(l.desc || "")} · даты и описание: <a href="${E(l.url)}" target="_blank" rel="noopener">Wikidata ↗</a>${p.key === "philippe-benoist" ? "; в записях Library of Congress год смерти указан как «около 1905», расхождение не разрешено" : ""}</p>` : '<p class="small">Wikidata записи с подтверждёнными датами для этого имени не нашлось, годы жизни не указываем.</p>'}</section>
      <p class="small">В коллекции ${p.n} работ. Источники: ${E(p.sources.join("; "))}.${isB && A.other_person_works.length ? ` Другой человек, Гийом-Филипп Бенуа, учитывается отдельно: ${A.other_person_works.length} зап. в фонде не входят ни в одну коллекцию Бенуа.` : ""}</p>
      <div class="gmasonry rare">${ws.map(tile).join("")}</div>
      ${B.dock({ href: "#/authors", t: "Все авторы" }, { href: "#/", t: "Оглавление" })}</div>`;
  }

  async function viewJourneys() {
    B.setTitle("Маршруты"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Маршруты" }]);
    let R, g; try { [R, g] = await Promise.all([J("journeys.json"), B.loadGallery()]); } catch (e) { return B.notFound(); }
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Тематические путешествия</p><h1>Маршруты</h1><p class="lede">Пять путешествий по настоящим листам и снимкам. Подписи берутся из записей музеев, ничего не дорисовано.</p></section>
      <div class="exlist">${R.routes.map((r) => { const w = g.by.get(r.stops[0].id); return `<a class="exhall" href="#/journey/${E(r.id)}">${w ? `<img src="${E(w.i)}" alt="" loading="lazy">` : ""}<span class="cap"><span class="where">${r.stops.length} остановок</span><b>${E(r.title)}</b><span class="hook">${E(B.cut(r.lede, 150))}</span></span></a>`; }).join("")}</div>
      ${B.dock({ href: "#/techniques", t: "Как это сделано", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
  }

  async function viewJourney(id) {
    let R, g; try { [R, g] = await Promise.all([J("journeys.json"), B.loadGallery()]); } catch (e) { return B.notFound(); }
    const i = R.routes.findIndex((x) => x.id === id), r = R.routes[i]; if (!r) return B.notFound();
    B.setTitle(r.title); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Маршруты", href: "#/journeys" }, { t: r.title }]);
    const nx = R.routes[i + 1] || R.routes[0];
    B.app().innerHTML = `<div class="page-enter journey"><section class="chead compact"><p class="eyebrow">Маршрут · ${r.stops.length} остановок</p><h1>${E(r.title)}</h1><p class="lede">${E(r.lede)}</p></section>
      ${r.stops.map((s, n) => { const w = g.by.get(s.id); if (!w) return ""; return `<figure class="jstop ${n % 2 ? "alt" : ""}"><a href="#/art/${E(w.id)}"><img src="${E(w.i)}" alt="${E(tt(w))}" loading="${n < 2 ? "eager" : "lazy"}" width="${w.w}" height="${w.h}"></a>
        <figcaption><span class="eyebrow">${n + 1}${yr(w) ? " · " + E(yr(w)) : ""}${w.c ? " · " + E(w.c) : ""}</span><b>${E(tt(w))}</b><span class="small">${E(B.cut(roleLine(w), 120))}</span><span class="small">${E(w.m)} · ${E(B.rightsShort(w.r))}</span>${s.place ? `<a href="#/place/${E(s.place)}">История места →</a>` : ""}</figcaption></figure>`; }).join("")}
      ${B.dock({ href: "#/journey/" + nx.id, t: nx.title, small: "Следующий маршрут" }, { href: "#/journeys", t: "Все маршруты" })}</div>`;
  }

  const TECH = [
    { n: "Литография", t: "Рисунок наносят жирным материалом на известняковый камень. Камень увлажняют, краска ложится только на рисунок. Оттиск плоский, без рельефа и без вдавленной линии.", tip: "Линия мягкая, как карандаш или тушь, зерно камня видно в тенях.", src: "https://en.wikipedia.org/wiki/Lithography", ex: (g) => g.by.get("bs-parismusees-320292326") },
    { n: "Тоновая литография", t: "Один лист печатают с нескольких камней: линейный рисунок и один или несколько тоновых камней с цветом или тоном.", tip: "Ищите ровную плашку тона по краю неба или воды, а блики выскоблены до белой бумаги.", src: "https://en.wikipedia.org/wiki/Chromolithography", ex: (g) => g.by.get("bs-parismusees-320295651") },
    { n: "Офорт и меццо-тинто", t: "В офорте рисунок иглой процарапывают в защитном лаке, кислота протравливает линии в пластине. В меццо-тинто пластину равномерно зернят, а свет получают выскабливанием.", tip: "Меццо-тинто даёт бархатные глубокие тени; в записи Метрополитена у листов Тёрнера так и указано: «etching and mezzotint».", src: "https://en.wikipedia.org/wiki/Mezzotint", ex: (g) => g.works.find((w) => w.ak === "turner") },
    { n: "Гравюра по чужому рисунку", t: "Рисунок художника переносит на дерево или металл отдельный мастер. Поэтому на листе две фамилии: автор оригинала и гравёр или литограф.", tip: "Смотрите блок «Кто что сделал» на странице работы: роли названы отдельно.", src: "https://en.wikipedia.org/wiki/Reproductive_printmaking", ex: (g) => g.works.find((w) => w.at && w.at.after && w.id.startsWith("ms-")) },
    { n: "Фотохром", t: "Цветные открытки конца XIX века: с чёрно-белого негатива готовят несколько литографских камней, по одному на каждый цвет.", tip: "Цвета мягкие, чуть сладковатые; небо и вода часто почти однотонные.", src: "https://en.wikipedia.org/wiki/Photochrom", ex: (g) => g.works.find((w) => w.k === "photo" && /Library of Congress/.test(w.m) && w.ak !== "prokudin") },
    { n: "Три кадра Прокудина-Горского", t: "Съёмка на стеклянную пластину тремя кадрами через красный, зелёный и синий фильтры. Цветной снимок получается, когда три кадра совмещены.", tip: "На краях кадра заметны цветные каёмки там, где предмет двигался между экспозициями.", src: "https://www.loc.gov/collections/prokudin-gorskii/about-this-collection/", ex: (g) => g.works.find((w) => w.ak === "prokudin") },
    { n: "Акварель и гуашь", t: "Акварель прозрачна, свет даёт белая бумага; гуашь плотнее и содержит белила, ею подчёркивают блики и детали.", tip: "У Робертса и Ухтомского видно, где прозрачный слой, а где плотный мазок.", src: "https://en.wikipedia.org/wiki/Gouache", ex: (g) => g.works.find((w) => w.ak === "roberts") || g.works.find((w) => w.ak === "ukhtomsky") },
  ];
  async function viewTechniques() {
    B.setTitle("Как это сделано"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Как это сделано" }]);
    let g; try { g = await B.loadGallery(); } catch (e) { return B.notFound(); }
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Техники</p><h1>Как это сделано</h1><p class="lede">Семь способов сделать изображение города. У каждого есть пример из фонда; определения общие и подкреплены ссылкой.</p></section>
      ${TECH.map((x) => { const w = x.ex(g); return `<section class="tech"><div><h2>${E(x.n)}</h2><p>${E(x.t)}</p><p class="small"><b>Как узнать:</b> ${E(x.tip)}</p><p class="small"><a href="${E(x.src)}" target="_blank" rel="noopener">Источник ↗</a></p></div>${w ? `<a class="techex" href="#/art/${E(w.id)}"><img src="${E(w.th)}" alt="${E(tt(w))}" loading="lazy"><span class="small">${E(B.cut(tt(w), 60))}</span></a>` : ""}</section>`; }).join("")}
      ${B.dock({ href: "#/cabinet", t: "Кабинет редкостей", small: "Дальше" }, { href: "#/journeys", t: "Маршруты" })}</div>`;
  }

  Object.assign(B.routes, { authors: viewAuthors, author: viewAuthor, journeys: viewJourneys, journey: viewJourney, techniques: viewTechniques });
})();
