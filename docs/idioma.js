/* El idioma de la página: el que elegiste o, si no, el de tu navegador.
   Va en el <head>: así se decide antes de pintar y nunca se alcanza a ver el otro. */
(() => {
  const LLAVE = "vs-lang", raiz = document.documentElement, titulo = document.querySelector("title"), tituloEs = titulo.textContent;
  const elegido = () => { try { return localStorage.getItem(LLAVE); } catch { return null; } };   // hay navegadores que lo prohíben
  const pon = idioma => { raiz.lang = idioma; titulo.textContent = idioma === "en" ? titulo.getAttribute("data-en") : tituloEs; };
  pon((elegido() ?? navigator.language ?? "es").slice(0, 2) === "en" ? "en" : "es");
  addEventListener("DOMContentLoaded", () => {
    document.getElementById("idioma")?.addEventListener("click", () => {
      pon(raiz.lang === "es" ? "en" : "es"); try { localStorage.setItem(LLAVE, raiz.lang); } catch { /* dura hasta que cierres la página */ }
    });
  });
})();
