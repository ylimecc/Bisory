/* Lo que se lee encima del juego: puntos, replays, letreros y tarjetas.
   Cada texto va en los dos idiomas y la hoja de estilo esconde el que no toca: así el juego no sabe de idiomas. */
import { HUESOS, REPLAYS, TURBO } from "./reglas.js";
import { MUNDOS } from "./mundos.js";

const dos = (es, en) => `<span lang="es">${es}</span><span lang="en">${en}</span>`;
const junto = texto => `<span class="j-junto">${texto}</span>`;
const oculto = (es, en) => `<span class="oculto">${dos(es, en)}</span>`;
const icono = trazo => `<svg viewBox="0 0 24 24" aria-hidden="true">${trazo}</svg>`;
const numero = n => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
const prende = (n, cuantos) => [...n.children].forEach((h, i) => h.classList.toggle("va", i < cuantos));

const GANO = {
  hidrante: dos("Te ganó un hidrante", "A hydrant got you"),
  calabazas: dos("Te ganó una calabaza", "A pumpkin got you"),
  farol: dos("Te ganó un farol", "A lantern got you"),
  brotes: dos("Te ganó un bambú", "A bamboo shoot got you"),
  muneco: dos("Te ganó un muñeco", "A snowman got you"),
  basura: dos("Te ganó un bote", "A trash can got you"),
  paloma: dos("Te ganó una paloma", "A pigeon got you"),
  petirrojo: dos("Te ganó un petirrojo", "A robin got you"),
};
const CONSEJOS = [
  dos("Las palomas altas se pasan por abajo.", "Run under the high pigeons."),
  dos("Cae encima de una paloma y rebotas.", "Land on a pigeon and you bounce."),
  dos("Mantén la tecla para saltar más alto.", "Hold the key to jump higher."),
  dos("La pelota de tenis te da turbo.", "The tennis ball gives you turbo."),
];
const boton = (clave, dentro, clase) => `<button type="button" class="${clase}" data-j="${clave}">${dentro}</button>`;
const etiqueta = (dentro, clase) => `<b class="etiqueta ${clase}" aria-hidden="true"><span>${dentro}</span></b>`;

const ICONOS = {
  sonido: icono(`<path d="M4 9.5v5h3.2L12 18.7V5.3L7.2 9.5Z"/>
    <path class="j-ondas" d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/>
    <path class="j-mudo" d="m16 9.7 4.6 4.6M20.6 9.7 16 14.3"/>`),
  pausa: icono(`<path class="j-dos" d="M8.5 5.5v13M15.5 5.5v13"/>
    <path class="j-uno" d="M8.6 6.1v11.8c0 .8.9 1.3 1.6.8l8.6-5.9a1 1 0 0 0 0-1.6l-8.6-5.9c-.7-.5-1.6 0-1.6.8Z"/>`),
  cierra: icono('<path d="M6 6l12 12M18 6 6 18"/>'),
  regresa: icono('<path d="M11 6.5 4.5 12l6.5 5.5zM19.5 6.5 13 12l6.5 5.5z"/>'),
};

const PLANTILLA = `
<p class="j-espera vidrio">${dos("Benny viene en camino", "Benny is on his way")}</p>
<div class="j-carga vidrio">
  ${etiqueta("REPLAY", "")}
  <span class="j-replays" data-j="replays" aria-hidden="true">${"<i></i>".repeat(REPLAYS)}</span>
  <span class="j-huesos" data-j="huesos" aria-hidden="true">${"<i></i>".repeat(HUESOS)}</span>
</div>
<div class="j-turbo" data-j="turbo" aria-hidden="true">${etiqueta("TURBO", "")}<i></i></div>
<div class="j-botones">
  <p class="j-puntos vidrio" aria-hidden="true"><b data-j="puntos">0</b><span data-j="record"></span></p>
  ${boton("suena", ICONOS.sonido + oculto("Sonido", "Sound"), "j-boton vidrio")}
  ${boton("para", ICONOS.pausa + oculto("Pausa", "Pause"), "j-boton vidrio")}
  ${boton("salir", ICONOS.cierra + oculto("Dejar de jugar", "Stop playing"), "j-boton vidrio")}
</div>
<p class="j-letrero" data-j="letrero" aria-hidden="true"></p>
${etiqueta(ICONOS.regresa + "REPLAY", "j-regresa")}
${etiqueta(dos("REPETICIÓN", "INSTANT REPLAY"), "j-repite")}
<div class="j-tarjeta j-inicio vidrio">
  <h2>Benny Runner</h2>
  <p>${dos(`Con ${HUESOS} huesos ganas un replay: si chocas, el tiempo regresa.`,
    `${HUESOS} bones earn a replay: if you crash, time rewinds.`)}</p>
  ${boton("jugar", dos("Jugar", "Play"), "j-accion")}
  <p class="j-pista">
    <span class="j-teclas">${dos("Salta con espacio o clic. Mantén para subir más.",
      "Jump with space or click. Hold to go higher.")}</span>
    <span class="j-dedo">${dos("Toca para saltar. Mantén para subir más.", "Tap to jump. Hold to go higher.")}</span>
  </p>
</div>
<div class="j-tarjeta j-alto vidrio">
  <h2>${dos("Pausa", "Paused")}</h2>
  ${boton("seguir", dos("Seguir", "Resume"), "j-accion")}
</div>
<div class="j-tarjeta j-final vidrio">
  <h2 data-j="gano"></h2>
  <p class="j-total"><b data-j="total"></b> <span data-j="marca"></span></p>
  ${boton("otra", dos("Otra vez", "Play again"), "j-accion")}
  <p class="j-pista" data-j="consejo"></p>
</div>
<p class="oculto" role="status" data-j="voz"></p>`;

export class Marcador {
  #puesto = {};
  #partidas = 0;
  #reloj = 0;

  constructor(caja) {
    this.caja = caja;
    const capa = document.createElement("div");
    capa.className = "j-capa";
    capa.innerHTML = PLANTILLA;
    caja.append(capa);
    this.partes = Object.fromEntries([...capa.querySelectorAll("[data-j]")].map(n => [n.dataset.j, n]));
  }

  /* Escribe en la página solo lo que cambió. */
  #si(clave, valor, escribe) {
    if (this.#puesto[clave] === valor) return;
    this.#puesto[clave] = valor;
    escribe(this.partes[clave], valor);
  }
  pon(partida) {
    const { vista: g } = partida;
    this.#si("estado", partida.pausada ? "pausa" : partida.estado, (_, v) => { this.caja.dataset.estado = v; });
    this.#si("puntos", g.puntos, (n, v) => { n.textContent = numero(v); });
    this.#si("record", partida.record && (g.puntos > partida.record ? -1 : partida.record), (n, v) => {
      n.innerHTML = !v ? "" : v < 0 ? dos("Nuevo récord", "New best") : `${dos("Récord", "Best")} ${numero(v)}`;
    });
    this.#si("replays", g.replays, prende);
    this.#si("huesos", g.replays === REPLAYS ? HUESOS : g.carga, prende);
    this.#si("turbo", Math.ceil(g.turbo / TURBO * 60) / 60, (n, v) => {
      n.style.setProperty("--queda", v);
      n.classList.toggle("va", v > 0);
    });
  }

  /* Un letrero grande que se va solo. */
  #letrero(html, clase = "") {
    const n = this.partes.letrero;
    n.className = "j-letrero";
    void n.offsetWidth;
    n.innerHTML = html;
    n.className = `j-letrero va ${clase}`;   // al releer su ancho, la animación vuelve a empezar
    clearTimeout(this.#reloj);
    this.#reloj = setTimeout(() => { n.className = "j-letrero"; }, 1700);
  }
  static AVISOS = {
    mundo: (m, { g }) => m.#letrero(dos(MUNDOS[g.mundo].nombre.es, MUNDOS[g.mundo].nombre.en)),
    carga: m => m.#letrero(dos("+1 replay", "+1 replay"), "j-celeste"),
    record: m => m.#letrero(dos("Nuevo récord", "New record"), "j-dorado"),
    fin: (m, partida) => {
      const { gano, total, marca, consejo, voz } = m.partes, { g, nuevoRecord, record } = partida;
      const puntos = numero(g.puntos);
      gano.innerHTML = GANO[g.choque.tipo];
      total.textContent = puntos;
      consejo.innerHTML = CONSEJOS[m.#partidas++ % CONSEJOS.length];
      marca.innerHTML = nuevoRecord ? dos(`puntos: ${junto("tu nuevo récord")}`, `points: ${junto("your new best")}`)
        : dos(`puntos. ${junto(`Tu récord: ${numero(record)}`)}`, `points. ${junto(`Your best: ${numero(record)}`)}`);
      voz.innerHTML = `${gano.innerHTML}. ${puntos} ${marca.innerHTML}`;
    },
    empieza: m => { m.partes.voz.innerHTML = ""; },
  };
  avisa(aviso, partida) { Marcador.AVISOS[aviso]?.(this, partida); }
  sonido(prendido) { this.partes.suena.setAttribute("aria-pressed", String(prendido)); }
}
