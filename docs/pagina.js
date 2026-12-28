/* Lo que comparten las cuatro páginas: el idioma y la copia del juego para cuando no hay internet.
   Va en el <head>: así el idioma se decide antes de pintar y nunca se alcanza a ver el otro. */
(() => {
  const LLAVE = "vs-lang", raiz = document.documentElement;
  const titulo = document.querySelector("title"), titulos = { es: titulo.textContent, en: titulo.getAttribute("data-en") };
  // hay navegadores que prohíben guardar: ahí, lo elegido dura hasta que cierres la página
  const elegido = () => { try { return localStorage.getItem(LLAVE); } catch { return null; } };
  const guarda = idioma => { try { localStorage.setItem(LLAVE, idioma); } catch { /* no se pudo */ } };
  const pon = idioma => { raiz.lang = idioma; titulo.textContent = titulos[idioma]; };

  pon((elegido() ?? navigator.language ?? "es").startsWith("en") ? "en" : "es");
  addEventListener("DOMContentLoaded", () => document.getElementById("idioma").addEventListener("click", () => {
    pon(raiz.lang === "es" ? "en" : "es");
    guarda(raiz.lang);
  }));
  // al final, para no quitarle velocidad a lo que se está viendo
  addEventListener("load", () => navigator.serviceWorker?.register("sw.js").catch(() => {}));
})();
