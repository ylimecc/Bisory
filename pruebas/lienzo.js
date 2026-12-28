/* Qué pintó Benny Runner en este cuadro, con el nombre de cada dibujo.
   Las medidas van en pixeles del dibujo: 37 por metro. */
"use strict";
const assert = require("node:assert/strict");
const { empieza, olvida } = require("./jugar.js");
const { BENNY, COSAS, PAISAJES } = require("../docs/juego/hojas.js");

// cada hoja, con el lugar de cada uno de sus dibujos
const HOJAS = { benny: BENNY, cosas: COSAS };
for (const [mundo, { capas, ...sueltas }] of Object.entries(PAISAJES)){
  const todas = { ...sueltas, ...Object.fromEntries(capas.map((c, i) => ["capa" + i, c])) };
  HOJAS[mundo] = Object.fromEntries(Object.entries(todas).map(([n, q]) => [n, q.de]));
}
/* De qué imagen de docs/ salió un dibujo, aunque pase por varios lienzos. */
const origen = imagen => imagen.src ?? origen(imagen.lienzo.pintado[0].imagen);
const enChico = (p, { recorte, ...d }) => {   // de pixeles del lienzo a pixeles del dibujo
  const { fino } = p.juego.pintor;
  return { ...d, x: d.x / fino, y: d.y / fino, ancho: d.ancho / fino, alto: d.alto / fino,
    recorte: recorte && enChico(p, recorte) };
};
/* Las piezas de este cuadro, con el nombre de su hoja y el suyo; `cuales` empieza como se llaman las que importan. */
const piezas = (p, cuales = "") => {
  const pantalla = p.uno("#juego canvas");
  return p.pista.pintado.map(d => {
    if (d.imagen === pantalla) return { ...enChico(p, d), hoja: "video", nombre: "video" };
    const hoja = origen(d.imagen).match(/(\w+)\.webp$/)[1], [x, y, w, h] = d.de, X = x + w / 2, Y = y + h / 2;
    const [nombre, [a, b, c, e]] = Object.entries(HOJAS[hoja])
      .find(([, [a, b, c, e]]) => X >= a && X < a + c && Y >= b && Y < b + e), orilla = +(hoja === "benny");
    assert.ok(x >= a - orilla && y >= b - orilla && x + w <= a + c + orilla && y + h <= b + e + orilla,
      `${nombre} toma pixeles de otro dibujo`);
    const pieza = { ...enChico(p, d), hoja, nombre };
    assert.deepEqual([pieza.ancho, pieza.alto], [w, h], `${nombre} se estira`);
    return pieza;
  }).filter(d => d.nombre.startsWith(cuales));
};
const trazos = p => p.pista.trazos.map(t => enChico(p, t));
const benny = p => piezas(p).filter(d => d.hoja === "benny");
const cuadro = (p, ms = 16) => {
  olvida(p);
  p.avanzar(ms);
  assert.equal(p.pista.abiertos, 0, "cada cuadro deja el lienzo como lo encontró");
};
/* Pinta un momento suelto, sin que la partida avance. */
const retrato = (p, vista = {}, { dt = 0, estado = "corre" } = {}) => {
  olvida(p);
  const { vista: ahora } = p.juego.partida;
  p.juego.pintor.pinta({ estado, vista: { ...ahora, cosas: [], premios: [], portal: Infinity, ...vista } }, dt);
};
const medio = d => [d.x + d.ancho / 2, d.y + d.alto / 2];
// hasta dónde llega, sin huecos desde la orilla izquierda, lo que pintan estos dibujos
const alcanza = L => L.toSorted((a, b) => a.x - b.x).reduce((n, d) => d.x <= n ? Math.max(n, d.x + d.ancho) : n, 0);
/* Una sombra: renglones pegados, centrados, y el de abajo más corto. */
const redonda = L => {
  const filas = L.toSorted((a, b) => a.y - b.y);
  for (const [i, t] of filas.entries()) if (i){
    assert.equal(t.y, filas[i - 1].y + filas[i - 1].alto, "sin huecos ni encimarse");
    assert.equal(medio(t)[0], medio(filas[0])[0], "centrada");
  }
  assert.ok(filas.at(-1).ancho < filas.at(-2).ancho && filas.every(t => t.alto), "redonda");
};
// ancho y alto de la caja, y pixeles de la pantalla por cada uno de la página
const PANTALLAS = [[1440, 610, 2], [1000, 560, 1], [768, 700, 2], [390, 560, 3], [844, 340, 3], [320, 420, 1],
  [600, 900, 2], [360, 740, 3], [2400, 1200, 1.25]];
const enCada = async (f, abrir = empieza) => {
  for (const [ancho, alto, densidad] of PANTALLAS)
    await f(await abrir({ ancho, alto, densidad }), `${ancho}×${alto} a ${densidad}`, { ancho, alto, densidad });
};

module.exports = { HOJAS, piezas, trazos, benny, cuadro, retrato, medio, alcanza, redonda, enCada };
