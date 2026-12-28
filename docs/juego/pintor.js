/* Dibuja Benny Runner en un lienzo. No decide nada: recibe la partida y pinta lo que hay.
   Todo se pinta en chico, en los pixeles del dibujo (37 por metro), y la página lo amplía. */
import { COSAS } from "./hojas.js";
import { AVES, METRO, MUNDOS as CUANTOS, TRAMO } from "./reglas.js";
import { cuadro, dado, entre, modulo } from "./cuentas.js";
import { MUNDOS } from "./mundos.js";
import { Benny } from "./benny.js";
import { Efectos } from "./efectos.js";
import { Paisaje } from "./paisaje.js";

const LUCES = { farol: [0, 34], calabazas: [-6, 16] };   // los que alumbran, y dónde
const ORILLA = 9;                                        // pixeles que se mece, a lo mucho, la orilla de un portal
const abre = ruta => { const i = new Image(); i.src = ruta; return i.decode().then(() => i); };
const espera = segundos => new Promise(listo => { setTimeout(listo, segundos * 1000); });

/* Cuántos pixeles de la pantalla mide uno del dibujo, para una caja de a por b. Es un número entero, para que todos
   queden cuadrados y parejos: el mayor con el que cabe un salto y se ve bastante camino. En una caja muy ancha crece
   antes que alejarse, y en una muy alta, para que alcance el cielo. Donde no cabe ni el doble, el que quede justo. */
function escala(a, b) {
  let k = Math.max(Math.floor(Math.min(b / 262, a / 300)), Math.ceil(b / 655));
  while (a / k > 900 && b / (k + 1) >= 236) k++;
  return k > 1 ? k : Math.max(Math.min(b / 280, a / 300), b / 655);
}

export class Pintor {
  #cosas;
  #benny;
  #paisajes = [];

  constructor(lienzo, { ruta, calma }) {
    Object.assign(this, { lienzo, ruta, calma, ctx: lienzo.getContext("2d"), efectos: new Efectos(calma) });
  }

  /* ---------- imágenes ---------- */
  async #abreMundo(i) { this.#paisajes[i] = new Paisaje(MUNDOS[i], await abre(this.ruta + MUNDOS[i].clave + ".webp")); }
  /* Abre lo necesario para empezar. Si algo no llega, lo vuelve a pedir, cada vez con más calma: en cuanto
     regresa la señal, el juego aparece solo. */
  async prepara(segundos = 1) {
    try {
      const [benny, cosas] = await Promise.all([abre(this.ruta + "benny.webp"), abre(this.ruta + "cosas.webp"),
        this.#abreMundo(0)]);
      this.#benny = new Benny(benny);
      this.#cosas = cosas;
    } catch {
      await espera(segundos);
      return this.prepara(Math.min(segundos * 2, 16));
    }
  }
  /* Los demás mundos llegan después; si uno no llega, se sigue en el anterior. */
  async abreLosDemas() { for (let i = 1; i < CUANTOS; i++) await this.#abreMundo(i).catch(() => {}); }
  /* El mundo que sí se puede pintar: el pedido o, si no ha llegado, el anterior que sí. */
  #mundo(i) { for (let j = modulo(i, CUANTOS); ; j = modulo(j - 1, CUANTOS)) if (this.#paisajes[j]) return j; }

  /* ---------- medidas ---------- */
  /* Ajusta el lienzo a su caja y devuelve cuántos metros se ven a lo ancho. tapa: cuántos pixeles de la página
     quedan debajo de otra cosa, contados desde abajo. */
  mide(ancho, alto, densidad, tapa) {
    const k = escala(ancho * densidad, alto * densidad), entero = k > 1 && Number.isInteger(k);
    this.ancho = Math.ceil(ancho * densidad / k);
    this.alto = Math.ceil(alto * densidad / k);
    this.fino = entero ? 1 : 3;   // si no es entero se pinta al triple y el navegador lo reduce, suave
    // la altura del camino: siempre por encima de lo que tapa
    this.base = this.alto - Math.round(Math.max(entre(44, this.alto * .17, 110), tapa * densidad / k + 10));
    this.sitio = Math.round(entre(56, this.ancho * .19, 106));             // dónde va Benny
    Object.assign(this.lienzo, { width: this.ancho * this.fino, height: this.alto * this.fino });
    Object.assign(this.lienzo.style, { width: this.ancho * k / densidad + "px", height: this.alto * k / densidad + "px",
      imageRendering: entero ? "pixelated" : "auto" });
    this.ctx.imageSmoothingEnabled = false;
    return this.ancho / METRO;
  }
  #x(m) { return Math.round(m * METRO) - this.camara; }
  #y(m) { return this.piso - Math.round(m * METRO); }

  /* ---------- piezas ---------- */
  /* Pinta una cosa centrada en X, apoyada en Y. */
  #pon(nombre, X, Y) {
    const [x, y, w, h] = COSAS[nombre];
    this.ctx.drawImage(this.#cosas, x, y, w, h, X - (w >> 1), Y - h, w, h);
  }
  /* Lo mismo, pero centrada también en Y. */
  #centra(nombre, X, Y) { this.#pon(nombre, X, Y + (COSAS[nombre][3] >> 1)); }

  /* ---------- los mundos y el portal ---------- */
  /* Los mundos que se ven: casi siempre uno; junto a un portal, dos, cada uno con su lado de la orilla. */
  #lados(g) {
    const medio = COSAS.torii[2] / 2, portal = [g.portal - TRAMO, g.portal].map(m => [m, this.#x(m)])
      .find(([m, X]) => m > 0 && X > -medio && X < this.ancho + medio);
    if (!portal) return { lados: [[g.mundo]] };
    const [m, X] = portal, t = this.efectos.tiempo, izquierda = g.mundo - (g.x >= m), orilla = [];
    for (let y = 0; y < this.alto + 3; y += 3)
      orilla.push([X + Math.round(2.6 * Math.sin(y * .19 + t * 9) + 1.8 * Math.sin(y * .51 - t * 13)), y]);
    const lados = [[izquierda, -ORILLA], [izquierda + 1, this.ancho + ORILLA]];
    return { X, orilla, lados: lados.filter((_, i) => i ? X < this.ancho + ORILLA : X > -ORILLA) };
  }
  /* Pinta algo de cada mundo que se ve, sin pasarse de su lado. */
  #porLado({ lados, orilla }, pinta) {
    const c = this.ctx;
    for (const [mundo, borde] of lados) {
      c.save();
      if (orilla) {
        c.beginPath();
        c.moveTo(borde, 0);
        for (const punto of orilla) c.lineTo(...punto);
        c.lineTo(borde, orilla.at(-1)[1]);
        c.clip();
      }
      pinta(this.#paisajes[this.#mundo(mundo)]);
      c.restore();
    }
  }
  #portal({ X, orilla }) {
    if (!orilla) return;
    const c = this.ctx, t = this.efectos.tiempo;
    for (const [x, y] of orilla) {
      const luces = [[y % 2 ? "#ffffff" : "#8ff0ff", -1, 2], ["#33b5d9", -2, 1], ["#f2503f", 1, 1]];
      for (const [color, dx, ancho] of luces) {
        c.fillStyle = color;
        c.fillRect(x + dx, y, ancho, 3);
      }
    }
    for (let i = 0; i < 16; i++) {   // chispas que salen de la orilla
      const u = modulo(t * (.5 + i % 4 * .2) + i * .37, 1), lejos = 3 + u * 26;
      c.globalAlpha = 1 - u;
      c.fillStyle = i % 2 ? "#ff7a63" : "#6fe3ff";
      c.fillRect(Math.round(X + (i % 2 ? lejos : -lejos)), Math.round(this.piso - i * 37 % 86 - u * 12), 2, 2);
    }
    c.globalAlpha = 1;
    this.#pon("torii", X, this.piso + 2);
  }

  /* ---------- lo que se toca ---------- */
  /* Lo que se esquiva va con sus colores plenos, sin la luz del mundo, y respira: su parte de arriba baja un pixel. */
  #estorbo({ tipo, x: m, roto }, X, Y) {
    const c = this.ctx, t = this.efectos.tiempo;
    const [x, y, w, h] = COSAS[tipo], corte = Math.round(h * .6), izq = X - (w >> 1);
    if (!roto) {
      c.fillStyle = "rgba(20,8,28,.42)";
      c.fillRect(izq - 3, Y - 1, w + 6, 2);
      c.fillRect(izq + 1, Y + 1, w - 2, 1);
    }
    if (tipo in LUCES) {
      const [dx, dy] = LUCES[tipo];
      c.globalAlpha = this.calma ? .9 : .8 + .2 * Math.sin(t * 9 + m);
      this.#centra("brillo", X + dx, Y - dy);
      c.globalAlpha = 1;
    }
    const baja = this.calma || roto ? 0 : cuadro(t * 4.4 + m * .5, 2);
    c.drawImage(this.#cosas, x, y + corte, w, h - corte, izq, Y - h + corte, w, h - corte);
    c.drawImage(this.#cosas, x, y, w, corte, izq, Y - h + baja, w, corte);
  }
  #lasCosas(g) {
    for (const o of g.cosas) {
      if (o.roto && cuadro(o.t * 20, 2)) continue;   // se va parpadeando
      const X = this.#x(o.x), Y = this.#y(o.y);
      if (AVES.has(o.tipo)) this.#pon(o.tipo + cuadro(this.efectos.tiempo * 11 + o.x * .37, 4), X, Y + 6);
      else this.#estorbo(o, X, Y + 3);
    }
  }
  #premios(g) {
    const t = this.efectos.tiempo;
    for (const p of g.premios) {
      const X = this.#x(p.x), Y = this.#y(p.y + .2) + Math.round(Math.sin(t * 4 + p.x) * 1.6);
      if (p.tipo === "pelota") this.#centra("brillo", X, Y);
      this.#centra(p.tipo + cuadro(t * 7 + p.x * .74, 4), X, Y);
    }
  }
  #particulas() {
    const c = this.ctx;
    for (const p of this.efectos.particulas) {
      const lado = Math.max(1, Math.round(p.lado * (1 - p.t / p.vida)));
      c.fillStyle = p.color;
      c.fillRect(Math.round(p.x) - this.camara, this.piso - Math.round(p.y), lado, lado);
    }
  }
  #elBenny(g) {
    const c = this.ctx, t = this.efectos.tiempo, X = this.#x(g.x);
    // mientras nada lo tira se ve a media luz: late despacio, porque un destello rápido hace daño a algunas personas
    const alfa = g.gracia <= 0 ? 1 : this.calma ? .6 : .7 + .3 * Math.cos(t * 15);
    this.#benny.pinta(c, X, this.piso, { mundo: this.#mundo(g.mundo), turbo: g.turbo > 0, alfa });
    const { dibujo, dx } = this.#benny.pose;
    if (!dibujo.startsWith("sentado")) return;
    for (let i = 0; i < 4; i++) {   // estrellitas alrededor de la cabeza
      const a = t * 3.6 + i * Math.PI / 2;
      this.#centra("estrella", X + dx + 4 + Math.round(Math.cos(a) * 19), this.piso - 65 + Math.round(Math.sin(a) * 6));
    }
  }
  /* Un «!» en la orilla, a la altura del ave que ya viene. */
  #senales(g) {
    if (cuadro(this.efectos.tiempo * 9, 4) === 3) return;
    for (const o of g.cosas) if (AVES.has(o.tipo) && !o.roto && this.#x(o.x) > this.ancho + 22)
      this.#centra("senal", this.ancho - 15, this.#y(o.y) - 7);
  }

  /* ---------- por encima de todo ---------- */
  #rayas(fuerza) {   // van hacia atrás; cuando el tiempo regresa, hacia adelante
    const c = this.ctx, largo = this.ancho * 1.3;
    c.fillStyle = "#ffffff";
    for (let i = 0; i < 16; i++) {
      const x = modulo((dado(i) - this.efectos.tiempo * (1.3 + dado(i + 20))) * this.ancho, largo) - this.ancho * .15;
      c.globalAlpha = fuerza * (.1 + dado(i + 40) * .16);
      c.fillRect(Math.round(x), Math.round(dado(i + 60) * this.base), 40 + Math.round(dado(i + 80) * 90), 1);
    }
    c.globalAlpha = 1;
  }
  #velo(color, fuerza) {   // tiñe las orillas, con la forma de la pantalla
    const c = this.ctx, g = c.createRadialGradient(0, 0, .45, 0, 0, 1.3);
    g.addColorStop(0, `rgba(${color},0)`);
    g.addColorStop(1, `rgba(${color},${fuerza})`);
    c.save();
    c.translate(this.ancho / 2, this.alto / 2);
    c.scale(this.ancho / 2, this.alto / 2);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  #video() {   // dos franjas corridas, como en una cinta que se regresa
    if (this.calma) return;
    const f = this.fino;
    for (const [alto, prisa, corre] of [[22, .9, 7], [10, -.6, -5]]) {
      const y = Math.floor(modulo(this.efectos.tiempo * prisa, 1) * (this.alto - alto));
      this.ctx.drawImage(this.lienzo, 0, y * f, this.ancho * f, alto * f, corre, y, this.ancho, alto);
    }
  }
  #encima(estado, g) {
    if (estado === "regresa") {
      this.#video();
      this.#rayas(1.7);
      this.#velo("20,110,150", .62);
    } else if (g.turbo > 0) {
      this.#rayas(.8);
      this.#velo("51,181,217", .22);
    }
    if (estado === "corre") this.#senales(g);
  }

  pinta({ vista: g, estado, pausada }, dt) {
    const { efectos } = this;
    if (!pausada) efectos.paso(dt, { vista: g, estado });
    this.#benny.paso(pausada ? 0 : dt, g, estado, efectos);
    const [corre, baja] = efectos.camara;
    this.camara = Math.round(g.x * METRO) - this.sitio + corre;
    this.piso = this.base + baja;
    this.ctx.setTransform(this.fino, 0, 0, this.fino, 0, 0);
    const lados = this.#lados(g), visto = { ancho: this.ancho, alto: this.alto, piso: this.piso, camara: this.camara,
      tiempo: efectos.tiempo, calma: this.calma };
    this.#porLado(lados, mundo => mundo.fondo(this.ctx, visto));
    this.#portal(lados);
    this.#premios(g);
    this.#lasCosas(g);
    this.#particulas();
    this.#elBenny(g);
    this.#porLado(lados, mundo => mundo.frente(this.ctx, visto));
    this.#encima(estado, g);
  }
}
