import { Juego } from "./juego/juego.js";

new Juego(document.getElementById("juego")).abre();
/* Si la página abrió sin internet, avisa cuando vuelve; no recarga sola, para no cortar una partida.
   Pregunta con HEAD, que sw.js deja pasar a la red: el navegador solo sabe si hay Wi-Fi, no si hay internet. */
const { dataset } = document.documentElement;
const volvio = () => { dataset.red = "volvio"; };
const revisa = () => { if (dataset.red === "no") fetch(location.href, { method: "HEAD" }).then(volvio, () => {}); };
addEventListener("online", revisa);
setInterval(revisa, 8000);
/* con <base>, un enlace vacío lleva al inicio: este tiene que cargar la página que querías ver */
for (const a of document.querySelectorAll(".volvio a")) a.href = location.href;
