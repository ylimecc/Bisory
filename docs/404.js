import { Juego } from "./juego/juego.js";

new Juego(document.getElementById("juego")).abre();
/* si la página abrió sin internet, avisa cuando vuelve; no recarga sola, para no cortar una partida */
addEventListener("online", () => { if (document.documentElement.getAttribute("data-red") === "no") document.documentElement.setAttribute("data-red", "volvio"); });
/* con <base>, un enlace vacío lleva al inicio: este tiene que cargar la página que querías ver */
for (const a of document.querySelectorAll(".volvio a")) a.href = location.href;
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
