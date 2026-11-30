/* Public research catalogue. The crosswalk never rewrites fund or collection IDs. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  const E = value => B.esc(String(value ?? ""));
  const workLink = id => "#/raisonne/" + encodeURIComponent(id);
  const types = { work: "Произведение", drawing: "Рисунок", stone: "Камень" };
  const reasons = {
    edition_or_stone_variant_not_a_separate_sheet: "Вариант камня или издания без отдельной карточки листа.",
    commons_file_not_in_fund_needs_licence_and_author_check: "Для файла Commons ещё сверяются лицензия и авторство.",
    original_drawing_not_in_fund: "Оригинальный рисунок вне цифрового фонда.",
    no_digital_copy_in_fund: "Цифровой копии в фонде пока нет.",
    museum_item_not_in_fund_licence_or_rights_unverified: "Права музейного экземпляра ещё не подтверждены.",
  };
  const basis = {
    "album+plate number": "Альбом и номер планши",
    "stage1 record id": "Исходный идентификатор записи",
    "specimen stage1 record id": "Исходный идентификатор экземпляра",
    "same Commons file": "Тот же файл Commons",
    "same Commons file in library": "Тот же файл Commons в библиотеке",
  };
  const roleNames = { drawer: "Рисовальщик", lithographer: "Литограф", figures: "Фигуры", afterSource: "По оригиналу", printerPublisher: "Печатник или издатель" };
  const normalize = text => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const unique = values => [...new Set(values)];
  let catalogue, navigation = 0;
  const stableLink = row => workLink(row.key);

  const json = async url => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  };

  const load = () => catalogue || (catalogue = Promise.all([
    json("catalogue/entities.json"), json("catalogue/id-map.json"),
    json("catalogue/aliases.json"), json("catalogue/reviews.json"), json("catalogue/sheet-routes.json"),
  ]).then(([entities, crosswalk, aliasFile, reviewFile, sheetRoutes]) => {
    const aliases = aliasFile.aliases, reviews = reviewFile.reviews;
    const retired = new Set(reviews.map(r => r.supersedes));
    const redirected = new Map(reviews.filter(r => r.canonical && !retired.has(r.id)).flatMap(r => r.subjects
      .filter(key => key !== r.canonical).map(key => [key, r.canonical])));
    const rows = Object.entries(crosswalk.works).map(([id, match]) => {
      const type = entities.drawings[id] ? "drawing" : entities.stones[id] ? "stone" : "work";
      const entity = (entities.drawings[id] || entities.stones[id] || entities.works[id]);
      const title = entity?.title || id;
      const roles = Object.values(entity?.roles || {}).flat().filter(Boolean);
      const accessions = match.specimens.map(key => entities.specimens[key]?.accession).filter(Boolean);
      return { id, key: aliases[id], type, entity, title, match, search: normalize([id, aliases[id], title, ...roles, ...accessions, ...match.fund].join(" ")) };
    });
    const byKey = new Map(rows.map(row => [row.key, row]));
    const by = new Map(rows.flatMap(row => [[row.id, row], [row.key, row]]));
    for (const [alias, key] of Object.entries(aliases)) {
      const row = byKey.get(redirected.get(key) || key);
      if (row) { by.set(alias, row); by.set(key, row); }
    }
    return { entities, crosswalk, sheetRoutes, reviews, rows: rows.filter(row => !redirected.has(row.key)), by };
  }).catch(error => { catalogue = null; throw error; }));

  const fundLink = (id, routes) => Object.hasOwn(routes, id) ? "#/sheet/" + encodeURIComponent(routes[id])
    : "#/art/" + encodeURIComponent(id);
  const libraryLink = match => /^#\/library\/[\w-]+\/[\w-]+$/.test(match.library?.route || "") ? match.library.route : "";
  const hasViewer = row => Boolean(row.match.fund.length || libraryLink(row.match));
  const status = row => hasViewer(row) ? "Есть просмотр в музее" : row.match.status === "matched"
    ? "Сопоставлено · просмотр пока недоступен" : "Только в научном каталоге";
  const external = (url, title) => /^https?:\/\//i.test(url || "") && B.safe(url)
    ? `<a href="${E(B.safe(url))}" rel="noopener noreferrer" target="_blank">${E(title)} ↗</a>` : "";
  const crumb = (label) => B.crumbs([{ t: "Книга", href: "#/" }, { t: "Научный каталог", href: "#/raisonne" }, ...(label ? [{ t: label }] : [])]);
  const linkList = rows => `<ul class="rc-list">${rows.map(row =>
    `<li><a href="${stableLink(row)}">${E(row.title)}</a><small>${E(types[row.type])} · ${E(status(row))}</small></li>`).join("")}</ul>`;

  const sourceName = url => {
    const host = new URL(url).hostname.toLowerCase();
    const domains = {
      "wikimedia.org": "Wikimedia Commons", "bnf.fr": "BnF / Gallica", "rijksmuseum.nl": "Rijksmuseum",
      "parismusees.paris.fr": "Paris Musées", "parismuseescollections.paris.fr": "Paris Musées",
      "uni-heidelberg.de": "Universitätsbibliothek Heidelberg", "metmuseum.org": "The Met",
      "vam.ac.uk": "Victoria and Albert Museum", "loc.gov": "Library of Congress",
    };
    return Object.entries(domains).find(([domain]) => host === domain || host.endsWith("." + domain))?.[1] || host;
  };
  const sourceLink = url => {
    if (!/^https?:\/\//i.test(url || "")) return "";
    try { return external(url, sourceName(url)); } catch { return ""; }
  };
  const qualityLabels = {
    duplicate_digital_sources: "Группы записей с одним цифровым источником",
    works_without_direct_image_url: "Записи без прямого URL изображения",
    specimens_without_iiif_or_highres: "Экземпляры без IIIF или высокого разрешения",
    specimens_without_licence: "Экземпляры без подтверждённой лицензии",
  };

  function index({ rows, entities, crosswalk }) {
    B.setTitle("Научный каталог Бенуа");
    crumb();
    const matched = rows.filter(row => row.match.status === "matched").length;
    const options = Object.entries(entities.editions).map(([id, edition]) => `<option value="${E(id)}">${E(edition.title)}</option>`).join("");
    B.app().innerHTML = `<div class="page-enter rc"><section class="chead compact"><p class="eyebrow">Исследовательский кабинет</p><h1>Научный каталог Бенуа</h1>
      <p class="lede">Ищите листы по названию, автору или шифру. В карточках собраны сведения о рисунках, камнях, изданиях и музейных экземплярах.</p></section>
      <div class="rc-summary"><span><b>${rows.length}</b> записей</span><span><b>${matched}</b> сопоставлены</span><span><b>${rows.length - matched}</b> только в каталоге</span></div>
      <details class="rc-panel"><summary>Качество данных исследовательского пакета</summary><ul>
      ${Object.entries(qualityLabels).map(([key, label]) => `<li>${E(label)} · ${crosswalk.quality[key].length}</li>`).join("")}</ul>
      <p>Один цифровой файл может описываться в нескольких записях. Это не подтверждает совпадение физических оттисков.</p></details>
      <form class="rc-filters" role="search"><label>Поиск<input id="rcQuery" type="search" placeholder="Название, автор или шифр"></label>
      <label>Издание<select id="rcEdition"><option value="">Все издания</option>${options}</select></label>
      <label>Доступ<select id="rcAccess"><option value="">Все записи</option><option value="open">Есть просмотр</option><option value="catalogue">Только в каталоге</option><option value="unavailable">Сопоставлено, просмотр недоступен</option></select></label>
      <label>Вид<select id="rcView"><option value="text">Текстовый</option><option value="visual">С миниатюрами</option></select></label></form>
      <p id="rcCount" role="status"></p><div id="rcResults"></div><p class="rc-pages"><button type="button" class="btn ghost" id="rcPrev">← Назад</button><button type="button" class="btn ghost" id="rcNext">Дальше →</button></p>
      ${B.dock({ href: "#/mine", t: "Моя коллекция" }, { href: "#/cabinet", t: "Кабинет" })}</div>`;
    const byId = id => document.getElementById(id);
    const query = byId("rcQuery"), edition = byId("rcEdition"), access = byId("rcAccess");
    const prev = byId("rcPrev"), next = byId("rcNext"), pageSize = 36;
    const view = byId("rcView");
    let offset = 0, renderId = 0;
    function draw() {
      const q = normalize(query.value.trim());
      const found = rows.filter(row => (!q || row.search.includes(q)) &&
        (!edition.value || row.entity?.album === edition.value || entities.editions[edition.value].appearances.some(a => a.work === row.id)) &&
        (!access.value || (hasViewer(row) ? "open" : row.match.status === "matched" ? "unavailable" : "catalogue") === access.value));
      const page = found.slice(offset, offset + pageSize);
      byId("rcCount").textContent = found.length ? `${offset + 1}–${offset + page.length} из ${found.length}` : "Записей не найдено.";
      const result = byId("rcResults"), frame = ++renderId;
      result.innerHTML = linkList(page);
      result.classList.toggle("rc-visual", view.value === "visual");
      if (view.value === "visual") {
        const tiles = [...result.querySelectorAll("li")];
        page.forEach(async (row, i) => {
          const place = row.match.library;
          const plate = place && await B.libraryCataloguePlate(place.album, place.key).catch(() => null);
          if (frame !== renderId || !tiles[i].isConnected) return;
          const img = plate?.img;
          // Heidelberg serves size-limited thumbnails and explicitly labels their public-domain status.
          if (img?.t !== "iiif" || img.lic !== "Public Domain Mark 1.0" ||
              !img.s.startsWith("https://digi.ub.uni-heidelberg.de/iiif/")) return;
          const thumb = new Image(240, 180);
          thumb.alt = "";
          thumb.loading = "lazy";
          thumb.decoding = "async";
          thumb.title = "Universitätsbibliothek Heidelberg · " + img.lic;
          thumb.addEventListener("error", () => thumb.remove(), { once: true });
          thumb.src = img.s + "/full/240,/0/default.jpg";
          tiles[i].prepend(thumb);
        });
      }
      prev.disabled = offset === 0;
      next.disabled = offset + page.length >= found.length;
    }
    for (const field of [query, edition, access, view]) field.addEventListener(field === query ? "input" : "change", () => { offset = 0; draw(); });
    query.form.addEventListener("submit", event => event.preventDefault());
    prev.onclick = () => { offset -= pageSize; draw(); byId("rcCount").scrollIntoView(); };
    next.onclick = () => { offset += pageSize; draw(); byId("rcCount").scrollIntoView(); };
    draw();
  }

  function detail({ entities, crosswalk, by, sheetRoutes, reviews }, row, plate) {
    const { id, entity, match, title, type } = row;
    const subject = entity?.work || id;
    const stones = Object.entries(entities.stones).filter(([, stone]) => stone.work === subject);
    const editions = Object.values(entities.editions).flatMap(edition => edition.appearances
      .filter(entry => entry.work === id).map(entry => [edition, entry]));
    const specimenIds = unique([...match.specimens, ...Object.entries(entities.specimens)
      .filter(([, copy]) => copy.of_work === id || copy.of_stone === id || (type === "work" && stones.some(([key]) => key === copy.of_stone)))
      .map(([key]) => key)]);
    const specimens = specimenIds.map(key => ({ key, copy: entities.specimens[key] }))
      .filter(({ copy }) => copy?.accession && sourceLink(copy.url));
    const hypotheses = entities.stone_reuse_hypotheses.filter(h => h.from === id || h.to === id);
    const decisions = reviews.filter(review => review.subjects.includes(row.key));
    const au = plate?.au;
    const researchRoles = Object.entries(entity?.roles || {});
    const credited = au ? [["drawer", au.drawer], ["lithographer", au.lith], ["figures", au.figs]] : researchRoles;
    const inscription = au ? au.stone : entity?.stone_inscription;
    const roles = credited.filter(([, names]) => [].concat(names || []).some(Boolean))
      .map(([role, names]) => `<li><b>${E(roleNames[role] || "Роль в источнике")}</b> · ${E([].concat(names).join(", "))}</li>`).join("");
    const library = libraryLink(match);
    const owned = B.mineCatalogueEntries?.([...match.fund, match.library?.lib_id].filter(Boolean)) || [];
    B.setTitle(title);
    crumb(types[type]);
    B.app().innerHTML = `<div class="page-enter rc"><section class="chead compact"><p class="eyebrow">${E(types[type])} · ${E(row.key)}</p>
      <h1>${E(title)}</h1><p class="lede">${E(status(row))}${entity?.year ? " · " + E(entity.year) : ""}</p></section>
      <section class="rc-panel"><h2>Связь с фондом</h2>
        ${match.why_not_matched ? `<p>${E(reasons[match.why_not_matched] || "Причина указана в таблице соответствия.")}</p>` : ""}
        ${decisions.length ? `<details><summary>Редакционные решения</summary><ul>${decisions.map(review =>
          `<li><time datetime="${E(review.date)}">${E(review.date)}</time> · ${E(review.basis)} ${review.sources.map(sourceLink).join(" · ")}</li>`).join("")}</ul></details>` : ""}
        ${match.basis.length ? `<p>Основание сопоставления: ${E(match.basis.map(key => basis[key] || key).join(" · "))}.</p>` : ""}
        ${match.library && !library ? "<p>Место в издании установлено. Просмотр этой планши пока недоступен.</p>" : ""}
        <p class="btn-row">${library ? `<a class="btn" href="${E(library)}">Планша в библиотеке</a>` : ""}
        ${match.fund.map(key => `<a class="btn ghost" href="${fundLink(key, sheetRoutes)}">Запись фонда · ${E(key)}</a>`).join("")}</p>
        ${sourceLink(entity?.digital) || "<p>Прямая ссылка на цифровой источник не указана.</p>"}
        ${crosswalk.quality.works_without_direct_image_url.includes(id) ? '<p class="small">В исследовательском пакете нет прямого URL изображения для этой записи.</p>' : ""}</section>
      <details class="rc-panel" open><summary>Рисунок и авторство</summary>
        ${!au && entity?.non_benoist ? "<p>В источнике эта работа включена в альбом без атрибуции Бенуа.</p>" : ""}
        <p>${E([B.attributionEvidence(au), B.attributionConclusion(au)].filter(Boolean).join(" "))}</p>
        ${au?.basis ? `<p class="small">${E(au.basis)}. ${sourceLink(plate.img?.page)}</p>` : ""}
        ${roles ? `<ul>${roles}</ul>` : "<p>Роли в этой записи не указаны.</p>"}
        ${inscription ? `<p>Подпись на камне: <q>${E(inscription)}</q></p>` : ""}
        ${type === "stone" && by.has(subject) ? `<p><a href="${workLink(subject)}">Связанное произведение</a></p>` : ""}</details>
      <details class="rc-panel" open><summary>Литографские камни</summary>
        ${stones.length ? `<ul>${stones.map(([, stone]) => `<li><b>${E(stone.title)}</b> · ${stone.status === "read_by_us_on_heidelberg_scan" ? "Подпись сверена со сканом Гейдельберга" : "Сведения исследовательского пакета, требуют сверки"}${stone.inscription ? `<br><q>${E(stone.inscription)}</q>` : ""}</li>`).join("")}</ul>` : "<p>Камень в источниках не установлен.</p>"}
        ${hypotheses.length ? `<p><b>Повторное использование камня — гипотеза.</b></p><ul>${hypotheses.map(h => {
          const key = h.from === id ? h.to : h.from;
          const name = by.get(key)?.title || entities.editions[key]?.title || key;
          return `<li>${by.has(key) ? `<a href="${workLink(key)}">${E(name)}</a>` : E(name)} · ${h.basis === "title similarity only" ? "сходство названий" : "совпадение по названию"}; совмещение не подтверждено.</li>`;
        }).join("")}</ul>` : ""}</details>
      <details class="rc-panel" open><summary>Издания</summary>
        ${editions.length ? `<ul>${editions.map(([edition, entry]) => `<li><b>${E(edition.title)}</b>${edition.years ? " · " + E(edition.years) : ""}${edition.publisher ? " · " + E(edition.publisher) : ""} · ${E([entry.volume ? "том " + entry.volume : "", entry.printed_no ? "планша " + entry.printed_no : "", entry.sequence ? "позиция " + entry.sequence : ""].filter(Boolean).join(" · "))}</li>`).join("")}</ul>` : "<p>Место в конкретном издании в каталоге не указано.</p>"}</details>
      <details class="rc-panel" open><summary>Оттиски и состояния</summary>
        ${subject === "BEN-PDS-PL-065" ? '<p><a href="#/library/paris-dans-sa-splendeur/65">Исследовательская карточка планши 65: три состояния, подписи и сопоставление</a></p>' : "<p>Подтверждённая последовательность состояний в этой записи не указана.</p>"}</details>
      <details class="rc-panel" open><summary>Экземпляры музеев</summary>
        ${specimens.length ? `<ul class="rc-list">${specimens.map(({ key, copy }) => `<li><b>${E(copy.institution)}</b><small>${E(copy.accession)}</small>${sourceLink(copy.url)}
        <small>${copy.licence && !crosswalk.quality.specimens_without_licence.includes(key)
          ? E(copy.licence) + " · источник сведений: исследовательский пакет, отдельно не сверено"
          : "Подтверждённый источник лицензии в исследовательском пакете не указан"}${!copy.highres && !copy.iiif ? " · IIIF и высокий размер не указаны" : ""}</small></li>`).join("")}</ul>` : "<p>Связанный музейный экземпляр с шифром и ссылкой не указан.</p>"}</details>
      ${owned.length ? `<section class="rc-panel" id="rcPersonal"><h2>Мои записи в этом браузере</h2>
        <ul>${owned.map(item => `<li>${E(item.title)} · ${item.status === "want" ? "ищу" : "есть"} · состояние: ${E(item.state || "не знаю")}${item.h && item.w ? ` · наблюдение: ${E(item.h)} × ${E(item.w)} мм` : ""}</li>`).join("")}</ul>
        <p class="small">Это ваши наблюдения. Подлинность и совпадение тиража требуют отдельной сверки.</p><a href="#/mine">Открыть мою коллекцию</a></section>` : ""}
      <section class="rc-panel" id="rcNotes"></section>
      ${B.dock({ href: "#/raisonne", t: "Все записи" }, { href: "#/mine", t: "Моя коллекция" })}</div>`;
    B.catalogueNotes(row.key, document.getElementById("rcNotes"));
  }

  const route = async (arg, reference = false) => {
    const hash = location.hash, visit = ++navigation;
    const current = () => location.hash === hash && visit === navigation;
    let data;
    try { data = await load(); } catch {
      if (current()) {
        B.setTitle("Научный каталог");
        B.app().innerHTML = '<section class="chead"><h1>Научный каталог</h1><p role="status">Каталог пока недоступен. Обновите страницу.</p><a href="#/mine">Моя коллекция</a></section>';
      }
      return;
    }
    if (!current()) return;
    if (!arg && !reference) return index(data);
    if (!reference) {
      const row = data.by.get(arg);
      if (!row) return B.notFound();
      const place = row.match.library;
      const plate = place && await B.libraryCataloguePlate(place.album, place.key).catch(() => null);
      if (current()) detail(data, row, plate);
      return;
    }
    const keys = unique([...(Object.hasOwn(data.crosswalk.reverse, arg) ? data.crosswalk.reverse[arg] : []),
      ...data.rows.filter(row => row.match.library?.lib_id === arg).map(row => row.id)]);
    const matches = unique(keys.map(key => data.by.get(key)).filter(Boolean));
    if (matches.length === 1) return location.replace(stableLink(matches[0]));
    B.setTitle("Соответствия в научном каталоге");
    crumb("Соответствия");
    B.app().innerHTML = `<div class="page-enter rc"><section class="chead compact"><p class="eyebrow">${E(arg)}</p><h1>Соответствия в научном каталоге</h1>
      <p>${matches.length ? "У этой записи несколько соответствий. Откройте нужную карточку." : "Для этой записи пока нет соответствия."}</p></section>
      ${linkList(matches)}${B.dock({ href: "#/raisonne", t: "Поиск по каталогу" }, { href: "#/mine", t: "Моя коллекция" })}</div>`;
  };
  B.catalogueEvidence = async fund => {
    const { entities, crosswalk, by } = await load();
    return Promise.all((crosswalk.reverse[fund] || []).map(async id => {
      const row = by.get(id), place = row?.match.library;
      if (!row) return null;
      const plate = place && await B.libraryCataloguePlate(place.album, place.key).catch(() => null);
      const work = row.entity?.work || row.id;
      return {
        title: row.title, link: stableLink(row), inscription: plate?.au ? plate.au.stone : row.entity?.stone_inscription,
        evidence: B.attributionEvidence(plate?.au),
        editions: Object.values(entities.editions).filter(edition => edition.appearances.some(a => a.work === work)).map(edition => edition.title),
        stones: Object.values(entities.stones).filter(stone => stone.work === work).map(stone => stone.inscription).filter(Boolean),
      };
    })).then(rows => rows.filter(Boolean));
  };
  B.catalogueReference = id => "#/raisonne-ref/" + encodeURIComponent(id);
  B.routes.raisonne = route;
  B.routes["raisonne-ref"] = arg => route(arg, true);
})();
