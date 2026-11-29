/* Album library: shelf of books, each with cover/title (when the source has them), publisher data, table of contents by volume, the plates in the
 * edition's own order and a link from every plate to its work page. Replaces the single-album reader; same classes, same keyboard behaviour. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const J = (u) => fetch(u).then((r) => r.json());
  const cache = {};
  const album = (id) => cache[id] || (cache[id] = J(`albums/${id}.json`));

  async function viewShelf() {
    B.setTitle("Исторические альбомы"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Альбомы" }]);
    let X; try { X = await J("albums/index.json"); } catch (e) { return B.notFound(); }
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Книги целиком</p><h1>Исторические альбомы</h1><p class="lede">Листы в том порядке, в каком их напечатали, а не в нашей подборке. У каждого альбома указано, откуда известен порядок, кто издал и чего в открытых копиях не хватает.</p></section>
      <div class="exlist">${X.albums.map((a) => `<a class="exhall" href="#/album/${E(a.id)}/0"><img src="${E(a.cover)}" alt="" loading="lazy"><span class="cap"><span class="where">${E(a.years)} · ${E(a.publisher)}</span><b>${E(a.title)}</b><span class="hook">${a.n} листов · ${E(B.cut(a.holder, 80))}</span></span></a>`).join("")}</div>
      <div class="lt-tool" role="note"><span class="lt-legend">Что ещё готовится</span><p>«La Bretagne contemporaine», «Rome dans sa grandeur» и «Vues de Paris»: порядок листов подтвердят первичные каталоги (задача для Codex, автоматический импорт манифестов IIIF).</p></div>
      ${B.dock({ href: "#/halls", t: "Залы и выставки" }, { href: "#/", t: "Оглавление" })}</div>`;
  }

  async function viewAlbum(id, nStr) {
    let A; try { A = await album(id); } catch (e) { return B.notFound(); }
    const total = A.plates.length, n = Math.max(0, Math.min(total, Number(nStr) || 0));
    B.setTitle(A.title); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Альбомы", href: "#/albums" }, { t: A.title }]);
    const go = (k) => `#/album/${E(A.id)}/${k}`;
    const p = n ? A.plates[n - 1] : null;
    const vols = [...new Set(A.plates.map((q) => q.volume))];
    const toc = vols.map((v) => { const ps = A.plates.filter((q) => q.volume === v); return `<li><b>Том ${v}</b> · планши ${ps[0].n}–${ps[ps.length - 1].n} (${ps.length})${ps.slice(0, 1).map((q) => ` <a href="${go(A.plates.indexOf(q) + 1)}">открыть первую</a>`).join("")}</li>`; }).join("");
    const pub = `<dl class="facts"><dt>Полное название</dt><dd>${E(A.full_title)}</dd><dt>Издатель</dt><dd>${E(A.publisher)}</dd><dt>Год</dt><dd>${E(A.years)}</dd><dt>Копия</dt><dd>${E(A.holder)}</dd><dt>Порядок листов</dt><dd>${E(A.order_basis)}</dd><dt>Источник</dt><dd><a href="${E(B.safe(A.source_url))}" target="_blank" rel="noopener">страница издания ↗</a></dd></dl>`;
    const body = !p ? `<section class="spread albumcover"><p class="eyebrow">Обложка и титул</p>${A.covers.length ? `<div class="coverrow">${A.covers.map((c) => `<figure class="exfig"><img src="${E(c.image)}" alt="${E(c.title)}" loading="lazy" width="${c.w}" height="${c.h}"><figcaption class="excap"><b>${E(c.title)}</b><span class="small"><a href="${E(B.safe(c.record_url))}" target="_blank" rel="noopener">страница в библиотеке ↗</a></span></figcaption></figure>`).join("")}</div>` : '<p class="small">Обложка и титульный лист в открытых копиях не найдены. Показываем листы так, как их дают источники.</p>'}
        <h2>Издательские данные</h2>${pub}<p class="small">${E(A.attribution_note)}</p><p class="small">${E(A.coverage.note)}${A.coverage.plates_missing.length ? ` Не найдены листы: ${A.coverage.plates_missing.join(", ")}.` : ""}</p>
        <h2>Оглавление</h2><ol class="tocalb">${toc}</ol><p class="btn-row"><a class="btn" href="${go(1)}">Открыть первую планшу →</a></p></section>`
      : `<section class="spread albumplate"><figure class="lt-sheet"><div class="zoomwrap" id="zoomwrap" tabindex="0" aria-label="Планша крупно. Прокручивайте, чтобы рассмотреть детали"><img id="zoomimg" src="${E(p.image)}" alt="${E(p.title)}" width="${p.w}"></div>
        <div class="lt-tool zoomctl"><label for="zoomrange"><span class="lt-legend">Увеличение</span> <b id="zoomval">100%</b></label><input id="zoomrange" type="range" min="100" max="300" step="10" value="100"></div>
        <figcaption class="lt-imprint"><span class="l">Том ${p.volume}</span><span class="c">${E(p.rights)}</span><span class="r">${E(A.years)}</span></figcaption></figure>
        <p class="small">Подпись, название и имя художника напечатаны на самой планше: приблизьте её. Автора отдельной планши источник не называет. <a href="${E(B.safe(p.record_url))}" target="_blank" rel="noopener">Страница источника ↗</a></p>
        <p class="btn-row"><a class="btn ghost" href="#/art/${E(p.fund || "al-p" + String(p.n).padStart(3, "0") + (p.bis ? "b" : ""))}">Планша как отдельное произведение</a></p></section>`;
    B.app().innerHTML = `<div class="page-enter albumview"><section class="chead"><p class="eyebrow">${E(A.title)} · ${E(A.years)}</p><h1>${p ? E(p.title) + " из " + total : "Альбом"}</h1></section>${body}
      <div class="lt-tool albumnav"><label for="albumRange"><span class="lt-legend">Планша</span> <b id="albumVal">${n || "обложка"}</b></label><input id="albumRange" type="range" min="0" max="${total}" value="${n}" aria-label="Номер планши"></div>
      <div class="thumbrail" role="list" aria-label="Все планши">${A.plates.map((q, i) => `<a role="listitem" class="th2" href="${go(i + 1)}"${i + 1 === n ? ' aria-current="true"' : ""}><img src="${E(q.image)}" alt="${E(q.title)}" loading="lazy" width="80"><span>${q.n}${q.bis ? "b" : ""}</span></a>`).join("")}</div>
      ${B.dock(n < total ? { href: go(n + 1), t: n ? "Планша " + (n + 1) : "Первая планша", small: "Дальше" } : { href: "#/albums", t: "Все альбомы" }, n > 0 ? { href: go(n - 1), t: n > 1 ? "Планша " + (n - 1) : "Обложка" } : { href: "#/albums", t: "Альбомы" })}</div>`;
    const rail = document.querySelector(".thumbrail [aria-current]"); if (rail && rail.scrollIntoView) rail.scrollIntoView({ inline: "center", block: "nearest" });
    const rg = document.getElementById("albumRange"); rg.addEventListener("change", () => { location.hash = go(Number(rg.value)); });
    if (p) { const range = document.getElementById("zoomrange"), im = document.getElementById("zoomimg"), val = document.getElementById("zoomval"); range.addEventListener("input", () => { im.style.width = range.value + "%"; val.textContent = range.value + "%"; }); }
    window.__albumKey && document.removeEventListener("keydown", window.__albumKey);
    window.__albumKey = (e) => { if (!/^#\/album\//.test(location.hash) || /INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || "")) return; if (e.key === "ArrowRight" && n < total) location.hash = go(n + 1); if (e.key === "ArrowLeft" && n > 0) location.hash = go(n - 1); };
    document.addEventListener("keydown", window.__albumKey);
  }
  B.routes.albums = viewShelf; B.routes.album = (arg) => { const [a, b] = String(arg || "").split("/"); return viewAlbum(a, b); };
})();
