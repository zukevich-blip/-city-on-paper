const relative = path => new URL(path, import.meta.url);
import { appendResearch, backupResearch, history, restoreResearch } from "./history.js";

function canvas(width, height) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
}

async function decode(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const max = Math.max(image.naturalWidth, image.naturalHeight);
  if (max > 16000 || image.naturalWidth * image.naturalHeight > 64_000_000) throw Error("dimensions");
  const scale = Math.min(1, 1000 / max);
  const resized = canvas(Math.max(1, Math.round(image.naturalWidth * scale)), Math.max(1, Math.round(image.naturalHeight * scale)));
  resized.getContext("2d").drawImage(image, 0, 0, resized.width, resized.height);
  return resized;
}

function hashes(photo) {
  const sample = canvas(9, 8), ctx = sample.getContext("2d", { willReadFrequently: true });
  const results = [];
  for (const degrees of [0, 90, 180, 270]) {
    const quarter = degrees % 180 !== 0;
    ctx.save();
    ctx.translate(4.5, 4);
    ctx.scale(quarter ? 8 : 9, quarter ? 9 : 8);
    ctx.rotate(degrees * Math.PI / 180);
    const w = photo.width * 0.84, h = photo.height * 0.84;
    ctx.drawImage(photo, (photo.width - w) / 2, (photo.height - h) / 2, w, h, -0.5, -0.5, 1, 1);
    ctx.restore();
    const data = ctx.getImageData(0, 0, 9, 8).data;
    const gray = i => 0.299 * data[4 * i] + 0.587 * data[4 * i + 1] + 0.114 * data[4 * i + 2];
    let code = "";
    for (let y = 0; y < 8; y++) {
      let mask = 0;
      for (let x = 0; x < 8; x++) mask = (mask << 1) | Number(gray(9 * y + x) > gray(9 * y + x + 1));
      code += mask.toString(16).padStart(2, "0");
    }
    results.push(code);
  }
  return results;
}

function request(worker, photo, target) {
  const data = input => {
    const { width, height } = input;
    return { width, height, pixels: input.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, width, height).data };
  };
  const message = { id: 1, photo: data(photo), target: target ? data(target) : null, hashes: target ? [] : hashes(photo) };
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("timeout")), 45000);
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (data.error) reject(Error("vision"));
      else resolve(data);
    };
    worker.onerror = () => { clearTimeout(timer); reject(Error("worker")); };
    worker.postMessage(message, [message.photo.pixels.buffer, ...(message.target ? [message.target.pixels.buffer] : [])]);
  });
}

async function recognize(source, topPercent, bottomPercent) {
  if (!window.Tesseract) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = relative("vendor/tesseract.min.js");
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }
  const vendor = relative("vendor/");
  const worker = await window.Tesseract.createWorker("fra", 1, {
    workerPath: new URL("worker.min.js", vendor).href, langPath: vendor.href,
    corePath: new URL("tesseract-core-lstm.wasm.js", vendor).href,
    workerBlobURL: false, cacheMethod: "none",
  });
  try {
    const top = Math.round(source.height * topPercent / 100);
    const height = Math.max(1, Math.round(source.height * bottomPercent / 100) - top);
    const scale = Math.min(2, 1700 / Math.max(source.width, height));
    const crop = canvas(Math.round(source.width * scale), Math.round(height * scale));
    const ctx = crop.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, crop.width, crop.height);
    ctx.drawImage(source, 0, top, source.width, height, 0, 0, crop.width, crop.height);
    await worker.setParameters({ tessedit_pageseg_mode: window.Tesseract.PSM.SPARSE_TEXT });
    const { data } = await worker.recognize(crop);
    return { text: data.text.trim(), confidence: data.confidence };
  } finally { await worker.terminate(); }
}

export function mount(host, B, specimenId) {
  host.innerHTML = `<h2>Фотография и музейный образец</h2>
    <label>Мой экземпляр <select data-specimen><option value="">Выберите экземпляр</option></select></label>
    <p class="small"><a href="#/mine">Добавить лист в мою коллекцию</a></p>
    <details data-saved><summary>Сохранённые исследования</summary><div data-saved-list></div>
      <button class="btn ghost" type="button" data-backup>Скачать резервную копию исследований</button>
      <label>Восстановить исследования <input type="file" data-restore accept="application/json,.json"></label>
      <p class="small">Копия содержит наблюдения и результаты, фотографии хранятся отдельно.</p>
      <p data-backup-status role="status"></p></details>
    <label>Фотография листа <input type="file" accept="image/*"></label>
    <p class="small">До 20 МБ. Лучше фотографировать весь лист при равномерном освещении.</p>
    <p data-progress role="status"></p><div data-preview></div><div data-results></div>
    <section data-comparison hidden><h3>Сравнение</h3><p data-fit></p>
      <div data-visual></div>
      <label>Изображение <select data-mode><option value="overlay">Наложение</option><option value="difference">Карта различий</option></select></label>
      <label>Прозрачность фотографии <input data-alpha type="range" min="0" max="100" value="50"></label>
      <p data-links class="btn-row"></p><div data-evidence></div>
      <p class="small">Оцените поля, бумагу и подписи отдельно. Размер в пикселях не позволяет определить размер листа в миллиметрах.</p>
      <fieldset><legend>Область OCR · от верхнего края листа</legend>
        <label>Начало полосы, % <input data-from type="number" min="0" max="96" value="80"></label>
        <label>Конец полосы, % <input data-to type="number" min="4" max="100" value="100"></label></fieldset>
      <p><button type="button" class="btn ghost" data-ocr>Прочитать французскую надпись</button></p>
      <label>Текст надписи <textarea data-inscription rows="3" maxlength="4000"></textarea></label>
      <p data-ocr-status role="status" class="small"></p>
      <form data-record><fieldset><legend>Мои наблюдения</legend>
        <label>Высота листа, мм <input name="height" type="number" min="1" max="5000"></label>
        <label>Ширина листа, мм <input name="width" type="number" min="1" max="5000"></label>
        <label>Поля, издание, камень и состояние <textarea name="notes" rows="4" maxlength="8000"></textarea></label>
        <button class="btn" type="submit">Сохранить исследование</button>
        <p data-save role="status"></p>
      </fieldset></form></section>`;
  const find = selector => host.querySelector(selector);
  const progress = find("[data-progress]"), results = find("[data-results]"), comparison = find("[data-comparison]");
  const visual = find("[data-visual]"), fit = find("[data-fit]"), alpha = find("[data-alpha]"), mode = find("[data-mode]");
  const form = find("[data-record]"), inscription = find("[data-inscription]"), save = find("[data-save]");
  let worker, photo, selected, alignment, target, overlay, observation, ticket = 0;
  const active = version => host.isConnected && version === ticket;
  const stop = () => { worker?.terminate(); worker = null; };
  window.addEventListener("hashchange", stop, { once: true });
  const createWorker = () => new Worker(relative("vision.js"));
  const specimen = find("[data-specimen]");
  const specimens = new Map(B.mineSpecimens().map(row => [row.id, row]));
  for (const row of specimens.values()) specimen.add(new Option(row.title || row.id, row.id));
  if (specimens.has(specimenId)) specimen.value = specimenId;
  const backupStatus = find("[data-backup-status]");
  find("[data-backup]").onclick = () => {
    try {
      const url = URL.createObjectURL(new Blob([backupResearch()], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "benoist-research-backup.json";
      host.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { backupStatus.textContent = "Не удалось сохранить копию исследований."; }
  };
  find("[data-restore]").onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 8_000_000) throw Error("file size");
      const text = await file.text();
      if (!host.isConnected) return;
      const count = restoreResearch(text);
      backupStatus.textContent = `Добавлено исследований: ${count}. Предыдущая история сохранена.`;
      listRecords();
    } catch { backupStatus.textContent = "Не удалось импортировать копию. Существующая история сохранена."; }
    finally { event.target.value = ""; }
  };

  function listRecords() {
    const list = find("[data-saved-list]");
    let values;
    try { values = history().filter(row => !specimen.value || row.specimenId === specimen.value || !row.specimenId); }
    catch { list.textContent = "Сохранённые исследования недоступны."; return; }
    list.replaceChildren();
    if (!values.length) { list.textContent = "Сохранённых исследований пока нет."; return; }
    for (const item of values) {
      const card = document.createElement("details"), title = document.createElement("summary");
      title.textContent = `${item.specimenTitle || "Экземпляр не указан"} · ${item.title}`;
      card.append(title);
      const body = document.createElement("p");
      body.textContent = [item.recorded.slice(0, 19).replace("T", " "), item.height && item.width ? `${item.height} × ${item.width} мм` : "", item.inscription, item.notes, item.registration && `Точки совмещения: ${item.registration.inliers} из ${item.registration.candidates}`].filter(Boolean).join(" · ");
      card.append(body);
      list.append(card);
    }
  }
  listRecords();
  specimen.onchange = () => { listRecords(); fillFields(); };

  async function renderEvidence(id, version) {
    const output = find("[data-evidence]");
    output.replaceChildren();
    const [evidence, model] = await Promise.all([
      B.catalogueEvidence(id).catch(() => []),
      B.sheetModel().then(data => data[id]).catch(() => null),
    ]);
    if (!active(version)) return;
    for (const record of evidence) {
      const section = document.createElement("details"), title = document.createElement("summary");
      title.textContent = record.title;
      section.append(title);
      for (const line of [
        record.inscription && `Подпись в источнике — ${record.inscription}. ${record.evidence}`,
        record.editions.length && `Издания — ${record.editions.join(" · ")}`,
        record.stones.length && `Варианты подписей на камне — ${record.stones.join(" · ")}. Степень проверки указана в карточке.`,
      ].filter(Boolean)) {
        const para = document.createElement("p");
        para.textContent = line;
        section.append(para);
      }
      const a = document.createElement("a");
      a.href = record.link;
      a.textContent = "Источники, издания и состояния в научном каталоге";
      section.append(a);
      output.append(section);
    }
    if (model?.physical?.measurements?.length) {
      const line = document.createElement("p");
      line.textContent = model.physical.measurements.map(m => `${m.height_mm} × ${m.width_mm} мм · ${m.source_name}`).join(" / ");
      output.append(line);
    }
  }

  function redraw() {
    if (!overlay) return;
    const ctx = overlay.getContext("2d");
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(target, 0, 0);
    ctx.globalAlpha = mode.value === "difference" ? 1 : Number(alpha.value) / 100;
    ctx.globalCompositeOperation = mode.value === "difference" ? "difference" : "source-over";
    ctx.drawImage(alignment, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
  mode.onchange = alpha.oninput = redraw;

  async function compare(row) {
    const version = ++ticket;
    stop();
    selected = row;
    comparison.hidden = true;
    overlay = alignment = observation = null;
    find("[data-evidence]").replaceChildren();
    visual.replaceChildren();
    progress.textContent = "Совмещаем композиции…";
    try {
      const url = new URL(row.image, document.baseURI);
      if (url.origin !== location.origin) throw Error("rights");
      const reference = await decode(url.href);
      if (!active(version)) return;
      target = reference;
      worker = createWorker();
      const start = performance.now();
      const { result, heapBytes } = await request(worker, photo, target);
      if (!active(version)) return;
      stop();
      progress.dataset.alignMs = String(Math.round(performance.now() - start));
      progress.dataset.alignHeap = String(heapBytes || "");
      fit.textContent = result
        ? `Совпало ${result.inliers} из ${result.matches} точек. Медианное расхождение ${result.residual.toFixed(1)} пикселя в масштабе сравнения.`
        : "Устойчивое совмещение не найдено. Ниже музейный образец для ручной сверки.";
      if (result) {
        observation = { inliers: result.inliers, candidates: result.matches, residualPx: result.residual };
        alignment = canvas(result.width, result.height);
        alignment.getContext("2d").putImageData(new ImageData(result.pixels, result.width, result.height), 0, 0);
        overlay = canvas(result.width, result.height);
        overlay.setAttribute("role", "img");
        overlay.setAttribute("aria-label", "Музейный образец и совмещённая фотография");
        visual.append(overlay);
        redraw();
      } else {
        target.setAttribute("role", "img");
        target.setAttribute("aria-label", "Музейный образец");
        visual.append(target);
      }
      alpha.disabled = mode.disabled = !result;
      const routes = await fetch("catalogue/sheet-routes.json").then(r => r.json()).catch(() => ({}));
      if (!active(version)) return;
      const sheet = Object.hasOwn(routes, row.id);
      find("[data-links]").innerHTML = `<a class="btn ghost" href="#/${sheet ? "sheet" : "art"}/${encodeURIComponent(sheet ? routes[row.id] : row.id)}">Музейный образец, OpenSeadragon и размеры</a>
        <a class="btn ghost" href="${B.esc(B.catalogueReference(row.id))}">Сверить издания, камни и состояния</a>`;
      fillFields();
      find("[data-ocr-status]").textContent = "";
      save.textContent = "";
      comparison.hidden = false;
      progress.textContent = row.title;
      renderEvidence(row.id, version);
    } catch {
      if (active(version)) { stop(); progress.textContent = "Не удалось открыть или совместить музейный образец."; }
    }
  }

  find('input[type="file"]').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    const version = ++ticket;
    stop();
    comparison.hidden = true;
    results.replaceChildren();
    find("[data-preview]").replaceChildren();
    if (file.size > 20_000_000 || !/^image\/(jpeg|png|webp|avif|heif|heic)$/.test(file.type)) {
      progress.textContent = "Выберите изображение до 20 МБ.";
      return;
    }
    progress.textContent = "Ищем сходство с работами Бенуа…";
    const objectURL = URL.createObjectURL(file);
    try {
      const decoded = await decode(objectURL);
      if (!active(version)) return;
      photo = decoded;
      photo.setAttribute("role", "img");
      photo.setAttribute("aria-label", "Ваша фотография");
      find("[data-preview]").append(photo);
      worker = createWorker();
      const start = performance.now();
      const { result, heapBytes } = await request(worker, photo);
      if (!active(version)) return;
      stop();
      progress.dataset.searchMs = String(Math.round(performance.now() - start));
      progress.dataset.searchHeap = String(heapBytes || "");
      progress.textContent = "Возможные совпадения. Выберите образец для проверки.";
      const list = document.createElement("ol");
      list.className = "rc-list";
      for (const row of result) {
        const item = document.createElement("li"), button = document.createElement("button");
        button.type = "button";
        button.className = "btn ghost";
        button.dataset.id = row.id;
        button.onclick = () => compare(row);
        const thumb = new Image(96, 72);
        thumb.src = new URL(row.preview, document.baseURI);
        thumb.loading = "lazy";
        thumb.alt = "";
        button.append(thumb, document.createTextNode(row.title));
        item.append(button);
        list.append(item);
      }
      results.append(list);
    } catch {
      if (active(version)) { stop(); progress.textContent = "Не удалось обработать фотографию в этом браузере."; }
    } finally { URL.revokeObjectURL(objectURL); }
  };

  const ocr = find("[data-ocr]");
  ocr.onclick = async () => {
    const version = ticket, status = find("[data-ocr-status]");
    const from = find("[data-from]"), to = find("[data-to]");
    const start = from.valueAsNumber, end = to.valueAsNumber;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > 100 || end - start < 4) {
      status.textContent = "Укажите начало и конец полосы от 0 до 100%. Высота полосы не менее 4%.";
      return;
    }
    ocr.disabled = true;
    status.textContent = "Распознаём надпись локально…";
    try {
      const { text, confidence } = await recognize(alignment || photo, start, end);
      if (!active(version)) return;
      inscription.value = text.slice(0, 4000);
      status.textContent = text
        ? `Предварительный OCR. Оценка движка ${Math.round(confidence)}%. Сверьте с фотографией и музейной записью.`
        : "Разборчивый текст не найден. Можно вписать надпись вручную.";
    } catch { if (active(version)) status.textContent = "OCR недоступен. Можно вписать надпись вручную."; }
    finally { ocr.disabled = false; }
  };
  function fillFields() {
    const owner = specimens.get(specimen.value);
    let prior;
    try { prior = owner && history().find(row => row.specimenId === owner.id && row.museumId === selected?.id); } catch { prior = null; }
    form.elements.height.value = prior?.height || "";
    form.elements.width.value = prior?.width || "";
    form.elements.notes.value = prior?.notes || "";
    inscription.value = prior?.inscription || "";
    save.textContent = "";
  }

  form.onsubmit = event => {
    event.preventDefault();
    if (!selected) return;
    const owner = specimens.get(specimen.value);
    if (!owner) { save.textContent = "Выберите собственный экземпляр из личной коллекции."; specimen.focus(); return; }
    try {
      appendResearch({
        specimenId: owner.id, specimenTitle: owner.title, museumId: selected.id, title: selected.title,
        height: form.elements.height.value, width: form.elements.width.value,
        notes: form.elements.notes.value, inscription: inscription.value,
        registration: observation,
      });
      save.textContent = "Исследование сохранено на этом устройстве.";
      listRecords();
    } catch { save.textContent = "Не удалось сохранить исследование."; }
  };
}
