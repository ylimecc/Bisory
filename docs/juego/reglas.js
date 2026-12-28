/* Reglas de Benny Runner: sin pantalla, sonido ni reloj, para poder probarlas solas.
   Todo va en metros y segundos. x crece hacia adelante; y es la altura sobre el camino.
   Las cajas son [izquierda, abajo, ancho, alto], contadas desde Benny. */

import { entre } from "./cuentas.js";

// un metro son 37 pixeles del dibujo; las cajas se tomaron sobre los dibujos
export const METRO = 37;
const caja = (...pixeles) => pixeles.map(v => v / METRO);

export const SALTO = { impulso: 14.3, sube: 36.5, corta: 59.5, cae: 56.8, rebote: 11.6, memoria: .14 };
// velocidad inicial, metros de cada mundo y cuántos son
export const V0 = 7, TRAMO = 160, MUNDOS = 4;
// metros sin obstáculos alrededor del portal que cambia de mundo
export const LIBRE = { antes: 8, despues: 10 };
// huesos por replay, cuántos replays caben, y segundos de turbo y de gracia
export const HUESOS = 12, REPLAYS = 3, TURBO = 6, GRACIA = 1.3;
export const PUNTOS = { hueso: 5, rebote: 15, empuja: 10 };

/* Lo que choca de Benny es más chico que su dibujo, para que nunca se sienta injusto. En el aire no cuenta el hueco
   bajo la panza: solo el tronco y, al caer, las manos. */
const CABEZA = caja(14, 42, 24, 28), HOCICO = caja(38, 46, 10, 22), CUERPO = caja(-38, 0, 67, 36),
  TRONCO = caja(-40, 24, 70, 26), MANOS = caja(20, 13, 17, 11);
export const cajas = g => [CABEZA, HOCICO, ...(g.piso ? [CUERPO] : g.vy > 0 ? [TRONCO] : [TRONCO, MANOS])];
const ALCANCE = caja(-46, -8, 104, 92);                       // dónde se recogen los premios
// ancho y alto de lo que choca
export const CAJAS = {
  hidrante: caja(22, 38), calabazas: caja(34, 26), farol: caja(22, 44), brotes: caja(30, 32), muneco: caja(24, 44),
  basura: caja(26, 40), paloma: caja(26, 15), petirrojo: caja(26, 15),
};
/* Quién hace cada papel en cada mundo. El hidrante sale en todos. */
const PAPELES = [
  { chico: "calabazas", alto: "farol", ave: "paloma" },
  { chico: "brotes", alto: "farol", ave: "paloma" },
  { chico: "muneco", alto: "muneco", ave: "petirrojo" },
  { chico: "basura", alto: "basura", ave: "paloma" },
];
export const AVES = new Set(PAPELES.map(p => p.ave));
const quien = (papel, mundo) => PAPELES[mundo][papel] ?? papel;
const mide = papel => [0, 1].map(eje => Math.max(...PAPELES.map((_, mundo) => CAJAS[quien(papel, mundo)][eje])));
// a qué altura vuelan. La alta deja aire a la vista sobre las orejas: se nota que ahí no se brinca
const [baja, alta] = caja(20, 98);
export const VUELO = { baja, alta };

/* Lo que puede salir al camino: qué papel y a cuántos metros del centro, desde cuántos puntos y qué tan seguido. */
const FIGURAS = [
  { cosas: [["hidrante", 0]], desde: 0, peso: 3 },
  { cosas: [["chico", 0]], desde: 0, peso: 3 },
  { cosas: [["ave", 0, VUELO.baja]], desde: 40, peso: 2.5 },
  { cosas: [["hidrante", -.5], ["hidrante", .5]], desde: 50, peso: 3 },
  { cosas: [["ave", 0, VUELO.alta]], desde: 70, peso: 2 },
  { cosas: [["alto", 0]], desde: 90, peso: 3 },
  { cosas: [["hidrante", -.6], ["chico", .6]], desde: 160, peso: 2 },
  { cosas: [["hidrante", -1], ["hidrante", 0], ["hidrante", 1]], desde: 260, peso: 2 },
  { cosas: [["hidrante", -1.2], ["chico", 0], ["hidrante", 1.2]], desde: 500, peso: 1.5 },
].map(f => ({
  ...f, vuela: f.cosas[0][0] === "ave", alta: f.cosas[0][2] === VUELO.alta,
  ancho: Math.max(...f.cosas.map(([papel, x]) => x + mide(papel)[0] / 2)) * 2,
  alto: Math.max(...f.cosas.map(([papel, , y = 0]) => y + mide(papel)[1])),
}));

/* La altura de un salto completo a los t segundos. Los huesos se acomodan sobre esa curva. */
const SUBIDA = SALTO.impulso / SALTO.sube, CIMA = SALTO.impulso ** 2 / 2 / SALTO.sube;
const altura = t => t < SUBIDA ? SALTO.impulso * t - SALTO.sube * t * t / 2
  : CIMA - SALTO.cae * (t - SUBIDA) ** 2 / 2;
/* Cuántos segundos de un salto completo quedan por encima de una altura,
   y cuántos de esos sobran al librar una figura. */
const encima = alto => Math.sqrt(2 * (CIMA - alto) / SALTO.sube) + Math.sqrt(2 * (CIMA - alto) / SALTO.cae);
const holgura = (f, v) => f.alta ? 9 : encima(f.alto - TRONCO[1]) - (TRONCO[2] + f.ancho) / v;

// en pantallas angostas se ve menos camino, así que se corre menos
export const tope = ancho => entre(V0 + 1, ancho, 17);

export function nueva({ ancho = 17, semilla = 1, record = 0 } = {}) {
  return {
    ancho, sembrado: ancho, semilla, record, vivo: true,
    t: 0, x: 0, y: 0, v: V0, vy: 0, piso: true, tecla: false, memoria: 0,
    turbo: 0, gracia: 0, replays: 1, carga: 0, huesos: 0, extra: 0, puntos: 0, cien: 100, rompio: false,
    mundo: 0, portal: TRAMO, zancada: 0, siembra: V0 * 2.3, pelota: 130,
    cosas: [], premios: [], choque: null, avisos: [],
  };
}
export const copia = g => ({
  ...g, cosas: g.cosas.map(o => ({ ...o })), premios: g.premios.map(p => ({ ...p })), choque: null, avisos: [],
});
/* La ventana cambió de tamaño y, con ella, la velocidad: se vuelve a sembrar el camino de adelante,
   para que se pueda pasar. */
export function ajusta(g, ancho) {
  g.ancho = ancho;
  if (Math.abs(tope(ancho) - tope(g.sembrado)) < .5) return;
  g.sembrado = ancho;
  g.siembra = g.x + tope(ancho) * 1.6;
  for (const lista of ["cosas", "premios"]) g[lista] = g[lista].filter(o => o.roto || o.x < g.x);
}
export const salta = g => { g.tecla = true; g.memoria = SALTO.memoria; };
export const suelta = g => { g.tecla = false; };

/* Un número al azar de 0 a 1. La semilla va dentro de la partida: al regresar el tiempo, lo que sigue es lo mismo. */
function azar(g) {
  g.semilla = g.semilla + 0x6D2B79F5 | 0;
  let n = Math.imul(g.semilla ^ g.semilla >>> 15, 1 | g.semilla);
  n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n;
  return ((n ^ n >>> 14) >>> 0) / 4294967296;
}

/* ---------- lo que sale al camino ---------- */
function elige(g, v) {
  const caben = FIGURAS.filter(f => f.desde <= g.puntos && holgura(f, v) >= .22);
  let n = azar(g) * caben.reduce((s, f) => s + f.peso, 0);
  return caben.find(f => (n -= f.peso) < 0);
}
const lejosDelPortal = (g, x, ancho) => {   // si cae cerca de un portal, se recorre hasta después
  let m = g.portal;
  while (x > m + LIBRE.despues) m += TRAMO;
  return x + ancho > m - LIBRE.antes ? m + LIBRE.despues : x;
};
const fila = (g, x, y, n = 5) => {
  for (let i = 0; i < n; i++) g.premios.push({ tipo: "hueso", x: x + (i - (n - 1) / 2) * .8, y });
};
function arco(g, x, v) {
  const conPelota = x > g.pelota;
  if (conPelota) g.pelota = x + 380;
  for (let i = -2; i <= 2; i++)
    g.premios.push({ tipo: conPelota && !i ? "pelota" : "hueso", x: x + v * i * .1, y: altura(SUBIDA + i * .1) + 1 });
}
function pon(g, f, x, v) {
  const mundo = (g.mundo + (x > g.portal)) % MUNDOS;
  for (const [papel, dx, y = 0] of f.cosas) {
    // el ave viene hacia Benny: se pone más lejos, para que se crucen en su lugar
    const vx = f.vuela ? 1.2 + azar(g) * 1.2 : 0;
    g.cosas.push({ tipo: quien(papel, mundo), x: x + dx + vx * (x - g.x) / v, y, vx });
  }
}
function siembra(g) {
  const v = crucero(g), f = elige(g, v), x = lejosDelPortal(g, g.siembra, f.ancho) + f.ancho / 2;
  const pausa = Math.max(.95, 1.3 - g.puntos / 3000) + azar(g) * .8;
  pon(g, f, x, v);
  g.siembra = x + f.ancho / 2 + v * pausa;
  if (f.alta) { if (azar(g) < .7) fila(g, x, .9); }
  else if (azar(g) < .5) arco(g, x, v);
  if (pausa > 1.5) fila(g, x + f.ancho / 2 + v * pausa * .55, .9, 3);
}

/* ---------- el movimiento ---------- */
// la velocidad sin turbo
const crucero = g => V0 + (tope(g.ancho) - V0) * (1 - Math.exp(-g.t / 55));
function avanza(g, dt) {
  const turbo = g.turbo > 0;
  g.t += dt;
  g.memoria -= dt;
  g.gracia = Math.max(0, g.gracia - dt);
  g.turbo = Math.max(0, g.turbo - dt);
  if (turbo && !g.turbo) { g.gracia = GRACIA; g.avisos.push("turbo-fin"); }
  g.v += (crucero(g) * (g.turbo > .6 ? 1.3 : 1) - g.v) * Math.min(1, dt * 5);
  g.x += g.v * dt;
  g.zancada += (13 + g.v * .74) * dt;   // en cuál de los 8 dibujos de su galope va
}
const cae = g => g.vy <= 0 ? SALTO.cae : g.tecla ? SALTO.sube : SALTO.corta;
function brinca(g, dt) {
  if (g.piso && g.memoria > 0) {
    Object.assign(g, { vy: SALTO.impulso, piso: false, memoria: 0 });
    g.avisos.push("salto");
  }
  if (g.piso) return;
  const a = cae(g);
  g.y += g.vy * dt - a * dt * dt / 2;
  g.vy -= a * dt;
  if (g.y <= 0) { Object.assign(g, { y: 0, vy: 0, piso: true }); g.avisos.push("cae"); }
}
function cruza(g) {
  if (g.x < g.portal) return;
  g.mundo = (g.mundo + 1) % MUNDOS;
  g.portal += TRAMO;
  g.avisos.push("mundo");
}

/* ---------- lo que se toca ---------- */
const seTocan = (g, [x, y, ancho, alto], o, [w, h]) => g.x + x < o.x + w / 2 && g.x + x + ancho > o.x - w / 2
  && g.y + y < o.y + h && g.y + y + alto > o.y;
const toca = (g, o) => cajas(g).some(c => seTocan(g, c, o, CAJAS[o.tipo]));
// caer sobre un ave: aquí sí cuentan las patas, y tienen que venir por arriba
const pisa = (g, o) => AVES.has(o.tipo) && g.vy < 0 && g.y > o.y + CAJAS[o.tipo][1] * .3
  && seTocan(g, CUERPO, o, CAJAS[o.tipo]);
const rompe = (g, o, aviso, vx, vy) => {
  Object.assign(o, { roto: true, t: 0, vx, vy });
  g.extra += PUNTOS[aviso];
  g.avisos.push(aviso);
};
function vuela(o, dt) { o.t += dt; o.x += o.vx * dt; o.y += o.vy * dt; o.vy -= 32 * dt; }
function golpea(g, o) {
  if (g.turbo > 0) return rompe(g, o, "empuja", g.v * 1.5, 9);
  if (g.gracia > 0) return;
  if (pisa(g, o)) { rompe(g, o, "rebote", 2, -4); g.vy = SALTO.rebote; return; }
  g.vivo = false; g.choque = o; g.avisos.push("golpe");
}
function choca(g, dt) {
  for (const o of g.cosas) {
    if (o.roto) { vuela(o, dt); continue; }
    o.x -= o.vx * dt;
    if (pisa(g, o) || toca(g, o)) golpea(g, o);
    if (!g.vivo) return;
  }
}
function guarda(g) {   // un hueso a la carga; cuando se llena, da un replay
  g.huesos++;
  if (g.replays === REPLAYS || ++g.carga < HUESOS) return;
  g.carga = 0;
  g.replays++;
  g.avisos.push("carga");
}
function jala(g, p, dt) {
  const dx = g.x - p.x, dy = g.y + 1 - p.y;
  if (Math.abs(dx) < 5) { p.x += dx * dt * 9; p.y += dy * dt * 9; }
}
function recoge(g, dt) {
  for (const p of g.premios) {
    if (g.turbo > 0) jala(g, p, dt);
    if (!seTocan(g, ALCANCE, p, [.4, .4])) continue;
    p.fuera = true;
    g.avisos.push(p.tipo);
    if (p.tipo === "hueso") guarda(g);
    else g.turbo = TURBO;
  }
}
function limpia(g) {
  const atras = g.x - g.ancho;
  g.cosas = g.cosas.filter(o => o.x > atras && !(o.roto && o.t > 1.6));
  g.premios = g.premios.filter(p => !p.fuera && p.x > atras);
}
function cuenta(g) {
  g.puntos = Math.floor(g.x) + g.huesos * PUNTOS.hueso + g.extra;
  if (g.puntos >= g.cien) { g.cien = Math.floor(g.puntos / 100) * 100 + 100; g.avisos.push("cien"); }
  if (!g.rompio && g.record > 0 && g.puntos > g.record) { g.rompio = true; g.avisos.push("record"); }
}

function pasito(g, dt) {
  avanza(g, dt);
  brinca(g, dt);
  cruza(g);
  while (g.siembra < g.x + g.ancho + 2) siembra(g);
  choca(g, dt);
  if (!g.vivo) return;
  recoge(g, dt);
  limpia(g);
  cuenta(g);
}
/* Avanza la partida. Un cuadro muy largo se reparte en pasitos, para no atravesar nada. */
export function paso(g, dt) {
  const n = Math.ceil(dt * 50);
  for (let i = 0; i < n && g.vivo; i++) pasito(g, dt / n);
}
