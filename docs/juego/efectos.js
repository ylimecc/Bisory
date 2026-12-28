/* Lo que no cambia el juego pero le da vida: el reloj del dibujo, el polvo, las chispas y la sacudida de la cámara.
   Las partículas van en pixeles del mundo, con `y` hacia arriba. */
import { METRO } from "./reglas.js";
import { cuadro } from "./cuentas.js";
import { MUNDOS } from "./mundos.js";

const DORADO = ["#fff6e3", "#ffc94f"], ROJO = ["#ffffff", "#ffc94f", "#ff6a55"];
const PLUMAS = ["#8fa3d1", "#ffffff", "#55628f"];
const FIESTA = ["#6fe3ff", "#ff7a63", "#ffffff", "#ffc94f"];
const PATAS = { 2: 20, 5: -32 };   // en qué dibujos del galope pisa, y a cuántos pixeles del centro
const TOPE = 160;                  // partículas a la vez, para que no se trabe

export class Efectos {
  particulas = [];
  tiempo = 0;
  sacude = 0;
  golpe = 0;      // segundos desde que chocó lo que se está viendo
  aterriza = 0;   // segundos que le quedan al dibujo de caer
  #pata = 0;

  constructor(calma) { this.calma = calma; }

  /* Qué se mueve con cada aviso de la partida. */
  static AVISOS = {
    salto: (e, g) => e.polvo(g, 9, -44, -60),
    cae: (e, g) => { e.aterriza = .07; e.polvo(g, 6, 24, 70); e.polvo(g, 6, -44, -70); },
    rebote: (e, g) => e.chispas(g, 14, 0, 0, PLUMAS),
    hueso: (e, g) => e.chispas(g, 5, 30, 40, DORADO),
    pelota: (e, g) => e.chispas(g, 26, 20, 40, FIESTA),
    carga: (e, g) => e.chispas(g, 18, 10, 60, FIESTA),
    empuja: (e, g) => { e.sacude = .6; e.chispas(g, 14, 50, 25, ROJO); },
    mundo: (e, g) => e.chispas(g, 26, 0, 40, FIESTA),
    record: (e, g) => e.chispas(g, 34, 0, 60, FIESTA),
    golpe: (e, g) => { e.sacude = 1; e.chispas(g, 20, 46, 40, ROJO); },
    regresa: e => { e.particulas.length = 0; },
    empieza: (e, g) => e.polvo(g, 9, -44, -60),
  };
  avisa(aviso, partida) { Efectos.AVISOS[aviso]?.(this, partida.g); }

  #suelta(p) { if (this.particulas.length < TOPE) this.particulas.push({ t: 0, ...p }); }
  /* Polvo del mundo, a dx pixeles de Benny, que sale hacia donde diga vx. */
  polvo(g, n, dx, vx) {
    const { polvo } = MUNDOS[g.mundo];
    for (let i = 0; i < n; i++) this.#suelta({
      x: g.x * METRO + dx + (Math.random() - .5) * 14, y: Math.random() * 3,
      vx: vx * (.4 + Math.random()), vy: 40 * (.3 + Math.random()), peso: 150,
      vida: .25 + Math.random() * .35, lado: 3, color: polvo[i % polvo.length],
    });
  }
  /* Chispas que saltan a dx, dy pixeles de Benny y se van con él. */
  chispas(g, n, dx, dy, colores) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, fuerza = 40 + Math.random() * 110;
      this.#suelta({ x: g.x * METRO + dx, y: g.y * METRO + dy, vx: Math.cos(a) * fuerza + g.v * METRO * .5,
        vy: Math.sin(a) * fuerza + 70, peso: 380, vida: .4 + Math.random() * .4, lado: 2 + i % 3,
        color: colores[i % colores.length] });
    }
  }

  #mueve(dt) {
    for (const p of this.particulas) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= p.peso * dt;
    }
    this.particulas = this.particulas.filter(p => p.t < p.vida);
  }
  #pisadas(g) {
    const pata = cuadro(g.zancada, 8), nueva = pata !== this.#pata;
    this.#pata = pata;
    if (nueva && g.piso && g.vivo && pata in PATAS) this.polvo(g, 2, PATAS[pata], -30);
  }
  paso(dt, { vista: g, estado }) {
    const regresa = estado === "regresa";
    this.tiempo += regresa ? -dt : dt;
    this.sacude = Math.max(0, this.sacude - dt * 2.6);
    this.aterriza -= dt;
    this.golpe = g.vivo ? 0 : this.golpe + dt;
    this.#mueve(dt);
    if (!regresa) this.#pisadas(g);
  }
  /* Cuánto se corre la cámara, en pixeles enteros. */
  get camara() {
    const f = this.calma ? 0 : this.sacude ** 2 * 4;
    return [Math.round(Math.sin(this.tiempo * 71) * f), Math.round(Math.sin(this.tiempo * 93 + 1) * f)];
  }
}
