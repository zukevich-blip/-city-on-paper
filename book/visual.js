// Loaded by the work page's “Похожие изображения” action.
export async function showSimilar(panel, id) {
  panel.hidden = false;
  panel.textContent = "Ищем похожие изображения…";
  const bucket = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 32;
  try {
    const response = await fetch(new URL(`./visual-data/v1-${bucket}.json`, import.meta.url));
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    const rows = Object.hasOwn(data, id) ? data[id] : [];
    if (!rows.length) {
      panel.textContent = "Для этого произведения пока нет визуальных совпадений.";
      return;
    }
    const heading = document.createElement("h2");
    heading.textContent = "Похожие изображения";
    const note = document.createElement("p");
    note.textContent = "Подборка учитывает сходство изображения. Авторство и музейные экземпляры сверяются по каталогам.";
    const gallery = document.createElement("div");
    gallery.className = "gmasonry";
    for (const [other, title, preview, , exact] of rows) {
      const link = document.createElement("a");
      link.className = "gt";
      link.href = `#/art/${encodeURIComponent(other)}`;
      const image = document.createElement("img");
      image.src = new URL(preview, import.meta.url);
      image.alt = title;
      image.loading = "lazy";
      image.decoding = "async";
      const caption = document.createElement("span");
      caption.className = "gcap";
      caption.textContent = exact ? `${title} · То же цифровое изображение` : title;
      link.append(image, caption);
      gallery.append(link);
    }
    panel.replaceChildren(heading, note, gallery);
  } catch {
    panel.textContent = "Подборка сейчас недоступна. Попробуйте снова при подключении к сети.";
  }
}
