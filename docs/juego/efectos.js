/* Lo que no cambia el juego pero le da vida: los resortes del coche y de Benny, el polvo, las chispas
   y la sacudida de la cámara. */
import { ESCALA, entre } from "./reglas.js";

const DORADO = ["#ffd257", "#fff0dc", "#ffbe45"], ROJO = ["#f5473a", "#fff0dc", "#ffd257"];
const FIESTA = ["#33c5f0", "#f5473a", "#ffd257", "#fff0dc"];

/* De 0 a 1 y de regreso a 0 mientras t va de 0 a 1; después ahí se queda. */
const curva = t => Math.sin(Math.min(1, t) * Math.PI);

/* Un resorte: va hacia su meta, se pasa un poco y se asienta. */
class Resorte {
  constructor(fuerza, freno) { Object.assign(this, { fuerza, freno, valor: 0, vel: 0 }); }
  paso(dt, meta = 0) {
    this.vel += ((meta - this.valor) * this.fuerza - this.vel * this.freno) * dt;
    this.valor += this.vel * dt;
    return this.valor;
  }
  empuja(v) { this.vel += v; }
}

export class Efectos {
  particulas = [];
  tiempo = 0;
  sacude = 0;
  golpe = null;
  cambio = 0;
  aplasta = new Resorte(420, 22);
  asoma = new Resorte(190, 15);
  ladea = new Resorte(150, 14);
  trompa = 0;

  constructor({ calma = false } = {}) { this.calma = calma; }

  /* Qué se mueve con cada aviso de la partida. */
  static AVISOS = {
    salto: (e, g) => { e.aplasta.empuja(2.4); e.asoma.empuja(-1.1); e.polvo(g, 5, -1.2); },
    cae: (e, g) => { e.aplasta.empuja(-3.4); e.asoma.empuja(-2.2); e.polvo(g, 10, 0); },
    rebote: (e, g) => { e.aplasta.empuja(2.8); e.chispas(g.x, g.y + .2, 12, FIESTA); },
    hueso: (e, g) => e.chispas(g.x + .9, g.y + 1.1, 5, DORADO),
    pelota: (e, g) => { e.cambio = .4; e.asoma.empuja(2.5); e.chispas(g.x, g.y + 1.2, 26, FIESTA); },
    "turbo-fin": e => { e.cambio = .4; },
    carga: (e, g) => e.chispas(g.x, g.y + 1.6, 18, FIESTA),
    empuja: (e, g) => { e.sacude = .5; e.chispas(g.x + 1.4, g.y + .7, 14, ROJO); },
    mundo: (e, g) => { e.asoma.empuja(1.6); e.chispas(g.x + .4, 2.4, 22, FIESTA); },
    record: (e, g) => e.chispas(g.x, g.y + 1.8, 34, FIESTA),
    golpe: (e, g) => { e.sacude = 1; e.golpe = 0; e.chispas(g.x + 1.3, g.y + .8, 24, ROJO); },
    regresa: e => { e.particulas.length = 0; },
    sigue: e => { e.golpe = null; },
    empieza: (e, g) => { e.golpe = null; e.polvo(g, 9, -1); },
  };
  avisa(aviso, partida) { Efectos.AVISOS[aviso]?.(this, partida.g); }

  suelta(p) { if (this.particulas.length < 160) this.particulas.push({ t: 0, giro: 0, gira: 0, ...p }); }
  polvo(g, n, dx) {
    for (let i = 0; i < n; i++)
      this.suelta({ x: g.x + dx + (Math.random() - .5) * 1.8, y: .08, vx: g.v * .45 + (Math.random() - .6) * 2.4,
        vy: Math.random() * 1.3, peso: 1.2, vida: .3 + Math.random() * .3, radio: .06 + Math.random() * .08,
        crece: .9, color: "#ffffff", alfa: .6 });
  }
  chispas(x, y, n, colores) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, f = 2 + Math.random() * 5;
      this.suelta({ x, y, vx: Math.cos(a) * f + 6, vy: Math.sin(a) * f + 2.5, peso: 13, vida: .5 + Math.random() * .5,
        radio: .05 + Math.random() * .07, estrella: true, giro: a, gira: 6 - Math.random() * 12,
        color: colores[i % colores.length], alfa: 1 });
    }
  }

  #mueve(dt) {
    for (const p of this.particulas) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= p.peso * dt;
      p.giro += p.gira * dt;
      if (p.crece) p.radio += p.crece * dt * p.radio * 2;
    }
    this.particulas = this.particulas.filter(p => p.t < p.vida);
  }
  #coche(g, dt) {
    const enAire = !g.piso;
    this.trompa += ((enAire ? entre(-.17, g.vy * .019, .2) : 0) - this.trompa) * Math.min(1, dt * 11);
    this.aplasta.paso(dt);
    this.asoma.paso(dt, enAire && g.vy < 0 ? .09 : 0);
    this.ladea.paso(dt, -this.trompa * .55 + (g.turbo > 0 ? -.05 : 0));
  }
  paso(dt, partida) {
    if (partida.pausada) return;
    this.tiempo += dt;
    this.sacude = Math.max(0, this.sacude - dt * 2.6);
    this.cambio = Math.max(0, this.cambio - dt);
    if (this.golpe !== null) this.golpe += dt;
    for (let queda = Math.min(dt, .1); queda > 0; queda -= 1 / 120) {
      const d = Math.min(queda, 1 / 120);
      this.#mueve(d);
      this.#coche(partida.vista, d);
    }
  }

  /* Cómo va el coche en este instante: lo que se corre, se ladea y se aplasta. */
  get pose() {
    const t = this.golpe ?? 0, brinco = curva(t / .42), atras = 1 - Math.exp(-t * 7);
    const s = entre(-.16, this.aplasta.valor, .14);
    return {
      dx: -.55 * atras, dy: brinco * .5, giro: this.trompa + brinco * .16,
      sx: ESCALA * (1 - s * .7), sy: ESCALA * (1 + s),
      asoma: entre(-.12, this.asoma.valor, .2), ladea: entre(-.2, this.ladea.valor, .2),
      infla: 1 + .22 * curva(this.cambio / .4),
    };
  }
  /* Cuánto se corre la cámara, en metros, y lo más que se puede correr. */
  get camara() {
    const f = this.calma ? 0 : this.sacude ** 2 * .16, t = this.tiempo;
    return [Math.sin(t * 71) * f, Math.sin(t * 93 + 1) * f, f];
  }
}
