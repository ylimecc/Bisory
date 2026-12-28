/* Benny Runner en una página: junta la partida, el pintor, el marcador, el sonido y los controles. */
import { Partida } from "./partida.js";
import { Pintor } from "./pintor.js";
import { Marcador } from "./marcador.js";
import { Sonido } from "./sonido.js";

// la llave del récord es la de siempre: nadie pierde el suyo
const RECORD = "perrito_runner_best", SONIDO = "benny_sonido";
// hay navegadores que lo prohíben
const lee = llave => { try { return localStorage.getItem(llave); } catch { return null; } };
const guarda = (llave, valor) => {
  try { localStorage.setItem(llave, valor); } catch { /* se juega igual, sin guardar */ }
};
const TECLAS = {
  Space: "salta", ArrowUp: "salta", KeyW: "salta", KeyP: "para", Escape: "para", KeyM: "suena", KeyR: "otra",
};
// con Ctrl, Cmd o Alt, la tecla es del navegador; espacio sobre un botón lo aprieta
const esDeOtro = e => e.ctrlKey || e.metaKey || e.altKey || e.code === "Space" && e.target.closest("button,a,input");
const BOTONES = { jugar: "jugar", seguir: "salta", otra: "salta", para: "para", suena: "suena", salir: "salir" };

export class Juego {
  #antes = 0;
  #cuadro = 0;
  #aLaVista = true;
  #dedo = null;

  /* auto: juega solo, sin marcador ni controles, hasta que alguien pida jugar. teclado: quién oye las teclas.
     alAvisar: para que la página se entere de lo que pasa en la partida.
     alSalir: si está, hay un botón para dejar de jugar.
     tapa: cuántos pixeles le encima la página, contados desde abajo; el camino va arriba de eso. */
  constructor(caja, { auto = false, ruta = "juego/img/", teclado = window,
    calma = matchMedia("(prefers-reduced-motion: reduce)").matches, alAvisar = () => {}, alSalir, tapa = () => 0 } = {}) {
    Object.assign(this, { caja, calma, alAvisar, alSalir, tapa });
    if (alSalir) caja.dataset.salida = "";
    const lienzo = document.createElement("canvas");
    lienzo.setAttribute("aria-hidden", "true");
    caja.prepend(lienzo);
    this.pintor = new Pintor(lienzo, { ruta, calma });
    this.marcador = new Marcador(caja);
    this.sonido = new Sonido(lee(SONIDO) !== "no");
    this.marcador.sonido(this.sonido.prendido);
    this.#nueva(auto);
    this.#botones();
    this.#teclas(teclado);
    this.#dedos();
    this.#alrededor();
  }
  #nueva(auto) {
    this.partida = new Partida({
      ancho: this.partida?.ancho ?? 17, record: Number(lee(RECORD)) || 0, auto,
      avisa: (aviso, partida) => this.#avisa(aviso, partida),
    });
    this.caja.dataset.modo = auto ? "solo" : "tuyo";
    this.mide();   // con cada modo cambia lo que la página pone alrededor
    // a quien pide menos movimiento, la demostración lo espera en pausa y a media carrera
    if (!auto || !this.calma) return;
    for (let i = 0; i < 400; i++) this.partida.paso(1 / 60);
    this.partida.pausa();
  }
  #avisa(aviso, partida) {
    this.pintor.efectos.avisa(aviso, partida);
    this.alAvisar(aviso, partida);
    if (partida.auto) return;
    this.marcador.avisa(aviso, partida);
    this.sonido.avisa(aviso, partida);
    if (aviso === "fin") guarda(RECORD, partida.record);
  }

  /* ---------- lo que se puede pedir ---------- */
  salta() {
    if (!this.lista) return;   // mientras llega no hay nada que ver: tampoco empieza ni suena
    this.sonido.despierta();
    this.partida.pulsa();
  }
  jugar() {
    this.#nueva(false);
    this.caja.focus({ preventScroll: true });
    this.salta();
    this.partida.suelta();
  }
  salir() { this.sonido.avisa("pausa", this.partida); this.#nueva(true); this.alSalir(); }
  para() { if (!this.partida.auto) this.sonido.despierta(); this.partida.pausa(); }
  otra() { if (this.partida.estado === "lista") return; this.partida.pausada = false; this.partida.empieza(); }
  suena() {
    const prendido = this.sonido.cambia();
    guarda(SONIDO, prendido ? "si" : "no");
    this.marcador.sonido(prendido);
  }

  /* ---------- teclas, dedos y botones ---------- */
  #botones() {
    const { partes } = this.marcador;
    for (const [clave, pide] of Object.entries(BOTONES)) partes[clave].addEventListener("click", e => {
      /* El foco vuelve al juego, para que espacio salte. Solo se queda en un botón que sigue a la vista
         y se usó con el teclado (0 clics). */
      if (e.detail || pide === "salta") this.caja.focus({ preventScroll: true });
      this[pide]();
    });
  }
  #teclas(teclado) {
    teclado.addEventListener("keydown", e => {
      const pide = TECLAS[e.code];
      if (!pide || this.partida.auto || esDeOtro(e)) return;
      e.preventDefault();
      if (!e.repeat) this[pide]();
    });
    teclado.addEventListener("keyup", e => { if (TECLAS[e.code] === "salta") this.partida.suelta(); });
  }
  #dedos() {
    this.caja.addEventListener("pointerdown", e => {
      if (this.partida.auto || e.button || e.target.closest("button,a")) return;
      this.#dedo = e.pointerId;
      this.salta();
    });
    for (const tipo of ["pointerup", "pointercancel"])
      addEventListener(tipo, e => { if (e.pointerId === this.#dedo) this.partida.suelta(); });
  }
  /* Si nadie lo está viendo, descansa; si su caja cambia de tamaño, se acomoda. */
  #alrededor() {
    document.addEventListener("visibilitychange", () => this.#despierta());
    addEventListener("blur", () => this.#descansa());
    new ResizeObserver(() => this.mide()).observe(this.caja);
    new IntersectionObserver(([e]) => { this.#aLaVista = e.isIntersecting; this.#despierta(); }).observe(this.caja);
  }

  /* ---------- el reloj ---------- */
  async abre() {
    await this.pintor.prepara();
    this.mide();
    this.lista = true;
    this.#despierta();
    this.pintor.abreLosDemas();
    return this;
  }
  mide() {
    const { clientWidth: w, clientHeight: h } = this.caja;
    if (!w || !h) return;
    this.partida.mide(this.pintor.mide(w, h, devicePixelRatio, this.tapa()));
    if (this.lista) this.#pinta(0);
  }
  #descansa() { if (!this.partida.auto && !this.partida.pausada) this.partida.pausa(); }
  #despierta() {
    if (!this.lista) return;
    cancelAnimationFrame(this.#cuadro);
    if (this.#aLaVista && !document.hidden) this.#cuadro = requestAnimationFrame(this.#late);
    else this.#descansa();
  }
  #late = ahora => {
    const dt = Math.min((ahora - this.#antes) / 1000, .05);
    this.#antes = ahora;
    this.#cuadro = requestAnimationFrame(this.#late);
    this.partida.paso(dt);
    this.#pinta(dt);
  };
  #pinta(dt) { this.pintor.pinta(this.partida, dt); this.marcador.pon(this.partida); }
}
