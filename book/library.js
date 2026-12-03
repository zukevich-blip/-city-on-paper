/* «Библиотека Бенуа»: Charpentier albums read page by page. Album membership is shown apart from authorship; gaps stay gaps;
 * images load from the holder only as the visitor looks (IIIF tiles from Heidelberg, Commons thumbnails), never the whole album at once.
 * Data: library/index.json, library/<album>.json (tools/world/build_library.py). Routes: #/library, #/library/<album>, #/library/<album>/<key>. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const J = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const cache = {};
  const lib = (id) => cache[id] || (cache[id] = J(`library/${id}.json`).catch((e) => { delete cache[id]; throw e; }));
  const STD = [250, 330, 500, 960, 1280, 1920];
  const cw = (img, want) => { const cap = Math.min(want, img.w || want); return [...STD].reverse().find((x) => x <= cap) || STD[0]; };
  const thumb = (img, want) => (img.t === "local" ? (want > 500 ? img.full : img.src) : img.t === "iiif" ? `${img.s}/full/${Math.min(want, img.w || want)},/0/default.jpg` : img.thumb.replace("{w}", cw(img, want)));
  const tileSource = (img) => (img.t === "local" ? { type: "image", url: img.full } : img.t === "iiif" ? `${img.s}/info.json` : { type: "image", url: thumb(img, 1920) });
  const ROLE = { title_page: "Титульный лист", frontispiece: "Фронтиспис", intro_text_page: "Вводный текст", table_of_contents: "Оглавление книги", body_text_page: "Текст", section_title_or_half_title: "Титул раздела", lithograph_plate: "Планша", map_plate: "Карта" };
  const AU = {
    confirmed: "Подпись на камне или в источнике прочитана и приведена ниже.",
    pending: "Автор листа по подписи на камне не установлен: нужно увеличение нижних полей. Принадлежность к альбому авторства не доказывает.",
    non_benoist: "Лист входит в альбом, но его автор не Бенуа.",
    after_benoist: "Лист сделан по эскизу Феликса Бенуа; рисовал и литографировал другой художник (см. подпись).",
    unknown: "Листа нет в открытой копии.",
  };
  const ROLEWORD = { philippe_solo: "Филипп Бенуа: рисунок и литография", philippe_coauthored: "Филипп Бенуа участвовал вместе с другими мастерами", felix_solo: "Феликс Бенуа: рисунок и литография", felix_coauthored: "Феликс Бенуа участвовал вместе с другими мастерами", philippe_and_felix_joint: "совместная работа Филиппа и Феликса Бенуа; родство документально не доказано", both_brothers_joint: "совместная работа Филиппа и Феликса Бенуа; родство документально не доказано", non_benoist_album_plate: "не работа Бенуа", felix_sketch_coauthored: "по эскизу Феликса Бенуа", drawer: "рисовальщик", drawer_and_lithographer: "рисовальщик и литограф", drawer_plus_philippe_lithographer: "рисовал Феликс, литографировал Филипп Бенуа", non_benoist_coauthor_plate: "не работа Бенуа", croquis_original_only: "только эскиз" };

  // a thumbnail that cannot be fetched (holder rate limit, offline) becomes a quiet text tile instead of a broken-image icon
  const softImages = (root) => (root || document).querySelectorAll("img[data-lib]").forEach((im) => {
    const fail = () => { const t = document.createElement("span"); t.className = "lib-nocover"; t.setAttribute("role", "img"); t.setAttribute("aria-label", "Изображение не загрузилось"); t.textContent = "не загрузилось"; im.replaceWith(t); };
    if (im.complete && im.naturalWidth === 0 && im.currentSrc) fail(); else im.addEventListener("error", fail, { once: true });
  });
  const seqOf = (A) => (A.pages && A.pages.length ? A.pages.map((p) => ({ key: String(p.i), page: p, plate: p.plate ? A.plates.find((q) => q.k === String(p.plate)) : null })) : A.plates.filter((p) => !p.gap).map((p) => ({ key: p.slug, plate: p })));
  const plateHref = (A, p) => { if (A.pages && A.pages.length) { const pg = A.pages.find((x) => String(x.plate) === p.k); return pg ? `#/library/${A.id}/${pg.i}` : null; } return p.gap ? null : `#/library/${A.id}/${p.slug}`; };

  async function viewShelf() {
    B.setTitle("Библиотека Бенуа"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Библиотека Бенуа" }]);
    let X; try { X = await J("library/index.json"); } catch (e) { return B.notFound(); }
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Книги целиком</p><h1>Библиотека Бенуа</h1><p class="lede">Альбомы Шарпантье так, как они изданы. Принадлежность листа к альбому не означает, что его сделал Бенуа: авторство показано отдельно и только по источнику. Изображения подгружаются из собрания по мере просмотра.</p></section>
      <div class="exlist">${X.albums.map((a) => `<a class="exhall" href="#/library/${E(a.id)}">${a.cover ? `<img data-lib src="${E(thumb(a.cover, 500))}" alt="" loading="lazy" width="250">` : '<span class="lib-nocover" aria-hidden="true">нет изображения</span>'}<span class="cap"><span class="where">${E(a.year)}</span><b>${E(a.title)}</b><span class="what">${a.shown} из ${a.plates} планш показано${a.gaps ? `, ${a.gaps} не найдены` : ""}${a.pages ? `, ${a.pages} страниц` : ""}</span></span></a>`).join("")}</div>
      <div class="lt-tool" role="note"><span class="lt-legend">Как читать</span><p>Подпись на камне, титул и издатель приведены из источника. Если роль не названа, так и написано. Пробелы в оцифровке не заполняются догадками.</p></div>
      ${B.dock({ href: "#/benoist", t: "Листы Бенуа", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
    softImages();
  }

  function tocHtml(A) {
    const groups = []; // part -> section -> plates
    A.plates.forEach((p) => { let g = groups.find((x) => x.part === p.part); if (!g) groups.push((g = { part: p.part, secs: [] })); let s = g.secs.find((x) => x.sec === p.sec); if (!s) g.secs.push((s = { sec: p.sec, ps: [] })); s.ps.push(p); });
    return groups.map((g) => { const part = A.parts.find((x) => x.id === g.part); return `<h3>${E(part ? part.label : g.part)}</h3>${g.secs.map((s) => `${s.sec && s.sec !== (part && part.label) ? `<h4>${E(s.sec)}</h4>` : ""}<ol class="lib-tocl">${s.ps.map((p) => { const h = plateHref(A, p); return p.gap ? `<li class="lib-gap" aria-disabled="true"><span class="n">${E(p.n)}</span> нет в открытой копии</li>` : `<li><a href="${h || "#"}"><span class="n">${E(p.n)}</span> ${E(B.cut(p.t, 90))}${p.dup ? ` <span class="small">(${p.dup_of ? "тот же файл показан в альбоме Jersey" : "возможный повтор файла"})</span>` : ""}</a></li>`; }).join("")}</ol>`).join("")}`; }).join("");
  }

  async function viewAlbum(id) {
    let A; try { A = await lib(id); } catch (e) { return B.notFound(); }
    B.setTitle(A.title); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Библиотека Бенуа", href: "#/library" }, { t: A.title }]);
    const first = seqOf(A)[0], missing = A.plates.filter((p) => p.gap).map((p) => p.n);
    B.app().innerHTML = `<div class="page-enter albumview"><section class="chead"><p class="eyebrow">${E(A.year)} · ${E(A.imprint)}</p><h1>${E(A.title)}</h1><p class="lede">${E(A.full_title)}</p>${A.year_note ? `<p class="small">${E(A.year_note)}</p>` : ""}</section>
      ${A.covers && A.covers.length ? `<section class="spread albumcover"><p class="eyebrow">Обложки и титульные листы</p><div class="coverrow">${A.covers.map((c) => `<figure class="exfig">${c.page && !c.img.page ? `<a href="#/library/${E(A.id)}/${c.page}">` : `<a href="${E(B.safe(c.img.page || "#"))}" target="_blank" rel="noopener">`}<img data-lib src="${E(thumb(c.img, 330))}" alt="${E(c.label)}" loading="lazy" width="165"></a><figcaption>${E(c.label)}</figcaption></figure>`).join("")}</div></section>` : `<p class="small">Обложки и титул этой книги в открытых копиях не найдены.</p>`}
      <dl class="facts"><dt>Выходные данные</dt><dd>${E(A.imprint)}</dd><dt>Состав</dt><dd>${E(A.count_note)}</dd><dt>Источник изображений</dt><dd>${E(A.source.name)}. Права: ${E(A.source.rights)}.</dd>${A.catalogue_author_note ? `<dt>Авторство по каталогу</dt><dd>${E(A.catalogue_author_note)}</dd>` : ""}</dl>
      <div class="lt-tool" role="note"><span class="lt-legend">Принадлежность ≠ авторство</span><p>Здесь листы показаны по порядку издания. Кто нарисовал и кто литографировал конкретный лист, написано на самом листе и показано на его странице отдельно.</p></div>
      ${missing.length ? `<p class="small">Не найдены в открытой оцифровке: ${E(missing.join(", "))}. Содержание этих листов не восстанавливается по догадке.</p>` : ""}
      ${first ? `<p class="btn-row"><a class="btn" href="#/library/${E(A.id)}/${E(first.key)}">Открыть первую страницу →</a></p>` : ""}
      <h2>Оглавление</h2>${tocHtml(A)}
      ${B.dock(first ? { href: `#/library/${A.id}/${first.key}`, t: "Первая страница", small: "Читать" } : { href: "#/library", t: "Библиотека" }, { href: "#/library", t: "Все альбомы" })}</div>`;
    softImages();
  }

  async function viewPage(id, keyRaw) {
    let A; try { A = await lib(id); } catch (e) { return B.notFound(); }
    const seq = seqOf(A), at = seq.findIndex((x) => x.key === keyRaw);
    if (at < 0) { B.setTitle(A.title); B.crumbs([{ t: "Библиотека Бенуа", href: "#/library" }, { t: A.title, href: "#/library/" + A.id }]); B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><h1>Такой страницы нет</h1><p class="lede">В этом альбоме ${seq.length} страниц для чтения. <a href="#/library/${E(A.id)}">К оглавлению</a></p></section></div>`; return; }
    const cur = seq[at], pl = cur.plate, prev = seq[at - 1], next = seq[at + 1];
    const img = cur.page ? cur.page.img : pl.img;
    const label = pl ? `${pl.n}${pl.t ? ". " + pl.t : ""}` : `${ROLE[cur.page.role] || "Страница"}${cur.page.label ? " " + cur.page.label : ""}`;
    B.setTitle(`${A.title}: ${label}`); B.crumbs([{ t: "Библиотека Бенуа", href: "#/library" }, { t: A.title, href: "#/library/" + A.id }, { t: pl ? pl.n : "Страница " + cur.key }]);
    const part = A.parts.find((x) => x.id === (pl ? pl.part : cur.page.part));
    const au = pl ? pl.au : null;
    const roles = au ? [au.stone && `<li><b>Подпись на камне</b> <span>${E(au.stone)}</span></li>`, au.drawer && `<li><b>Рисунок</b> <span>${E(au.drawer)}</span></li>`, au.lith && `<li><b>Литография</b> <span>${E(au.lith)}</span></li>`, au.figs && `<li><b>Фигуры</b> <span>${E(au.figs)}</span></li>`, au.role && ROLEWORD[au.role] && `<li><b>Роль Бенуа</b> <span>${E(ROLEWORD[au.role])}</span></li>`].filter(Boolean).join("") : "";
    const fid = pl && !pl.gap ? pl.fund || `lib:${A.id}:${cur.key}` : null;
    const credit = pl && pl.credit ? `<p class="small">Загрузил на Commons: ${E(pl.credit.uploader_or_photographer || "не указано")}${pl.credit.licence ? ", " + E(pl.credit.licence) : ""}. Это загрузивший, а не автор листа.</p>` : "";
    B.app().innerHTML = `<div class="page-enter albumview libreader"><section class="chead compact"><p class="eyebrow">${E(A.title)} · ${E(A.year)}${part ? " · " + E(B.cut(part.label, 60)) : ""}</p><h1 id="libH" tabindex="-1">${E(label)}</h1></section>
      ${img ? B.sheetViewer({ image: thumb(img, 960), title: label }) : '<p class="lt-tool">Изображения этого листа в открытой копии нет.</p>'}
      <p class="small" id="libLive" aria-live="polite">${pl ? E(pl.n) + " из " + A.plates.length : "Страница " + (at + 1) + " из " + seq.length}</p>
      <section class="lib-au"><div class="lt-tool" role="note"><span class="lt-legend">Принадлежность ≠ авторство</span><p>Лист входит в альбом «${E(A.title)}». ${E(au ? (au.ocr_only && au.status === "confirmed" ? "Подпись распознана автоматически (OCR) и глазом ещё не сверена; приведена как предварительная." : au.status === "confirmed" && au.checked === false ? "Подпись приведена по пакету исследований (прочтение камня); нами она независимо ещё не сверена." : AU[au.status]) : "Это страница книги, не отдельная планша.")}</p></div>
        ${roles ? `<ul class="lsv-roles lib-roles">${roles}</ul>` : ""}${au && au.basis ? `<p class="small">Основание: ${E(au.basis)}.</p>` : ""}${pl && pl.variants ? `<div class="lt-tool lib-var" role="note"><span class="lt-legend">Два камня, три состояния планши</span><p>${E(pl.variants_note || "")}</p><ol class="lib-states">${pl.variants.map((v) => `<li><b>${E(v.label)}</b><br>${E(v.institution)}, ${E(v.shelfmark)}. Адрес на листе: ${E(v.address)}.<br>Подпись: <q>${E(v.stone)}</q><br><span class="small">${v.verified ? "Проверено нами" : "Не проверено нами"}: ${E(v.how)} Права: ${E(v.rights)}. <a href="${E(B.safe(v.url))}" target="_blank" rel="noopener">источник ↗</a>${v.link ? ` · <a href="${E(v.link)}">карточка в нашем фонде</a>` : ""}</span>${v.crop ? `<br><img data-lib class="lib-crop" src="${E(v.crop.s + "/" + v.crop.region + "/" + v.crop.w + ",/0/default.jpg")}" alt="Нижняя полоса планши с подписью: ${E(v.stone)}" loading="lazy" width="320">` : ""}${v.registration ? `<br><span class="small"><b>Наложение (наш расчёт):</b> изображение Heidelberg и этот оттиск сопоставлены по ${E(v.registration.good_matches)} совпадающим точкам, ${E(v.registration.inliers)} из них согласуются (${Math.round(v.registration.inlier_ratio * 100)} %), медианное расхождение ${E(v.registration.residual_median_px)} px. Это говорит, что композиция совпадает с точностью до штриха на этом разрешении; отличить второй камень той же композиции от первого по такому сравнению нельзя.</span>` : ""}${v.thumb ? `<br><img data-lib class="lib-crop" src="${E(v.thumb)}" alt="Раскрашенный оттиск Rijksmuseum RP-P-2015-26-1660" loading="lazy" width="160">` : ""}</li>`).join("")}</ol></div>` : ""}${au && au.note ? `<p class="small"><b>Расхождение или оговорка:</b> ${E(au.note)}</p>` : ""}</section>
      <p class="btn-row">${pl && pl.link ? `<a class="btn" href="${E(pl.link)}">Карточка листа в музее →</a>` : pl ? '<span class="small">Отдельной карточки в музее пока нет.</span>' : ""}${img && img.page ? `<a class="btn ghost" href="${E(B.safe(img.page))}" target="_blank" rel="noopener">Страница в библиотеке ↗</a>` : ""}</p>
      ${fid ? `<p class="small"><a href="${E(B.catalogueReference(fid))}">Сверить с научным каталогом</a></p>` : ""}
      ${fid && B.mineToggle ? B.mineToggle(fid, `${A.title}, ${pl.n}`) : ""}
      <p class="small">Права: ${E(img && img.lic ? img.lic : A.source.rights)}. Источник: ${E(A.source.name)}.${img && img.t === "iiif" ? " На изображениях библиотеки есть её колонтитул; мы их не обрезаем и не улучшаем." : img ? " Снимок книги с переплётом, полями и пятнами бумаги; изображение не обработано." : ""}${A.year_note ? " " + E(A.year_note) : ""}</p>${credit}
      <div class="thumbrail" role="list" aria-label="Все планши">${A.plates.filter((p) => !p.gap && p.img).map((p) => { const h = plateHref(A, p); const on = pl && p.k === pl.k; return h ? `<a role="listitem" class="th2" href="${h}"${on ? ' aria-current="true"' : ""}><img data-lib src="${E(thumb(p.img, 250))}" alt="" loading="lazy" width="48"><span>${E(p.k)}</span></a>` : ""; }).join("")}</div>
      ${B.dock(next ? { href: `#/library/${A.id}/${next.key}`, t: next.plate ? next.plate.n : "Дальше", small: "Дальше" } : { href: "#/library/" + A.id, t: "Оглавление" }, prev ? { href: `#/library/${A.id}/${prev.key}`, t: prev.plate ? prev.plate.n : "Назад", small: "Назад" } : { href: "#/library/" + A.id, t: "Оглавление" })}</div>`;
    if (img) B.sheetViewerMount({ image: thumb(img, 960), tileSource: tileSource(img) });
    if (B.mineWire) B.mineWire();
    softImages();
    const rail = document.querySelector(".thumbrail [aria-current]"); if (rail && rail.scrollIntoView) rail.scrollIntoView({ inline: "center", block: "nearest" });
    const h1 = document.getElementById("libH"); if (h1 && window.__libNav) h1.focus({ preventScroll: true });
    window.__libNav = true;
    if (next && next.plate && next.plate.img) { const im = new Image(); im.src = thumb(next.plate.img, 960); } // only the next poster, never tiles
    window.__libKey && document.removeEventListener("keydown", window.__libKey);
    window.__libKey = (e) => {
      if (!/^#\/library\/[^/]+\/[^/]+/.test(location.hash) || e.altKey || e.ctrlKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || "") || (e.target && e.target.closest && e.target.closest("#lsvStage"))) return;
      if (e.key === "ArrowRight" && next) location.hash = `#/library/${A.id}/${next.key}`; else if (e.key === "ArrowLeft" && prev) location.hash = `#/library/${A.id}/${prev.key}`;
    };
    document.addEventListener("keydown", window.__libKey);
  }

  B.routes.library = (arg) => { const [a, k] = String(arg || "").split("/"); if (!a) return viewShelf(); return k ? viewPage(a, k) : viewAlbum(a); };
})();
