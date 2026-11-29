"use strict";
(() => {
  const scene = document.getElementById("scene");
  const viewport = document.getElementById("renderer");
  const toggle = document.getElementById("enable");
  const angle = document.getElementById("angle");
  const status = document.getElementById("status");
  let renderer;

  function updateView() {
    const value = Number(angle.value);
    scene.style.setProperty("--angle", `${value}deg`);
    renderer?.draw(value);
  }

  function fallback(message) {
    renderer?.dispose();
    renderer = undefined;
    viewport.replaceChildren();
    viewport.hidden = true;
    toggle.setAttribute("aria-pressed", "false");
    toggle.textContent = "Включить WebGL";
    status.textContent = message;
  }

  toggle.addEventListener("click", async () => {
    if (renderer) {
      fallback("Режим 2.5D.");
      return;
    }
    toggle.disabled = true;
    status.textContent = "Открываем режим WebGL…";
    try {
      const { createHall } = await import("./webgl.mjs");
      const canvas = document.createElement("canvas");
      canvas.addEventListener("webglcontextlost", () => {
        if (viewport.contains(canvas)) fallback("Контекст WebGL потерян. Активен режим 2.5D.");
      }, { once: true });
      renderer = createHall(canvas);
      viewport.replaceChildren(canvas);
      viewport.hidden = false;
      updateView();
      toggle.setAttribute("aria-pressed", "true");
      toggle.textContent = "Выключить WebGL";
      status.textContent = "Режим WebGL.";
    } catch {
      fallback("WebGL недоступен. Активен режим 2.5D.");
    } finally {
      toggle.disabled = false;
    }
  });
  angle.addEventListener("input", updateView);
  document.getElementById("reset").addEventListener("click", () => {
    angle.value = "0";
    updateView();
  });
  window.addEventListener("resize", updateView);
})();
