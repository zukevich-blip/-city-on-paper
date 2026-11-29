/* «Внутри исчезнувших пространств»: a walk through rooms known to us only through pictures. A step viewer (buttons, swipe, arrows), automatic
 * detail fragments of the current picture, and plans/sections only where an authentic source exists; otherwise the gap is stated. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.routes = B.routes || {};
  const E = (s) => B.esc(s);
  const J = (u) => fetch(u).then((r) => r.json());
  const tt = (w) => B.cut(String(w.t || w.to || "").replace(/\s+/g, " "), 70);
  const roles = (w) => (w.at ? w.at.roles.map(([n, r]) => n + (r ? ` (${r})` : "")).join("; ") : w.a);

  async function viewList() {
    B.setTitle("Внутри исчезнувших пространств"); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Внутри истории", href: "#/inside" }, { t: "Исчезнувшие пространства" }]);
    let L, g; try { [L, g] = await Promise.all([J("lost.json"), B.loadGallery()]); } catch (e) { return B.notFound(); }
    const cover = (s) => { const w = g.by.get((s.ids || [])[0]); return w ? w.i : null; };
    B.app().innerHTML = `<div class="page-enter"><section class="chead compact"><p class="eyebrow">Залы, известные по картинам</p><h1>Внутри исчезнувших пространств</h1><p class="lede">Пройдите по комнатам шаг за шагом, рассмотрите детали и сравните с планом там, где он есть. Чего нет в источниках, мы не достраиваем.</p></section>
      <div class="exlist">${L.spaces.map((s) => `<a class="exhall" href="#/lost/${E(s.id)}">${cover(s) ? `<img src="${E(cover(s))}" alt="" loading="lazy">` : ""}<span class="cap"><span class="where">${E(s.city)}</span><b>${E(s.title)}</b><span class="hook">${E(B.cut(s.lede, 150))}</span></span></a>`).join("")}</div>
      ${B.dock({ href: "#/time", t: "Машина времени", small: "Дальше" }, { href: "#/inside", t: "Внутри истории" })}</div>`;
  }

  async function viewSpace(id) {
    let L, g, I; try { [L, g, I] = await Promise.all([J("lost.json"), B.loadGallery(), J("inside.json")]); } catch (e) { return B.notFound(); }
    const sp = L.spaces.find((x) => x.id === id); if (!sp) return B.notFound();
    B.setTitle(sp.title); B.crumbs([{ t: "Книга", href: "#/" }, { t: "Внутри истории", href: "#/inside" }, { t: "Исчезнувшие", href: "#/lost" }, { t: sp.title }]);
    let steps = [], figs = [], missing = sp.missing || [];
    if (sp.kind === "dossier") {
      const d = I.buildings.find((b) => b.id === sp.dossier) || { facade: [], interior: [], plan: [], section: [], modern: [], extras: [], missing: [] };
      steps = [...d.facade, ...d.interior].map((i) => g.by.get(i)).filter(Boolean).map((w) => ({ img: w.i, title: tt(w), line: roles(w), src: `${w.m} · ${B.rightsShort(w.r)}`, link: "#/art/" + w.id }));
      figs = [...d.plan, ...d.section, ...d.extras].map((x) => ({ img: x.i, title: x.caption, line: "", src: `${x.credit} · ${x.licence || ""}`, link: x.page }));
      missing = d.missing;
    } else steps = sp.ids.map((i) => g.by.get(i)).filter(Boolean).map((w) => ({ img: w.i, title: tt(w), line: roles(w), src: `${w.m} · ${B.rightsShort(w.r)}`, link: "#/art/" + w.id }));
    if (!steps.length) return B.notFound();
    B.app().innerHTML = `<div class="page-enter lost"><section class="chead compact"><p class="eyebrow">${E(sp.city)} · ${steps.length} шагов</p><h1>${E(sp.title)}</h1><p class="lede">${E(sp.lede)}</p></section>
      <figure class="tmstage" id="lsStage" tabindex="0" aria-label="Шаг прохождения. Стрелки или свайп меняют шаг"><img class="tmimg on" id="lsA" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAACAkQBADs=" alt=""><img class="tmimg" id="lsB" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAACAkQBADs=" alt=""></figure>
      <div class="lsbar"><button class="btn ghost" id="lsPrev" type="button">← Назад</button><b id="lsNum" aria-live="polite"></b><button class="btn" id="lsNext" type="button">Дальше →</button></div>
      <p class="tmcap" id="lsCap"></p>
      <details class="lt-tool" id="lsDet"><summary>Рассмотреть детали (автоматические фрагменты)</summary><div id="lsCrops" class="lscrops"></div><div id="lsBig" class="lsbig" role="img" aria-label="Увеличенный фрагмент" hidden></div></details>
      ${figs.length ? `<h2>План, разрез, чертежи</h2><div class="insgrid">${figs.map((f) => `<figure class="exfig insfig"><img src="${E(f.img)}" alt="${E(B.cut(f.title, 100))}" loading="lazy"><figcaption class="excap"><b>${E(B.cut(f.title, 160))}</b><span class="small">${E(B.cut(f.src, 140))}</span></figcaption></figure>`).join("")}</div>` : ""}
      ${missing.length ? `<h2>Чего не хватает</h2><ul class="facts-list unk">${missing.map((m) => `<li>${E(m)}</li>`).join("")}</ul>` : ""}
      <p class="btn-row">${sp.time ? `<a class="btn" href="#/time/${E(sp.time)}">Это место сегодня →</a>` : ""}${sp.place ? `<a class="btn ghost" href="#/place/${E(sp.place)}">История места</a>` : ""}${sp.kind === "dossier" ? `<a class="btn ghost" href="#/inside/${E(sp.dossier)}">Досье здания</a>` : ""}</p>
      ${B.dock({ href: "#/lost", t: "Все пространства", small: "Дальше" }, { href: "#/inside", t: "Внутри истории" })}</div>`;
    const A = document.getElementById("lsA"), Bm = document.getElementById("lsB"), cap = document.getElementById("lsCap"), num = document.getElementById("lsNum"), crops = document.getElementById("lsCrops"), big = document.getElementById("lsBig");
    let cur = -1, front = A;
    const crop = (src, c, r, k) => { big.hidden = false; big.style.backgroundImage = `url('${src}')`; big.style.backgroundSize = `${k * 100}% ${k * 100}%`; big.style.backgroundPosition = `${(c / (k - 1)) * 100}% ${(r / (k - 1)) * 100}%`; };
    const show = (k) => {
      k = Math.max(0, Math.min(steps.length - 1, k)); if (k === cur) return; cur = k; const s = steps[k];
      const back = front === A ? Bm : A; back.src = s.img; back.alt = s.title; back.classList.add("on"); front.classList.remove("on"); front = back;
      num.textContent = `${k + 1} из ${steps.length}`; cap.innerHTML = `<b>${E(s.title)}</b><br><span class="small">${E(B.cut(s.line, 140))} · ${E(s.src)}${s.link ? ` · <a href="${E(B.safe(s.link))}"${/^http/.test(s.link) ? ' target="_blank" rel="noopener"' : ""}>подробнее ↗</a>` : ""}</span>`;
      big.hidden = true; crops.innerHTML = ""; const K = 3;
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { const b = document.createElement("button"); b.type = "button"; b.className = "lscrop"; b.setAttribute("aria-label", `Фрагмент ${r * 3 + c + 1}`); b.style.backgroundImage = `url('${s.img}')`; b.style.backgroundSize = `${K * 100}% ${K * 100 * 1}%`; b.style.backgroundPosition = `${(c / (K - 1)) * 100}% ${r === 0 ? 20 : 70}%`; b.addEventListener("click", () => crop(s.img, c, r === 0 ? 0.4 : 1.4, K)); crops.append(b); }
      document.getElementById("lsPrev").disabled = k === 0; document.getElementById("lsNext").disabled = k === steps.length - 1;
    };
    show(0);
    document.getElementById("lsPrev").addEventListener("click", () => show(cur - 1)); document.getElementById("lsNext").addEventListener("click", () => show(cur + 1));
    const st = document.getElementById("lsStage");
    st.addEventListener("keydown", (ev) => { if (ev.key === "ArrowRight") { show(cur + 1); ev.preventDefault(); } if (ev.key === "ArrowLeft") { show(cur - 1); ev.preventDefault(); } });
    let x0 = null; st.addEventListener("pointerdown", (ev) => { x0 = ev.clientX; }); st.addEventListener("pointerup", (ev) => { if (x0 !== null && Math.abs(ev.clientX - x0) > 40) show(cur + (ev.clientX < x0 ? 1 : -1)); x0 = null; });
  }

  B.routes.lost = (arg) => (arg ? viewSpace(arg) : viewList());
})();
