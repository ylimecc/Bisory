/* Abre Benny Runner en la 404 y lo juega como lo haría una persona: lo usan las pruebas de pantalla y las de dibujo. */
"use strict";
const assert = require("node:assert/strict");
const { abrir } = require("./navegador.js");

/* Arma la 404 con un juego propio, para poder acomodar la partida. */
async function arma({ opciones, ...visita } = {}){
  const p = await abrir("404.html", { cambiar: h => h.replace('<script type="module" src="404.js"></script>', ""),
    ...visita }), { Juego } = await import("../docs/juego/juego.js");
  const juego = new Juego(p.id("juego"), opciones);
  return Object.assign(p, { juego, pista: p.uno("#juego canvas").lienzo });
}
/* Las imágenes de mentira llegan en seguida: si no abre a la primera, no va a abrir, y esperarlo sería para siempre. */
async function abre(o){
  const p = await arma(o);
  let abrio = false;
  p.juego.abre().then(() => { abrio = true; });
  await p.respira();
  assert.ok(abrio, "el juego no abrió");
  return p;
}
const estado = p => p.id("juego").dataset.estado, g = p => p.juego.partida.g,
  leido = (p, sel) => p.texto(p.uno(sel)).replace(/\s+/g, " ").trim(),
  luces = (p, clave) => p.todos(`[data-j=${clave}] .va`).length;
const toca = (p, dedo = 1) => p.id("juego").dispara("pointerdown", { button: 0, pointerId: dedo }),
  suelta = (p, dedo = 1) => p.raiz.dispara("pointerup", { pointerId: dedo });
const empieza = async o => {
  const p = await abre(o);
  toca(p);
  suelta(p);
  p.avanzar(1200);
  assert.equal(estado(p), "corre");
  assert.equal(g(p).y, 0);
  return p;
};
// el lienzo de mentira apunta todo lo que se pinta: aquí se borra lo de antes
const olvida = p => { p.pista.pintado.length = p.pista.trazos.length = 0; };
const hasta = (p, que, ms = 20000) => {
  for (let t = 0; t < ms && estado(p) !== que; t += 16){
    olvida(p);
    p.avanzar(16);
  }
  assert.equal(estado(p), que);
};
// lo que dura el regreso; `cada` hace que pase cada cuadro
const mientrasRegresa = (p, cada) => {
  for (let i = 0; estado(p) === "regresa"; i++){
    assert.ok(i < 600, "el regreso no termina");
    cada();
  }
};
// deja pasar el tiempo con el camino vacío; `cada` mira cada cuadro
const solo = (p, ms, cada = () => {}) => {
  for (let t = 0; t < ms; t += 16){
    Object.assign(g(p), { cosas: [], premios: [], portal: Infinity });
    olvida(p);
    p.avanzar(16);
    cada();
  }
};
// un obstáculo justo enfrente
const pon = (p, tipo, y = 0) => { g(p).cosas = [{ tipo, x: g(p).x + 4, y, vx: 0 }]; };
const cima = (p, ms = 1000) => {
  let y = 0;
  solo(p, ms, () => { y = Math.max(y, g(p).y); });
  return y;
};

module.exports = { arma, abre, empieza, estado, g, leido, luces, toca, suelta, olvida, hasta, mientrasRegresa, solo,
  pon, cima };
