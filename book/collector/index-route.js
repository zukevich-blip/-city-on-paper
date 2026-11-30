(function () {
  const B = window.CoPBook;
  B.routes.collector = specimen => {
    const hash = location.hash;
    B.setTitle("Исследование литографии");
    B.crumbs([{ t: "Книга", href: "#/" }, { t: "Моя коллекция", href: "#/mine" }, { t: "Исследование литографии" }]);
    B.app().innerHTML = `<section class="chead compact"><h1>Исследование литографии</h1>
      <p class="lede">Сравните фотографию своего листа с музейными копиями произведений Бенуа.</p>
      <p>Фотография обрабатывается на вашем устройстве. Визуальное сходство не является доказательством подлинности.</p>
      <button type="button" id="collectorStart" class="btn">Открыть сравнение</button></section>
      <section class="rc rc-panel" id="collectorLab" hidden></section>`;
    const start = document.getElementById("collectorStart"), host = document.getElementById("collectorLab");
    start.onclick = async () => {
      start.disabled = true;
      try {
        const lab = await import("./lab.js");
        if (location.hash !== hash || !host.isConnected) return;
        start.hidden = true;
        host.hidden = false;
        lab.mount(host, B, specimen);
      } catch { if (host.isConnected) { start.textContent = "Повторить загрузку"; start.disabled = false; } }
    };
  };
})();
