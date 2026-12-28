/* Dibuja Benny Runner en un lienzo. No decide nada: recibe la partida y pinta lo que hay.
   Los metros se vuelven pixeles aquí: `k` son los pixeles de un metro y `base`, la altura del camino en la pantalla. */
import { CAPAS, HOJA } from "./hojas.js";
import { ESCALA, TRAMO, MUNDOS as CUANTOS, entre } from "./reglas.js";
import { MUNDOS } from "./mundos.js";
import { Efectos } from "./efectos.js";

// radio de la llanta y dónde va cada una, en el dibujo del coche
const RUEDA = .34, EJES = [-.88, .88];
// metros que hay que ver hacia arriba para que quepa un salto
const ALTO_MINIMO = 7.4;
const modulo = (a, b) => (a % b + b) % b;
const abre = ruta => { const i = new Image(); i.src = ruta; return i.decode().then(() => i); };
const espera = segundos => new Promise(listo => { setTimeout(listo, segundos * 1000); });
const creaLienzo = () => document.createElement("canvas");

export class Pintor {
  #hoja;
  #hojaChica;
  #capas = [];
  #listas = [];
  #zoom = 1.16;
  #estrellas = Array.from({ length: 70 }, (_, i) =>
    [modulo(i * .618, 1), modulo(i * .377, 1) ** 1.4, .4 + modulo(i * .731, 1) * .9]);
  #copos = Array.from({ length: 34 }, (_, i) =>
    ({ x: modulo(i * .618, 1), y: modulo(i * .414, 1), v: .5 + modulo(i * .27, 1) }));

  constructor(lienzo, { ruta, numero, calma }) {
    Object.assign(this, { lienzo, ruta, numero, ctx: lienzo.getContext("2d"), efectos: new Efectos(calma) });
  }

  /* ---------- imágenes ---------- */
  async #abreMundo(i) {
    const nombres = Object.keys(CAPAS);
    const imagenes = await Promise.all(nombres.map(n => abre(`${this.ruta}${MUNDOS[i].clave}-${n}.webp`)));
    this.#capas[i] = Object.fromEntries(nombres.map((n, j) => [n, imagenes[j]]));
  }
  /* Abre lo necesario para empezar. Si algo no llega, lo vuelve a pedir, cada vez con más calma: en cuanto
     regresa la señal, el juego aparece solo. */
  async prepara(segundos = 1) {
    try {
      [this.#hoja] = await Promise.all([abre(this.ruta + "hoja.webp"), this.#abreMundo(0)]);
    } catch {
      await espera(segundos);
      return this.prepara(Math.min(segundos * 2, 16));
    }
    this.#ajustaHoja();
  }
  /* Los demás mundos llegan después; si uno no llega, se sigue en el anterior. */
  async abreLosDemas() { for (let i = 1; i < CUANTOS; i++) await this.#abreMundo(i).catch(() => {}); }
  /* El mundo que sí se puede pintar: el pedido o, si no ha llegado, el anterior que sí. */
  #mundo(i) { for (let j = modulo(i, CUANTOS); ; j = modulo(j - 1, CUANTOS)) if (this.#capas[j]) return j; }

  /* Una copia de la imagen, o de un pedazo, al tamaño pedido. */
  #copia(imagen, ancho, alto, pedazo = [0, 0, imagen.width, imagen.height]) {
    const l = creaLienzo();
    l.width = Math.max(1, Math.round(ancho));
    l.height = Math.max(1, Math.round(alto));
    const c = l.getContext("2d");
    c.imageSmoothingQuality = "high";
    c.drawImage(imagen, ...pedazo, 0, 0, l.width, l.height);
    return l;
  }
  /* Una capa, con sus primeros pixeles repetidos al final: así no se nota dónde se junta con la siguiente copia. */
  #sinFin(imagen, { ancho, alto }, escala) {
    const una = this.#copia(imagen, ancho * this.k * escala, alto * this.k * escala), l = creaLienzo();
    l.width = una.width + 2;
    l.height = una.height;
    const c = l.getContext("2d");
    c.drawImage(una, 0, 0);
    c.drawImage(una, una.width, 0);
    return l;
  }
  /* Una nube, con el tinte de su mundo. */
  #nube(nombre, tinte) {
    const [x, y, w, h, , , ancho, alto] = HOJA[nombre],
      l = this.#copia(this.#hoja, ancho * this.k, alto * this.k, [x, y, w, h]);
    if (!tinte) return l;
    const c = l.getContext("2d"), [color, alfa] = tinte;
    c.globalCompositeOperation = "source-atop";
    c.globalAlpha = alfa;
    c.fillStyle = color;
    c.fillRect(0, 0, l.width, l.height);
    return l;
  }
  #ajustaHoja() {
    if (!this.#hoja || !this.k) return;
    const [, , ancho, , , , metros] = HOJA.coche;
    this.escala = Math.min(1, this.k * metros / ancho * 1.05);
    this.#hojaChica = this.#copia(this.#hoja, this.#hoja.width * this.escala, this.#hoja.height * this.escala);
  }
  /* Cada capa se guarda ya a su tamaño en pantalla: se pinta más nítida y más rápido.
     Solo se quedan las de los dos últimos mundos. */
  #capasDe(i) {
    let lista = this.#listas.find(l => l.i === i);
    if (!lista) {
      lista = { i, nubes: ["nube0", "nube1"].map(n => this.#nube(n, MUNDOS[i].nube)) };
      for (const [n, c] of Object.entries(CAPAS))
        lista[n] = this.#sinFin(this.#capas[i][n], c, n === "montes" ? this.crece : 1);
      this.#listas = [lista, ...this.#listas].slice(0, 2);
    }
    return lista;
  }

  /* ---------- medidas ---------- */
  /* Ajusta el lienzo a su caja y devuelve cuántos metros se ven a lo ancho. */
  mide(ancho, alto, densidad) {
    const d = Math.min(2, densidad), porAncho = ancho / entre(11, ancho / 66, 18),
      k = Math.min(porAncho, alto / ALTO_MINIMO);
    Object.assign(this.lienzo, { width: Math.round(ancho * d), height: Math.round(alto * d) });
    this.k = k * d;
    this.ancho = this.lienzo.width;
    this.alto = this.lienzo.height;
    this.base = this.alto - entre(1.7, alto / k * .235, 2.85) * this.k;
    this.metros = ancho / k;
    this.crece = entre(1, alto / k / 11, 1.8);
    this.sitio = entre(2.1, this.metros * .235, 4.4);
    this.#listas = [];
    this.#ajustaHoja();
    return this.metros;
  }
  #x(m) { return (m - this.camara) * this.k; }
  #y(m) { return this.base - m * this.k; }

  /* ---------- piezas ---------- */
  /* Pinta una pieza de la hoja con su origen en (x, y) metros. */
  #pieza(nombre, x, y, { sx = 1, sy = sx, giro = 0, alfa = 1 } = {}) {
    const [px, py, pw, ph, izq, arriba, ancho, alto] = HOJA[nombre], c = this.ctx, e = this.escala;
    c.save();
    c.translate(this.#x(x), this.#y(y));
    if (giro) c.rotate(-giro);
    c.scale(sx, sy);
    c.globalAlpha *= alfa;
    c.drawImage(this.#hojaChica, px * e, py * e, pw * e, ph * e, izq * this.k, -arriba * this.k, ancho * this.k,
      alto * this.k);
    c.restore();
  }
  #sombra(x, y, ancho, alfa = .26) {
    const c = this.ctx, lejos = 1 / (1 + y * .55);
    c.save();
    c.translate(this.#x(x), this.#y(-.02));
    c.scale(ancho * lejos * this.k, .15 * lejos * this.k);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(14,16,38,${alfa * lejos})`);
    g.addColorStop(.55, `rgba(14,16,38,${alfa * .7 * lejos})`);
    g.addColorStop(1, "rgba(14,16,38,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 1, 0, 7);
    c.fill();
    c.restore();
  }

  /* ---------- paisaje ---------- */
  #capa(imagen, nombre) {
    const C = CAPAS[nombre], w = imagen.width - 2, y = Math.round(this.#y(C.abajo) - imagen.height),
      x0 = -Math.round(modulo(this.camara * C.ritmo, C.ancho) * w / C.ancho);
    for (let x = x0; x < this.ancho; x += w) this.ctx.drawImage(imagen, x, y);
  }
  #cielo(m) {
    const c = this.ctx, fin = this.#y(1.2), g = c.createLinearGradient(0, 0, 0, fin);
    m.cielo.forEach((color, i) => g.addColorStop(i / (m.cielo.length - 1), color));
    c.fillStyle = g;
    c.fillRect(0, 0, this.ancho, this.alto);
    if (m.noche) this.#estrellado(fin);
    const { x, y, radio, color, halo } = m.astro, X = this.ancho * x, Y = fin * y, r = radio * this.k,
      h = c.createRadialGradient(X, Y, r * .6, X, Y, r * 5);
    h.addColorStop(0, `rgba(${halo},.55)`);
    h.addColorStop(.35, `rgba(${halo},.18)`);
    h.addColorStop(1, `rgba(${halo},0)`);
    c.fillStyle = h;
    c.fillRect(X - r * 5, Y - r * 5, r * 10, r * 10);
    c.fillStyle = color;
    c.beginPath();
    c.arc(X, Y, r, 0, 7);
    c.fill();
  }
  #estrellado(fin) {
    const c = this.ctx, t = this.efectos.tiempo;
    c.fillStyle = "#dbe9ff";
    this.#estrellas.forEach(([x, y, r], i) => {
      c.globalAlpha = .35 + .4 * Math.abs(Math.sin(t * .7 + i));
      const d = r * this.k * .035;
      c.fillRect(x * this.ancho, y * fin * .8, d, d);
    });
    c.globalAlpha = 1;
  }
  #nubes(nubes) {
    const largo = 34;
    for (const [i, x, y, s] of [[0, 3, .12, .9], [1, 13, .26, .55], [0, 21, .07, .7], [1, 29, .2, 1]]) {
      const X = modulo(x + this.efectos.tiempo * .12 - this.camara * .035, largo) - 5;
      this.ctx.drawImage(nubes[i], X * this.k, y * this.crece * this.#y(2), nubes[i].width * s * this.crece,
        nubes[i].height * s * this.crece);
    }
  }
  #paisaje(i, x0, x1) {
    const j = this.#mundo(i), m = MUNDOS[j], capas = this.#capasDe(j), c = this.ctx;
    c.save();
    c.beginPath();
    c.rect(x0, 0, x1 - x0, this.alto);
    c.clip();
    this.#cielo(m);
    this.#capa(capas.montes, "montes");
    this.#nubes(capas.nubes);
    this.#capa(capas.lejos, "lejos");
    this.#capa(capas.medio, "medio");
    this.#aire(m);
    c.fillStyle = m.tierra;
    c.fillRect(0, this.#y(-2.6), this.ancho, this.alto);
    this.#capa(capas.pista, "pista");
    if (m.noche) this.#neon();
    c.restore();
  }
  /* Hojas, nieve o luciérnagas: pasan por detrás de lo que se esquiva, para no estorbar. */
  #aire({ aire }) {
    const c = this.ctx, t = this.efectos.tiempo, ancho = this.metros + 2;
    this.#copos.forEach((p, i) => {
      const x = modulo(p.x * ancho - this.camara * .7 * p.v + Math.sin(t * p.v + i) * .5, ancho) - 1;
      const y = modulo(p.y * 7 - t * aire.cae * p.v, 7);
      c.globalAlpha = .75 * Math.min(1, y, 7 - y);
      c.fillStyle = aire.color[i % aire.color.length];
      c.beginPath();
      c.ellipse(x * this.k, this.#y(y), aire.radio * this.k * p.v,
        aire.radio * this.k * (aire.cae > .5 ? p.v * .8 : p.v), t * p.v + i, 0, 7);
      c.fill();
    });
    c.globalAlpha = 1;
  }
  #neon() {   // de noche, los rieles alumbran
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const [y, color] of [[.48, "51,181,217"], [-.40, "242,80,63"]]) {
      const Y = this.#y(y), r = .55 * this.k, g = c.createLinearGradient(0, Y - r, 0, Y + r);
      g.addColorStop(0, `rgba(${color},0)`);
      g.addColorStop(.5, `rgba(${color},.34)`);
      g.addColorStop(1, `rgba(${color},0)`);
      c.fillStyle = g;
      c.fillRect(0, Y - r, this.ancho, r * 2);
    }
    c.restore();
  }
  /* El marco que está a la vista, si hay: a su izquierda va un mundo y a su derecha, el siguiente. */
  #marcoVisible(g) {
    return [g.marco - TRAMO, g.marco].find(x => x > 0 && x > this.camara - 3 && x < this.camara + this.metros + 3);
  }
  #mundos(g, marco) {
    if (marco === undefined) return this.#paisaje(g.mundo, 0, this.ancho);
    const x = entre(0, Math.round(this.#x(marco)), this.ancho), izq = g.x < marco ? g.mundo : g.mundo - 1;
    if (x > 0) this.#paisaje(izq, 0, x);
    if (x < this.ancho) this.#paisaje(izq + 1, x, this.ancho);
    this.#cortina(this.#x(marco));
  }
  #cortina(x) {
    const c = this.ctx, r = .8 * this.k, g = c.createLinearGradient(x - r, 0, x + r, 0);
    g.addColorStop(0, "rgba(98,205,234,0)");
    g.addColorStop(.47, "rgba(170,235,255,.55)");
    g.addColorStop(.5, "rgba(255,255,255,.95)");
    g.addColorStop(.53, "rgba(170,235,255,.55)");
    g.addColorStop(1, "rgba(98,205,234,0)");
    c.fillStyle = g;
    c.fillRect(x - r, 0, r * 2, this.#y(.3));
  }

  /* ---------- lo que se toca ---------- */
  #cosas(g) {
    const t = this.efectos.tiempo;
    for (const o of g.cosas) if (!o.roto && o.y < 2) this.#sombra(o.x, o.y, .62);
    for (const o of g.cosas) {
      const giro = o.roto ? -o.t * 9 : 0, alfa = o.roto ? Math.max(0, 1 - o.t) : 1;
      const [pieza, dy] = o.tipo === "paloma" ? ["paloma" + Math.floor(modulo(t * 15 + o.x, 6)), .25]
        : [o.tipo, o.roto ? .4 : 0];
      this.#pieza(pieza, o.x, o.y + dy, { giro, alfa });
    }
  }
  #premios(g) {
    const t = this.efectos.tiempo;
    for (const p of g.premios) {
      const y = p.y + .2 + Math.sin(t * 4 + p.x) * .06;
      if (p.tipo === "pelota") {
        this.#brillo(p.x, y, .95 + .1 * Math.sin(t * 6));
        this.#pieza("pelota" + Math.floor(modulo(-t * 9, 6)), p.x, y, { sx: 1.05 });
      } else this.#pieza("hueso" + Math.floor(modulo(t * 7 + p.x * 2, 8)), p.x, y, { sx: .9 });
    }
  }
  #brillo(x, y, r, color = "255,246,170") {
    const c = this.ctx, X = this.#x(x), Y = this.#y(y), R = r * this.k,
      g = c.createRadialGradient(X, Y, R * .2, X, Y, R);
    g.addColorStop(0, `rgba(${color},.75)`);
    g.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = g;
    c.fillRect(X - R, Y - R, R * 2, R * 2);
  }
  #particulas() {
    const c = this.ctx;
    for (const p of this.efectos.particulas) {
      const r = p.radio * this.k;
      c.save();
      c.translate(this.#x(p.x), this.#y(p.y));
      c.rotate(p.giro);
      c.globalAlpha = p.alfa * Math.min(1, (1 - p.t / p.vida) * 2);
      c.fillStyle = p.color;
      c.beginPath();
      if (p.estrella) c.roundRect(-r, -r * .6, r * 2, r * 1.2, r * .3);
      else c.arc(0, 0, r, 0, 7);
      c.fill();
      c.restore();
    }
  }

  /* ---------- Benny y su coche ---------- */
  #coche(g) {
    const c = this.ctx, p = this.efectos.pose, x = g.x + p.dx, y = g.y + p.dy,
      tiembla = Math.sin(this.efectos.tiempo * 47) * .006, noche = MUNDOS[this.#mundo(g.mundo)].noche;
    this.#sombra(x, y, 1.5, .34);
    if (g.gracia > 0 && Math.sin(this.efectos.tiempo * 34) > .35) c.globalAlpha = .55;
    c.save();
    c.translate(this.#x(x), this.#y(y));
    c.rotate(-p.giro);
    c.scale(p.sx, p.sy);
    // desde aquí, (0, 0) es el centro del coche sobre el camino
    c.translate(-this.#x(0), -this.#y(0));
    if (noche) this.#faros();
    if (g.turbo > 0) this.#brillo(0, 1, 2.3, "98,205,234");
    this.#pieza("coche", 0, tiembla);
    this.#rotulo(tiembla);
    for (const dx of EJES) this.#llanta(dx, g);
    this.#benny(g, p, tiembla);
    c.restore();
    c.globalAlpha = 1;
  }
  #benny(g, p, tiembla) {
    const trote = g.piso ? Math.sin(g.x * 2.1) * .012 : 0;
    this.#pieza(g.turbo > 0 ? "jugador" : "benny", -.1, .6 + p.asoma + trote + tiembla,
      { sx: p.infla, giro: p.ladea + Math.sin(g.x * 1.05) * .012 });
  }
  #llanta(dx, g) {   // al correr mucho los rayos se barren: se pintan varios cuadros, uno encima de otro
    const vuelta = g.x / (RUEDA * ESCALA) / (Math.PI * 2 / 5) * 6, barre = g.v * (g.x > 0) > 7 ? 3 : 1;
    for (let i = 0; i < barre; i++)
      this.#pieza("rueda" + Math.floor(modulo(vuelta - i * 2, 6)), dx, RUEDA, { alfa: 1 / (i + 1) });
  }
  #rotulo(dy) {
    const c = this.ctx;
    c.fillStyle = "#101a2b";
    c.font = `800 ${.25 * this.k}px "Big Shoulders Display", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(this.numero, this.#x(-.1), this.#y(.462 + dy));
  }
  #faros() {
    const c = this.ctx, X = this.#x(1.45), Y = this.#y(.72), L = 4.6 * this.k,
      g = c.createLinearGradient(X, 0, X + L, 0);
    g.addColorStop(0, "rgba(255,236,170,.5)");
    g.addColorStop(1, "rgba(255,236,170,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(X, Y - .08 * this.k);
    c.lineTo(X + L, Y - .75 * this.k);
    c.lineTo(X + L, Y + .8 * this.k);
    c.lineTo(X, Y + .1 * this.k);
    c.fill();
  }

  /* ---------- por encima de todo ---------- */
  #lineas(fuerza, sentido) {
    const c = this.ctx, t = this.efectos.tiempo;
    c.fillStyle = "#ffffff";
    for (let i = 0; i < 16; i++) {
      const largo = (1.2 + modulo(i * .37, 1) * 2.4) * this.k, prisa = 1.3 + modulo(i * .27, 1);
      const x = (modulo(modulo(i * .618, 1) - sentido * t * prisa, 1.3) - .15) * this.ancho;
      c.globalAlpha = fuerza * (.10 + modulo(i * .53, 1) * .16);
      c.fillRect(x, modulo(i * .414, 1) * this.base, largo, Math.max(1, .022 * this.k));
    }
    c.globalAlpha = 1;
  }
  #velo(color, fuerza) {   // oscurece las orillas, con la forma de la pantalla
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
  #encima(partida, g) {
    if (partida.estado === "regresa") {
      this.#lineas(1.7, -1);
      this.#velo("20,110,150", .62);
    } else if (g.turbo > 0) {
      this.#lineas(.8, 1);
      this.#velo("51,181,217", .22);
    }
  }

  #encuadra(partida, dt) {   // de cerca al esperar y al perder; más abierto al correr
    const meta = { lista: 1.16, golpe: 1.07, fin: 1.09 }[partida.estado] ?? 1;
    this.#zoom += (meta - this.#zoom) * Math.min(1, dt * (partida.estado === "golpe" ? 9 : 3.2));
    if (Math.abs(meta - this.#zoom) < .002) this.#zoom = meta;
    // al sacudirse se acerca un poco: así la orilla del dibujo nunca se ve
    const [sx, sy, f] = this.efectos.camara, z = this.#zoom + f * .6, X = this.sitio * this.k, Y = this.base;
    this.ctx.setTransform(z, 0, 0, z, X * (1 - z) + sx * this.k, Y * (1 - z) + sy * this.k);
  }
  pinta(partida, dt) {
    const g = partida.vista, c = this.ctx;
    this.efectos.paso(dt, partida);
    this.camara = g.x - this.sitio;
    const marco = this.#marcoVisible(g);
    this.#encuadra(partida, dt);
    this.#mundos(g, marco);
    if (marco !== undefined) this.#pieza("marco0", marco, 0);
    this.#premios(g);
    this.#cosas(g);
    this.#particulas();
    this.#coche(g);
    if (marco !== undefined) this.#pieza("marco1", marco, 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    this.#encima(partida, g);
  }
}
