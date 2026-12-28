/* Una sesión de Benny Runner: qué pasa al pulsar, al chocar, al regresar el tiempo y al terminar.
   No dibuja ni suena: avisa lo que va pasando, y `vista` es lo que hay que dibujar. */
import * as Reglas from "./reglas.js";
import { Cinta } from "./cinta.js";
import { piloto } from "./piloto.js";

const GOLPE = .6;            // segundos para ver el golpe
const REGRESO = 2.2;         // qué tan rápido regresa la cinta
const REPETICION = .7;       // la última jugada se repite un poco más lento
const DESCANSO = 1;          // segundos entre una repetición y otra
const ESPERA = .5;           // al perder, cuánto se ignora la tecla que ya venías apretando

export class Partida {
  estado = "lista";   // lista, corre, golpe, regresa o fin
  pausada = false;
  nuevoRecord = false;
  #reloj = 0;
  #ritmo = 1;
  #cinta = new Cinta();
  #regreso = null;

  constructor({ ancho, record = 0, auto = false, semilla = () => Math.random() * 2 ** 31 | 0, avisa = () => {} }) {
    Object.assign(this, { ancho, record, auto, semilla, avisa });
    this.#prepara();
  }

  #prepara() {
    this.g = Reglas.nueva({ ancho: this.ancho, semilla: this.semilla(), record: this.record });
    this.vista = this.g;
    this.#cinta = new Cinta();
    this.#ritmo = 1;
  }
  #cambia(estado, aviso) { this.estado = estado; this.#reloj = 0; if (aviso) this.avisa(aviso, this); }
  #reparte() { for (const a of this.g.avisos.splice(0)) this.avisa(a, this); }

  empieza() { if (this.estado !== "lista") this.#prepara(); this.#cambia("corre", "empieza"); }
  pulsa() {
    if (this.auto) return;
    if (this.pausada) return this.pausa();
    if (this.estado === "lista" || this.estado === "fin" && this.#reloj >= ESPERA) this.empieza();
    if (this.estado === "corre") Reglas.salta(this.g);
  }
  suelta() { if (!this.auto) Reglas.suelta(this.g); }
  pausa() {
    if (!this.pausada && ["lista", "fin"].includes(this.estado)) return;
    this.pausada = !this.pausada;
    Reglas.suelta(this.g);
    this.avisa(this.pausada ? "pausa" : "reanuda", this);
  }
  mide(ancho) {
    this.ancho = ancho;
    Reglas.ajusta(this.g, ancho);
    if (this.estado === "corre") this.#cinta = new Cinta();
  }

  paso(dt) { if (this.pausada) return; this.#reloj += dt; this[this.estado](dt); }

  lista() { if (this.auto) this.empieza(); }
  corre(dt) {
    if (this.auto) piloto(this.g);
    this.#ritmo = Math.min(1, this.#ritmo + dt * .9);
    Reglas.paso(this.g, dt * this.#ritmo);
    this.#reparte();
    if (this.g.vivo) this.#cinta.graba(this.g); else this.#cambia("golpe");
  }
  golpe() {
    if (this.#reloj < GOLPE) return;
    if (this.g.replays > 0) {
      this.#regreso = this.#cinta.regresa(this.g);
      return this.#cambia("regresa", "regresa");
    }
    this.nuevoRecord = this.g.puntos > this.record;
    if (this.nuevoRecord) this.record = this.g.puntos;
    this.#cambia("fin", "fin");
  }
  regresa() {
    const { cuadros, llega } = this.#regreso, hasta = this.g.t - this.#reloj * REGRESO;
    this.vista = cuadros.find(c => c.t <= hasta) ?? llega;
    if (this.vista !== llega) return;
    this.g = llega;
    this.#ritmo = .35;
    this.#cambia("corre", "sigue");
  }
  fin() {
    const { cuadros } = this.#cinta, largo = this.g.t - cuadros[0].t;
    const t = this.#reloj * REPETICION % (largo + DESCANSO * REPETICION);
    this.vista = this.#reloj < DESCANSO ? this.g : cuadros.find(c => c.t >= cuadros[0].t + t) ?? this.g;
  }
}
