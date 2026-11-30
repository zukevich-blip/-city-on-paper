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
  let catalogue;

  const json = async url => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  };

  const load = () => catalogue || (catalogue = Promise.all([
    json("catalogue/entities.json"), json("catalogue/id-map.json"),
  ]).then(([entities, crosswalk]) => {
    const rows = Object.entries(crosswalk.works).map(([id, match]) => {
      const type = entities.drawings[id] ? "drawing" : entities.stones[id] ? "stone" : "work";
      const entity = (entities.drawings[id] || entities.stones[id] || entities.works[id]);
      const title = entity?.title || id;
      const roles = Object.values(entity?.roles || {}).flat().filter(Boolean);
      const accessions = match.specimens.map(key => entities.specimens[key]?.accession).filter(Boolean);
      return { id, type, entity, title, match, search: normalize([id, title, ...roles, ...accessions, ...match.fund].join(" ")) };
    });
    return { entities, crosswalk, rows, by: new Map(rows.map(row => [row.id, row])) };
  }).catch(error => { catalogue = null; throw error; }));

  const fundLink = id => /^bs-[\w-]+$/.test(id) ? "#/sheet/" + encodeURIComponent(id.slice(3))
    : "#/art/" + encodeURIComponent(id);
  const libraryLink = match => /^#\/library\/[\w-]+\/[\w-]+$/.test(match.library?.route || "") ? match.library.route : "";
  const hasViewer = row => Boolean(row.match.fund.length || libraryLink(row.match));
  const status = row => hasViewer(row) ? "Есть просмотр в музее" : row.match.status === "matched"
    ? "Сопоставлено · просмотр пока недоступен" : "Только в научном каталоге";
  const external = (url, title) => /^https?:\/\//i.test(url || "") && B.safe(url)
    ? `<a href="${E(B.safe(url))}" rel="noopener noreferrer" target="_blank">${E(title)} ↗</a>` : "";
  const crumb = (label) => B.crumbs([{ t: "Книга", href: "#/" }, { t: "Научный каталог", href: "#/raisonne" }, ...(label ? [{ t: label }] : [])]);
  const linkList = rows => `<ul class="rc-list">${rows.map(row =>
    `<li><a href="${workLink(row.id)}">${E(row.title)}</a><small>${E(types[row.type])} · ${E(status(row))}</small></li>`).join("")}</ul>`;

  function index({ rows, entities, crosswalk }) {
    B.setTitle("Научный каталог Бенуа");
    crumb();
    const options = Object.entries(entities.editions).map(([id, edition]) => `<option value="${E(id)}">${E(edition.title)}</option>`).join("");
    B.app().innerHTML = `<div class="page-enter rc"><section class="chead compact"><p class="eyebrow">Исследовательский кабинет</p><h1>Научный каталог Бенуа</h1>
      <p class="lede">Ищите листы по названию, автору или шифру. В карточках собраны сведения о рисунках, камнях, изданиях и музейных экземплярах.</p></section>
      <div class="rc-summary"><span><b>${rows.length}</b> записей</span><span><b>${crosswalk.counts.matched}</b> сопоставлены</span><span><b>${crosswalk.counts.catalogue_only}</b> только в каталоге</span></div>
      <form class="rc-filters" role="search"><label>Поиск<input id="rcQuery" type="search" placeholder="Название, автор или шифр"></label>
      <label>Издание<select id="rcEdition"><option value="">Все издания</option>${options}</select></label>
      <label>Доступ<select id="rcAccess"><option value="">Все записи</option><option value="open">Есть просмотр</option><option value="catalogue">Только в каталоге</option><option value="unavailable">Сопоставлено, просмотр недоступен</option></select></label></form>
      <p id="rcCount" role="status"></p><div id="rcResults"></div><p class="rc-pages"><button type="button" class="btn ghost" id="rcPrev">← Назад</button><button type="button" class="btn ghost" id="rcNext">Дальше →</button></p>
      ${B.dock({ href: "#/mine", t: "Моя коллекция" }, { href: "#/cabinet", t: "Кабинет" })}</div>`;
    const byId = id => document.getElementById(id);
    const query = byId("rcQuery"), edition = byId("rcEdition"), access = byId("rcAccess");
    const prev = byId("rcPrev"), next = byId("rcNext"), pageSize = 36;
    let offset = 0;
    function draw() {
      const q = normalize(query.value.trim());
      const found = rows.filter(row => (!q || row.search.includes(q)) &&
        (!edition.value || row.entity?.album === edition.value || entities.editions[edition.value].appearances.some(a => a.work === row.id)) &&
        (!access.value || (hasViewer(row) ? "open" : row.match.status === "matched" ? "unavailable" : "catalogue") === access.value));
      const page = found.slice(offset, offset + pageSize);
      byId("rcCount").textContent = found.length ? `${offset + 1}–${offset + page.length} из ${found.length}` : "Записей не найдено.";
      byId("rcResults").innerHTML = linkList(page);
      prev.disabled = offset === 0;
      next.disabled = offset + page.length >= found.length;
    }
    for (const field of [query, edition, access]) field.addEventListener(field === query ? "input" : "change", () => { offset = 0; draw(); });
    query.form.addEventListener("submit", event => event.preventDefault());
    prev.onclick = () => { offset -= pageSize; draw(); byId("rcCount").scrollIntoView(); };
    next.onclick = () => { offset += pageSize; draw(); byId("rcCount").scrollIntoView(); };
    draw();
  }

  function detail({ entities, crosswalk, by }, row) {
    const { id, entity, match, title, type } = row;
    const subject = entity?.work || id;
    const stones = Object.entries(entities.stones).filter(([, stone]) => stone.work === subject);
    const editions = Object.values(entities.editions).flatMap(edition => edition.appearances
      .filter(entry => entry.work === id).map(entry => [edition, entry]));
    const specimenIds = unique([...match.specimens, ...Object.entries(entities.specimens)
      .filter(([, copy]) => copy.of_work === id || copy.of_stone === id || (type === "work" && stones.some(([key]) => key === copy.of_stone)))
      .map(([key]) => key)]);
    const specimens = specimenIds.map(key => entities.specimens[key]).filter(copy => copy?.accession && external(copy.url, "Запись музея"));
    const hypotheses = entities.stone_reuse_hypotheses.filter(h => h.from === id || h.to === id);
    const correction = crosswalk.quality.classification_corrections.find(item => item.work === id);
    const roles = Object.entries(entity?.roles || {}).filter(([, names]) => [].concat(names || []).some(Boolean))
      .map(([role, names]) => `<li><b>${E(roleNames[role] || "Роль в источнике")}</b> · ${E([].concat(names).join(", "))}</li>`).join("");
    const library = libraryLink(match);
    const owned = B.mineCatalogueEntries?.([...match.fund, match.library?.lib_id].filter(Boolean)) || [];
    B.setTitle(title);
    crumb(types[type]);
    B.app().innerHTML = `<div class="page-enter rc"><section class="chead compact"><p class="eyebrow">${E(types[type])} · ${E(id)}</p>
      <h1>${E(title)}</h1><p class="lede">${E(status(row))}${entity?.year ? " · " + E(entity.year) : ""}</p></section>
      <section class="rc-panel"><h2>Связь с фондом</h2>
        ${match.why_not_matched ? `<p>${E(reasons[match.why_not_matched] || "Причина указана в таблице соответствия.")}</p>` : ""}
        ${correction ? "<p>Классификация спорная: в названии источника указан рисунок. Предложенная поправка ждёт редакционной сверки.</p>" : ""}
        ${match.basis.length ? `<p>Основание сопоставления: ${E(match.basis.map(key => basis[key] || key).join(" · "))}.</p>` : ""}
        ${match.library && !library ? "<p>Место в издании установлено. Просмотр этой планши пока недоступен.</p>" : ""}
        <p class="btn-row">${library ? `<a class="btn" href="${E(library)}">Планша в библиотеке</a>` : ""}
        ${match.fund.map(key => `<a class="btn ghost" href="${fundLink(key)}">Запись фонда · ${E(key)}</a>`).join("")}</p>
        ${external(entity?.digital, "Цифровая запись источника") || "<p>Прямая ссылка на цифровой источник не указана.</p>"}</section>
      <details class="rc-panel" open><summary>Рисунок и авторство</summary>
        ${entity?.non_benoist ? "<p>В источнике эта работа включена в альбом без атрибуции Бенуа.</p>" : ""}
        ${roles ? `<ul>${roles}</ul>` : "<p>Роли в этой записи не указаны.</p>"}
        ${entity?.stone_inscription ? `<p>Подпись на камне: <q>${E(entity.stone_inscription)}</q></p>` : ""}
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
        ${specimens.length ? `<ul class="rc-list">${specimens.map(copy => `<li><b>${E(copy.institution)}</b><small>${E(copy.accession)} · ${E(copy.licence || "Лицензия не указана")}</small>${external(copy.url, "Запись музея")}</li>`).join("")}</ul>` : "<p>Связанный музейный экземпляр с шифром и ссылкой не указан.</p>"}</details>
      ${owned.length ? `<section class="rc-panel" id="rcPersonal"><h2>Мои записи в этом браузере</h2>
        <ul>${owned.map(item => `<li>${E(item.title)} · ${item.status === "want" ? "ищу" : "есть"} · состояние: ${E(item.state || "не знаю")}${item.h && item.w ? ` · наблюдение: ${E(item.h)} × ${E(item.w)} мм` : ""}</li>`).join("")}</ul>
        <p class="small">Это ваши наблюдения. Подлинность и совпадение тиража требуют отдельной сверки.</p><a href="#/mine">Открыть мою коллекцию</a></section>` : ""}
      ${B.dock({ href: "#/raisonne", t: "Все записи" }, { href: "#/mine", t: "Моя коллекция" })}</div>`;
  }

  const route = async (arg, reference = false) => {
    const hash = location.hash;
    let data;
    try { data = await load(); } catch {
      if (location.hash === hash) {
        B.setTitle("Научный каталог");
        B.app().innerHTML = '<section class="chead"><h1>Научный каталог</h1><p role="status">Каталог пока недоступен. Обновите страницу.</p><a href="#/mine">Моя коллекция</a></section>';
      }
      return;
    }
    if (location.hash !== hash) return;
    if (!arg && !reference) return index(data);
    if (!reference) return data.by.has(arg) ? detail(data, data.by.get(arg)) : B.notFound();
    const keys = unique([...(Object.hasOwn(data.crosswalk.reverse, arg) ? data.crosswalk.reverse[arg] : []),
      ...data.rows.filter(row => row.match.library?.lib_id === arg).map(row => row.id)]);
    const matches = keys.map(key => data.by.get(key)).filter(Boolean);
    if (matches.length === 1) return location.replace(workLink(matches[0].id));
    B.setTitle("Соответствия в научном каталоге");
    crumb("Соответствия");
    B.app().innerHTML = `<div class="page-enter rc"><section class="chead compact"><p class="eyebrow">${E(arg)}</p><h1>Соответствия в научном каталоге</h1>
      <p>${matches.length ? "У этой записи несколько соответствий. Откройте нужную карточку." : "Для этой записи пока нет соответствия."}</p></section>
      ${linkList(matches)}${B.dock({ href: "#/raisonne", t: "Поиск по каталогу" }, { href: "#/mine", t: "Моя коллекция" })}</div>`;
  };
  B.catalogueReference = id => "#/raisonne-ref/" + encodeURIComponent(id);
  B.routes.raisonne = route;
  B.routes["raisonne-ref"] = arg => route(arg, true);
})();
