const relative = path => new URL(path, import.meta.url);
import { appendResearch, backupResearch, history, restoreResearch } from "./history.js";

function canvas(width, height) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
}

async function decode(url, signal) {
  const image = new Image();
  try {
    image.src = url;
    await interrupt(image.decode(), signal);
    const max = Math.max(image.naturalWidth, image.naturalHeight);
    if (max > 16000 || image.naturalWidth * image.naturalHeight > 64_000_000) throw Error("dimensions");
    const scale = Math.min(1, 1000 / max);
    const resized = canvas(Math.max(1, Math.round(image.naturalWidth * scale)), Math.max(1, Math.round(image.naturalHeight * scale)));
    resized.getContext("2d").drawImage(image, 0, 0, resized.width, resized.height);
    return resized;
  } finally { image.removeAttribute("src"); }
}

const validPhoto = file => file.size <= 20_000_000 && /^image\/(jpeg|png|webp|avif|heif|heic)$/.test(file.type);

async function originalCrop(file, { left, right, top, bottom }, signal) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await interrupt(image.decode(), signal);
    const x = Math.floor(image.naturalWidth * left / 100);
    const y = Math.floor(image.naturalHeight * top / 100);
    const width = Math.ceil(image.naturalWidth * right / 100) - x;
    const height = Math.ceil(image.naturalHeight * bottom / 100) - y;
    if (image.naturalWidth * image.naturalHeight > 64_000_000 ||
        width * height > 4_000_000 || Math.max(width, height) > 6000) throw Error("crop");
    const crop = canvas(width, height);
    const ctx = crop.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
    return crop;
  } finally {
    image.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

function interrupt(promise, signal) {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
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

function request(worker, photo, target, signal) {
  const pixels = input => {
    const { width, height } = input;
    return { width, height, pixels: input.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, width, height).data };
  };
  const message = { id: 1, photo: pixels(photo), target: target ? pixels(target) : null, hashes: target ? [] : hashes(photo) };
  let timer;
  const response = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(Error("timeout")), 45000);
    worker.onmessage = ({ data }) => data.error ? reject(Error("vision")) : resolve(data);
    worker.onerror = () => reject(Error("worker"));
    worker.postMessage(message, [message.photo.pixels.buffer, ...(message.target ? [message.target.pixels.buffer] : [])]);
  });
  return interrupt(response, signal).finally(() => {
    clearTimeout(timer);
    worker.onmessage = worker.onerror = null;
  });
}

let tesseractScript;
async function recognize(crop, signal) {
  if (!window.Tesseract) {
    tesseractScript ||= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = relative("vendor/tesseract.min.js");
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    }).catch(error => { tesseractScript = null; throw error; });
    await interrupt(tesseractScript, signal);
  }
  signal.throwIfAborted();
  const vendor = relative("vendor/");
  const started = window.Tesseract.createWorker("fra", 1, {
    workerPath: new URL("worker.min.js", vendor).href, langPath: vendor.href,
    corePath: new URL("tesseract-core-lstm.wasm.js", vendor).href,
    workerBlobURL: false, cacheMethod: "none",
  });
  // The library exposes its worker only when initialization has completed.
  started.then(worker => { if (signal.aborted) return worker.terminate(); }).catch(() => {});
  const worker = await interrupt(started, signal);
  try {
    await interrupt(worker.setParameters({ tessedit_pageseg_mode: window.Tesseract.PSM.SPARSE_TEXT }), signal);
    const { data } = await interrupt(worker.recognize(crop), signal);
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
    <label>Фотография листа <input data-sheet-photo type="file" accept="image/*"></label>
    <button class="btn ghost" type="button" data-unidentified>Исследовать без музейного образца</button>
    <button class="btn ghost" type="button" data-cancel hidden>Отменить обработку</button>
    <p class="small">До 20 МБ. Лучше фотографировать весь лист при равномерном освещении.</p>
    <p data-progress role="status"></p><div data-preview></div><div data-results></div>
    <section data-comparison hidden><h3>Сравнение</h3><p data-fit></p>
      <div data-visual></div>
      <label>Изображение <select data-mode><option value="overlay">Наложение</option><option value="difference">Карта различий</option></select></label>
      <label>Прозрачность фотографии <input data-alpha type="range" min="0" max="100" value="50"></label>
      <p data-links class="btn-row"></p><div data-evidence></div>
      <p class="small">Оцените поля, бумагу и подписи отдельно. Размер в пикселях не позволяет определить размер листа в миллиметрах.</p>
      <fieldset><legend>Оригинальный снимок для просмотра и OCR</legend>
        <label>Снимок <select data-source><option value="sheet">Лист целиком</option><option value="caption">Подпись</option><option value="margin">Поля</option><option value="back">Оборот</option></select></label>
        <label>Снять подпись отдельно <input data-detail="caption" type="file" accept="image/*" capture="environment"></label>
        <label>Снять поля отдельно <input data-detail="margin" type="file" accept="image/*" capture="environment"></label>
        <label>Снять оборот отдельно <input data-detail="back" type="file" accept="image/*" capture="environment"></label>
        <p class="small">Координаты фрагмента задаются в процентах от края исходного снимка. При просмотре 100% один пиксель снимка занимает один пиксель холста.</p>
        <label>Левая граница, % <input data-left type="number" min="0" max="99" value="0"></label>
        <label>Правая граница, % <input data-right type="number" min="1" max="100" value="100"></label>
        <label>Начало полосы, % <input data-from type="number" min="0" max="96" value="80"></label>
        <label>Конец полосы, % <input data-to type="number" min="4" max="100" value="100"></label></fieldset>
      <p class="btn-row"><button type="button" class="btn ghost" data-fragment>Открыть фрагмент 100%</button>
        <button type="button" class="btn ghost" data-ocr>Прочитать французскую надпись</button></p>
      <div data-original class="collector-original" tabindex="0" aria-label="Полноразмерный фрагмент" hidden></div>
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
  let worker, photo, selected, alignment, target, overlay, observation, inscriptionSource = "", vision, detailOperation, ticket = 0;
  const originals = new Map();
  const cancel = find("[data-cancel]"), originalView = find("[data-original]");
  const active = version => host.isConnected && version === ticket;
  const stop = () => { vision?.abort(); vision = null; worker?.terminate(); worker = null; };
  const clearOriginal = () => {
    const old = originalView.querySelector("canvas");
    if (old) old.width = old.height = 0;
    originalView.replaceChildren();
    originalView.hidden = true;
  };
  const cancelDetail = () => { detailOperation?.abort(); detailOperation = null; };
  cancel.onclick = () => {
    ticket++;
    stop();
    cancelDetail();
    cancel.hidden = true;
    find("[data-ocr]").disabled = find("[data-fragment]").disabled = false;
    progress.textContent = "Обработка отменена.";
    find("[data-ocr-status]").textContent = "";
  };
  window.addEventListener("hashchange", () => {
    stop();
    cancelDetail();
    originals.clear();
    clearOriginal();
    for (const surface of [photo, target, alignment, overlay]) if (surface) surface.width = surface.height = 0;
    photo = alignment = target = overlay = null;
  }, { once: true });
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
  find("[data-unidentified]").onclick = () => {
    ticket++;
    stop();
    cancelDetail();
    clearOriginal();
    cancel.hidden = true;
    selected = { id: "", title: "Образец не выбран" };
    overlay = alignment = observation = null;
    visual.replaceChildren();
    find("[data-links]").replaceChildren();
    find("[data-evidence]").replaceChildren();
    fit.textContent = "Лист можно описать или прочитать его надписи без выбора музейного образца.";
    alpha.disabled = mode.disabled = true;
    fillFields();
    ocr.disabled = fragment.disabled = false;
    ocrStatus.textContent = "";
    comparison.hidden = false;
  };

  async function compare(row) {
    const version = ++ticket;
    stop();
    cancelDetail();
    clearOriginal();
    cancel.hidden = false;
    selected = row;
    find("[data-ocr]").disabled = find("[data-fragment]").disabled = false;
    comparison.hidden = true;
    overlay = alignment = observation = null;
    find("[data-evidence]").replaceChildren();
    visual.replaceChildren();
    progress.textContent = "Совмещаем композиции…";
    const operation = vision = new AbortController();
    try {
      const url = new URL(row.image, document.baseURI);
      if (url.origin !== location.origin) throw Error("rights");
      const reference = await decode(url.href, operation.signal);
      if (!active(version)) return;
      target = reference;
      worker = createWorker();
      const start = performance.now();
      const { result, heapBytes } = await request(worker, photo, target, operation.signal);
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
    } finally { if (active(version)) cancel.hidden = true; }
  }

  find("[data-sheet-photo]").onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    const version = ++ticket;
    stop();
    cancelDetail();
    clearOriginal();
    originals.clear();
    find("[data-source]").value = "sheet";
    for (const input of host.querySelectorAll("[data-detail]")) input.value = "";
    comparison.hidden = true;
    results.replaceChildren();
    find("[data-preview]").replaceChildren();
    if (!validPhoto(file)) {
      cancel.hidden = true;
      progress.textContent = "Выберите изображение до 20 МБ.";
      return;
    }
    originals.set("sheet", file);
    cancel.hidden = false;
    progress.textContent = "Ищем сходство с работами Бенуа…";
    const objectURL = URL.createObjectURL(file);
    const operation = vision = new AbortController();
    try {
      const decoded = await decode(objectURL, operation.signal);
      if (!active(version)) return;
      photo = decoded;
      photo.setAttribute("role", "img");
      photo.setAttribute("aria-label", "Ваша фотография");
      find("[data-preview]").append(photo);
      worker = createWorker();
      const start = performance.now();
      const { result, heapBytes } = await request(worker, photo, null, operation.signal);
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
    } finally { URL.revokeObjectURL(objectURL); if (active(version)) cancel.hidden = true; }
  };

  const ocr = find("[data-ocr]"), fragment = find("[data-fragment]"), source = find("[data-source]");
  const ocrStatus = find("[data-ocr-status]");
  const bounds = () => Object.fromEntries([["left","left"], ["right","right"], ["top","from"], ["bottom","to"]]
    .map(([axis, name]) => [axis, find(`[data-${name}]`).valueAsNumber]));
  function switchSource() {
    cancelDetail();
    clearOriginal();
    cancel.hidden = true;
    ocr.disabled = fragment.disabled = false;
    find("[data-left]").value = 0;
    find("[data-right]").value = 100;
    find("[data-from]").value = source.value === "sheet" ? 80 : 0;
    find("[data-to]").value = 100;
    ocrStatus.textContent = "";
  }
  source.onchange = switchSource;
  for (const input of host.querySelectorAll("[data-detail]")) input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    if (!validPhoto(file)) { ocrStatus.textContent = "Выберите изображение до 20 МБ."; return; }
    originals.set(input.dataset.detail, file);
    source.value = input.dataset.detail;
    switchSource();
  };

  async function inspect(recognizeText) {
    const file = originals.get(source.value);
    const region = bounds();
    if (!file) { ocrStatus.textContent = "Сначала добавьте этот снимок."; return; }
    if (!Object.values(region).every(value => value >= 0 && value <= 100) ||
        region.right <= region.left || region.bottom <= region.top) {
      ocrStatus.textContent = "Проверьте границы фрагмента от 0 до 100%.";
      return;
    }
    const operation = detailOperation = new AbortController();
    const { signal } = operation;
    cancel.hidden = false;
    ocr.disabled = fragment.disabled = true;
    clearOriginal();
    ocrStatus.textContent = "Читаем исходный фрагмент локально…";
    try {
      const crop = await originalCrop(file, region, signal);
      signal.throwIfAborted();
      crop.setAttribute("role", "img");
      crop.setAttribute("aria-label", "Фрагмент исходного снимка");
      originalView.append(crop);
      originalView.hidden = false;
      const size = `${crop.width} × ${crop.height} px в исходном разрешении.`;
      ocrStatus.textContent = size;
      if (!recognizeText) return;
      const { text, confidence } = await recognize(crop, signal);
      signal.throwIfAborted();
      inscription.value = text.slice(0, 4000);
      inscriptionSource = source.value;
      ocrStatus.textContent = text
        ? `Предварительный OCR. Оценка движка ${Math.round(confidence)}%. Сверьте с фотографией и музейной записью. ${size}`
        : `Разборчивый текст не найден. ${size}`;
    } catch (error) {
      if (!signal.aborted) ocrStatus.textContent = error.message === "crop"
        ? "Выберите меньший фрагмент, чтобы сохранить исходное разрешение."
        : "Фрагмент недоступен. Надпись можно вписать вручную.";
    } finally {
      if (detailOperation === operation) {
        detailOperation = null;
        cancel.hidden = true;
        ocr.disabled = fragment.disabled = false;
      }
    }
  }
  ocr.onclick = () => inspect(true);
  fragment.onclick = () => inspect(false);

  function fillFields() {
    const owner = specimens.get(specimen.value);
    let prior;
    try { prior = owner && history().find(row => row.specimenId === owner.id && row.museumId === selected?.id); } catch { prior = null; }
    form.elements.height.value = prior?.height || "";
    form.elements.width.value = prior?.width || "";
    form.elements.notes.value = prior?.notes || "";
    inscription.value = prior?.inscription || "";
    inscriptionSource = prior?.inscriptionSource || "";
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
        registration: observation, inscriptionSource,
      });
      save.textContent = "Исследование сохранено на этом устройстве.";
      listRecords();
    } catch { save.textContent = "Не удалось сохранить исследование."; }
  };
}
