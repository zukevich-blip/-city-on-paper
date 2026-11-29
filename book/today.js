/* «Сегодня в музее»: a deterministic daily pick (same for everyone on a given date) and a private visitor diary kept only in this browser. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const J = (u) => fetch(u).then((r) => r.json());
  const day = () => { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5) + d.getFullYear() * 366; };
  const read = () => { try { return JSON.parse(localStorage.getItem("cop:visited") || "{}"); } catch (e) { return {}; } };

  async function view() {
    B.setTitle("Сегодня в музее"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Сегодня" }]);
    let g, R, L, T; try { [g, R, L, T] = await Promise.all([B.loadGallery(), J("journeys.json"), J("lost.json"), J("time.json")]); } catch (e) { return B.notFound(); }
    const d = day(), pool = g.works.filter((w) => w.w >= 800 && w.k !== "panorama" && w.set !== "album").sort((a, b) => a.id.localeCompare(b.id));
    const w = pool[(d * 7919) % pool.length], r = R.routes[d % R.routes.length], s = L.spaces[d % L.spaces.length], t = T.sites[(d * 13) % T.sites.length];
    const v = read(), got = (k, n) => (v[k] || []).length + " из " + n;
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">${E(new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long" }))}</p><h1>Сегодня в музее</h1><p class="lede">Подборка меняется каждый день и одинакова для всех. Возвращайтесь: маршрутов, пространств и мест хватит надолго.</p></section>
      <a class="exhall" href="#/art/${E(w.id)}"><img src="${E(w.i)}" alt="" loading="lazy"><span class="cap"><span class="where">Работа дня</span><b>${E(B.cut(String(w.t || w.to), 80))}</b><span class="hook">${E(B.cut(w.a, 80))}${w.d ? " · " + E(w.d) : ""}</span></span></a>
      <div class="tmgrid"><a class="tmcard" href="#/journey/${E(r.id)}"><b>Маршрут: ${E(r.title)}</b><span class="small">${r.stops.length} остановок</span></a><a class="tmcard" href="#/lost/${E(s.id)}"><b>Пространство: ${E(s.title)}</b><span class="small">${E(s.city)}</span></a><a class="tmcard" href="#/time/${E(t.id)}"><b>Место: ${E(t.name)}</b><span class="small">${t.eras.length} эпох</span></a></div>
      <h2>Ваш дневник</h2><p class="small">Хранится только в этом браузере, никуда не отправляется.</p>
      <ul class="facts-list"><li>Маршрутов пройдено: ${got("journey", R.routes.length)}</li><li>Пространств осмотрено: ${got("lost", L.spaces.length)}</li><li>Мест во времени изучено: ${got("time", T.sites.length)}</li></ul>
      <p class="btn-row"><button class="btn ghost" id="diaryReset" type="button">Очистить дневник</button></p>
      ${B.dock({ href: "#/cabinet", t: "Кабинет редкостей", small: "Дальше" }, { href: "#/", t: "Оглавление" })}</div>`;
    document.getElementById("diaryReset").addEventListener("click", () => { try { localStorage.removeItem("cop:visited"); } catch (e) { /* nothing stored */ } view(); });
  }
  B.routes.today = view;
})();
