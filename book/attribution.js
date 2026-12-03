/* One editorial vocabulary for the library and the scientific catalogue. */
(function () {
  const B = (window.CoPBook = window.CoPBook || { routes: {} });
  B.attributionConclusion = au => {
    if (au?.status === "non_benoist") return "По этим сведениям автор не Бенуа.";
    if (au?.status === "after_benoist") return "Лист сделан по эскизу Бенуа. Рисунок и литография подписаны другим мастером.";
    return "";
  };
  B.attributionEvidence = au => {
    if (!au) return "Сведения исследовательского пакета. Независимая сверка не отмечена.";
    if (au.ocr_only) return "Предварительное распознавание OCR. Подпись визуально не сверена.";
    if (au.status === "unknown" || au.status === "pending") return "Авторство по подписи пока не установлено.";
    if (au.checked === true || (au.checked == null && au.ocr_only === false && au.basis === "подпись на камне прочитана глазом")) {
      return "Подпись независимо сверена по цифровой копии оригинала.";
    }
    return au.stone ? "Подпись приведена по исследовательскому пакету и независимо ещё не сверена."
      : "Сведения исследовательского пакета. Независимая сверка не отмечена.";
  };
})();
