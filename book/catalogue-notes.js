/* Local annotations belong to this device and travel only through explicit files. */
(function () {
  const B = window.CoPBook;
  const storage = "cop:catalogue-notes:v1";
  const maximum = 12000;
  const valid = (key, value) => /^cat:[a-f0-9]{16}$/.test(key) &&
    typeof value === "string" && value.length <= maximum;
  const read = () => {
    const saved = JSON.parse(localStorage.getItem(storage) || "{}");
    return Object.fromEntries(Object.entries(saved).filter(([key, value]) => valid(key, value)));
  };

  B.catalogueNotes = (key, host) => {
    host.innerHTML = `<h2>Личные исследовательские заметки</h2>
      <p class="small">Хранятся в этом браузере. Экспорт позволяет перенести их на другое устройство.</p>
      <form><label>Заметка к этой записи<textarea maxlength="${maximum}" rows="4"></textarea></label>
        <div class="btn-row"><button class="btn" type="submit">Сохранить заметку</button>
        <button class="btn ghost" type="button" data-export>Экспорт заметок</button></div>
        <label>Импорт заметок <input type="file" accept="application/json,.json"></label>
        <p role="status"></p>
      </form>`;
    const form = host.querySelector("form"), input = form.querySelector("textarea");
    const file = form.querySelector('[type="file"]'), status = form.querySelector('[role="status"]');
    try { input.value = read()[key] || ""; } catch { status.textContent = "Хранилище заметок недоступно."; }
    form.onsubmit = event => {
      event.preventDefault();
      try {
        const notes = read();
        if (input.value.trim()) notes[key] = input.value;
        else delete notes[key];
        localStorage.setItem(storage, JSON.stringify(notes));
        status.textContent = "Заметка сохранена.";
      } catch { status.textContent = "Хранилище заметок недоступно."; }
    };
    form.querySelector("[data-export]").onclick = () => {
      try {
        const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, notes: read() })], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "benoist-notes.json";
        host.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch { status.textContent = "Хранилище заметок недоступно."; }
    };
    file.onchange = async () => {
      const source = file.files[0];
      file.value = "";
      if (!source) return;
      try {
        if (source.size > 5_000_000) throw new Error("size");
        const data = JSON.parse(await source.text());
        if (!host.isConnected) return;
        if (data.version !== 1 || !data.notes || Array.isArray(data.notes) ||
            typeof data.notes !== "object" || !Object.entries(data.notes).every(([id, value]) => valid(id, value))) {
          throw new Error("format");
        }
        const current = read();
        const merged = { ...data.notes, ...current };
        localStorage.setItem(storage, JSON.stringify(merged));
        if (!input.value) input.value = merged[key] || "";
        status.textContent = "Заметки добавлены. Существующие заметки сохранены.";
      } catch { status.textContent = "Не удалось импортировать файл заметок."; }
    };
  };
})();
