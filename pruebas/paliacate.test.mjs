/* El paliacate de Benny por sí solo: cómo ondea y cómo queda pintado, pixel por pixel. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { Paliacate } from "../docs/juego/paliacate.js";

const ROJOS = ["#c23030", "#e0443a", "#f2503f", "#ff8d73"], CLAROS = [ROJOS[1], ROJOS[3]], ORILLA = "#5a1420",
  LUZ = "la luz del mundo", CRUZ = [[-1, 0], [1, 0], [0, -1], [0, 1]],
  ALREDEDOR = [...CRUZ, [-1, -1], [1, -1], [-1, 1], [1, 1]];

/* Un lienzo de verdad, muy chico: sabe de qué color queda cada pixel. */
class Pixeles {
  #pintado = new Map();
  #cajas = [];
  beginPath(){ this.#cajas = []; }
  rect(...caja){
    assert.ok(caja.every(v => Math.abs(v) < 1e4), `pinta en ${caja}`);   // pintar algo sin fin no terminaría nunca
    this.#cajas.push(caja);
  }
  fill(){
    for (const [x, y, w, h] of this.#cajas)
      for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) this.#pintado.set(i * 1000 + j, [i, j, this.fillStyle]);
  }
  en(x, y){ return this.#pintado.get(x * 1000 + y)?.[2]; }
  /* Los pixeles de estos colores: [x, y, color]. */
  de(colores){ return [...this.#pintado.values()].filter(q => colores.includes(q[2])); }
}
const pinta = p => {
  const c = new Pixeles();
  p.pinta(c, 0, 0, LUZ);
  return c;
};
/* Tres segundos con el nudo quieto y viento parejo, ya que agarró ritmo. */
function ondea(viento){
  const p = new Paliacate();
  return Array.from({ length: 300 }, () => {
    p.paso(1 / 60, 0, 0, viento, 0);
    return pinta(p);
  }).slice(120);
}
const extremos = L => [Math.min(...L), Math.max(...L)],
  media = L => L.reduce((a, b) => a + b) / L.length;
// la segunda punta va encima, así que siempre se ve entera: sus pixeles en una columna, y hasta dónde llega sin cortarse
const ALTURAS = Array.from({ length: 60 }, (_, i) => i - 45);
const columna = (c, x) => ALTURAS.filter(y => ROJOS.indexOf(c.en(x, y)) > 1);
const fin = c => {
  let x = 0;
  while (columna(c, x - 1).length) x--;
  return x;
};

test("lleva una orilla oscura y otra del color del mundo, de un pixel cada una y con las esquinas suaves", () => {
  for (const viento of [26, 190, 450]) for (const c of ondea(viento).filter((_, i) => i % 9 === 0)){
    const junto = ([x, y], lados) => lados.map(([i, j]) => c.en(x + i, y + j));
    for (const q of c.de(ROJOS)) assert.ok(junto(q, ALREDEDOR).every(v => v && v !== LUZ), `la tela se sale en ${q}`);
    for (const q of c.de([ORILLA])) assert.ok(junto(q, CRUZ).every(Boolean), `falta luz junto a ${q}`);
    for (const q of c.de([LUZ])) assert.ok(junto(q, CRUZ).some(v => v && v !== LUZ), `sobra luz en ${q}`);
  }
});

test("nace en el nudo, va parejo hacia atrás y termina angosto, sin cortarse; el brillo empieza lejos del nudo", () => {
  for (const viento of [26, 190, 450]){
    const L = ondea(viento), delgado = x => Math.min(...L.map(c => columna(c, x === "fin" ? fin(c) : x).length));
    assert.deepEqual([1, -6, -17, -23, "fin"].map(delgado), [3, 3, 3, 3, 2]);
    for (const c of L){
      const rojo = c.de(ROJOS), nudo = extremos(rojo.filter(([x]) => x === 0).map(([, y]) => y));
      assert.ok(nudo[0] <= 0 && nudo[1] === 2 && Math.max(...rojo.map(([x]) => x)) === 1, "pegado al nudo");
      assert.ok(fin(c) >= -31 && fin(c) <= -26, `mide ${-fin(c)}`);
      const brillo = Math.max(...c.de(CLAROS).map(([x]) => x));
      assert.ok(brillo >= -6 && brillo <= -4, `el brillo empieza en ${brillo}`);
    }
  }
});

test("con más viento ondea más alto y siempre al mismo ritmo; sin viento se queda sobre el lomo", () => {
  // qué tan alto llega la punta, a qué altura anda y cuánto se separa de la otra, en pixeles
  for (const [viento, sube, anda, separa] of [[26, [5, 6], 5.6, [-6, -3]], [190, [-7, 4.5], -1.4, [-12, 9]],
    [450, [-13, 4.5], -4.6, [-16, 14]]]){
    const L = ondea(viento), Y = L.map(c => media(columna(c, fin(c) + 1))), m = media(Y);
    const otra = L.map(c => c.de(ROJOS.slice(0, 2))).flatMap((q, i) => {
      const x = Math.min(...q.map(v => v[0]));
      return q.length ? media(q.filter(v => v[0] <= x + 1).map(v => v[1])) - Y[i] : [];   // a veces queda tapada
    });
    const cerca = (a, b, que) => assert.ok(Math.abs(a - b) <= 1, `con ${viento} de viento, ${que}: ${a}, y no ${b}`);
    for (const k of [0, 1]){
      cerca(extremos(Y)[k], sube[k], "la punta llega a");
      cerca(extremos(otra)[k], separa[k], "se separan");
    }
    cerca(m, anda, "anda a");
    const vueltas = Y.filter((y, i) => i && (y - m) * (Y[i - 1] - m) < 0).length / 2;
    if (viento > 26) assert.ok(vueltas >= 4 && vueltas <= 5.5, `ondea ${vueltas} veces en 3 segundos`);
  }
});

test("si Benny cambia de lugar de golpe, el paliacate va con él; si se mueve poco, la tela lo sigue", () => {
  const p = new Paliacate(), forma = (x = 0, y = 0) => pinta(p).de(ROJOS).map(q => [q[0] - x, q[1] - y, q[2]]).join(" ");
  for (let i = 0; i < 90; i++) p.paso(1 / 60, 0, 0, 190, 0);
  const antes = forma();
  p.paso(0, 60, -30, 190, 0);
  assert.equal(forma(60, -30), antes, "de golpe: la misma forma, en el lugar nuevo");
  p.paso(0, 70, -30, 190, 0);
  assert.notEqual(forma(70, -30), antes);
  p.paso(0, 60, -30, 190, 0);
  assert.equal(forma(60, -30), antes, "la tela no se había movido: solo el nudo");
  p.paso(0, 85, -45, 190, 1);
  assert.equal(forma(85, -45), antes, "junto con él");
  p.paso(0, 116, -59, 190, 0);
  assert.equal(forma(116, -59), antes, "al levantarse y echar a correr, también es de golpe");
});

test("al correr y saltar va sobre el lomo: nunca asoma por la panza, sea la pantalla de 30 o de 144 cuadros", () => {
  for (const cuadros of [30, 60, 120, 144]){
    const p = new Paliacate();
    for (let i = 0; i < 360; i++){
      const t = i / cuadros % 1.4, y = Math.round(t < .62 ? 95 * (((t - .31) / .31) ** 2 - 1) : 2 * Math.sin(t * 22));
      p.paso(1 / cuadros, 0, y, 190, .55);
      const baja = Math.max(...pinta(p).de(ROJOS).map(q => q[1])) - y;
      assert.ok(baja <= 8, `a ${cuadros} cuadros baja ${baja}`);
    }
  }
});

test("aguanta horas y cualquier brinco sin romperse", () => {
  const p = new Paliacate();
  for (let i = 0; i < 60000; i++){
    const brinco = i % 97 ? 1 : 30;
    p.paso(1 / 60, Math.sin(i) * brinco, Math.cos(i * 1.7) * brinco, 26 + i % 600, i % 3 / 2);
  }
  const c = pinta(p);
  assert.ok(fin(c) > -60 && c.de(ROJOS).length > 100);
});
