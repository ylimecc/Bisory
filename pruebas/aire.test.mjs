/* Pruebas de lo que flota en cada mundo de Benny Runner: hojas, luciérnagas, nieve y lluvia. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { pintaAire } from "../docs/juego/aire.js";
import { MUNDOS } from "../docs/juego/mundos.js";

const ANCHO = 480, ALTO = 300, PISO = 250;
/* Todo lo que flota en un instante; cada cosa, con los cuadritos que la forman. */
const mira = (mundo, { tiempo = 5, camara = 0, ...v } = {}) => {
  const cosas = [], c = {
    globalAlpha: 1,
    set fillStyle(color) { cosas.push(Object.assign([], { color })); },
    fillRect(x, y, w, h) {
      assert.ok([x, y, w, h].every(Number.isInteger) && w > 0 && h > 0, "en pixeles enteros");
      cosas.at(-1).push({ x, y, w, h, alfa: this.globalAlpha });
    },
  };
  pintaAire(c, MUNDOS[mundo].aire, { ancho: ANCHO, alto: ALTO, piso: PISO, camara, tiempo, ...v });
  assert.equal(c.globalAlpha, 1, "no apaga lo que sigue");
  return cosas;
};
const pixeles = L => {
  const todos = new Set();
  for (const { x, y, w, h } of L) for (let i = 0; i < w * h; i++) todos.add(`${x + i % w},${y + (i / w | 0)}`);
  return todos;
};
const caja = L => {
  const [x, y] = [Math.min(...L.map(q => q.x)), Math.min(...L.map(q => q.y))];
  return { x, y, w: Math.max(...L.map(q => q.x + q.w)) - x, h: Math.max(...L.map(q => q.y + q.h)) - y };
};
const promedio = L => L.reduce((s, v) => s + v, 0) / L.length;
// cuánto se movió cada una en 20 milésimas, sin las que en ese momento dieron la vuelta
const movio = (mundo, antes, luego) => {
  const [a, b] = [antes, luego].map(v => mira(mundo, v));
  return a.map((L, i) => L.length && b[i].length ? { L, dx: b[i][0].x - L[0].x, dy: b[i][0].y - L[0].y } : null)
    .filter(q => q && Math.abs(q.dx) < 60 && Math.abs(q.dy) < 60);
};

test("cada hoja da vueltas al caer: acostada, abierta, de canto y abierta; las de cerca, más grandes y más rápidas", () => {
  const formas = new Set(), lados = new Set();
  for (let t = 0; t < 40; t++){
    const L = mira(0, { tiempo: t * .2 });
    for (const [i, hoja] of L.entries()){
      const { w, h } = caja(hoja), n = pixeles(hoja).size, lado = Math.max(w, h);
      lados.add(lado);
      formas.add(w === lado && h === 1 ? "acostada" : h === lado && w === 1 ? "de canto" : "abierta");
      if (w > 1 && h > 1) assert.deepEqual([w, h, n], [lado, lado, lado ** 2 - 1], `hoja ${i}: redondita, sin una esquina`);
      assert.ok(MUNDOS[0].aire.colores.includes(hoja.color));
    }
  }
  assert.deepEqual([...formas].sort(), ["abierta", "acostada", "de canto"]);
  assert.deepEqual([...lados].sort(), [2, 3]);
  const vuelta = t => mira(0, { tiempo: t }).map(L => caja(L)).map(({ w, h }) => w === 1 ? 2 : h === 1 ? 0 : 1);
  const [a, b, c] = [vuelta(3), vuelta(3.2), vuelta(3.4)];
  assert.ok(a.every((v, i) => v === 1 ? b[i] !== 1 && c[i] === 1 : b[i] === 1 && c[i] === 2 - v), "en orden");
  const caen = [[], []];
  for (let t = 0; t < 20; t += .5) for (const { L, dy } of movio(0, { tiempo: t }, { tiempo: t + .5 })){
    const { w, h } = caja(L);
    caen[+(Math.max(w, h) > 2)].push(dy);
  }
  const [lejos, cerca] = caen.map(promedio);
  assert.ok(lejos > 8 && cerca > lejos + 2 && cerca < 25, `${lejos} y ${cerca} pixeles en medio segundo`);
});

test("los copos son cuadritos: los de cerca, más grandes y más rápidos", () => {
  const L = movio(2, { tiempo: 5 }, { tiempo: 5.5 }), de = lado => L.filter(q => q.L[0].w === lado);
  for (const { L: [q, ...mas] } of L) assert.ok(q.w === q.h && !mas.length);
  assert.ok(de(1).length > 20 && de(2).length > 10 && de(1).length + de(2).length === L.length);
  assert.ok(promedio(de(2).map(q => q.dy)) > promedio(de(1).map(q => q.dy)) + 4, "caen más aprisa");
  assert.ok(L.every(q => q.dy > 12 && q.dy < 32 && q.dx < 0 && q.dx > -10), "sin prisa, con algo de viento");
});

test("la lluvia cae inclinada, en rayitas de una pieza, y salpica donde toca el camino", () => {
  const salpican = new Set();
  for (let t = 0; t < 60; t++) for (const gota of mira(3, { tiempo: t * .037 })){
    const raya = gota.slice(0, 4), agua = gota.slice(4), { x, y } = raya[0];
    assert.deepEqual(raya.map(q => [q.x - x, q.y - y, q.w, q.h]), [0, 1, 2, 3].map(i => [0 - i, i * 2, 1, 2]));
    assert.ok(raya.every(q => q.alfa === raya[0].alfa) && raya[0].alfa > .3 && raya[0].alfa < .6, "translúcida");
    for (const q of agua){
      salpican.add(x);
      assert.deepEqual([q.x + 1, q.y, q.w, q.h], [x, PISO + 1, 3, 1]);
      assert.ok(y + 8 > PISO + 1 && y < PISO + 12, "al tocarlo");
    }
  }
  assert.ok(salpican.size > 20);
  const L = movio(3, { tiempo: 5 }, { tiempo: 5.05 });
  const [tenues, claras] = [false, true].map(clara => promedio(L.filter(q => q.L[0].alfa > .44 === clara).map(q => q.dy)));
  assert.ok(claras > tenues + 1.5, "la de cerca es más clara y más rápida");
  assert.ok(L.every(q => q.dy > 15 && q.dy < 27), "cae aprisa");
});

test("cada luciérnaga es una lucecita con su halo, que se prende y se apaga poco a poco mientras pasea", () => {
  const brillos = new Map(), lugares = new Map();
  for (let t = 0; t < 400; t++) for (const [i, L] of mira(1, { tiempo: t * .05 }).entries()){
    const alfa = L.length ? L.at(-1).alfa : 0, [antes] = brillos.get(i)?.slice(-1) ?? [alfa];
    assert.ok(Math.abs(alfa - antes) < .15, "sin destellar");
    brillos.set(i, [...brillos.get(i) ?? [], alfa]);
    if (!L.length) continue;
    const [halo, luz] = [L.slice(0, 2), L.slice(2)], [a, b] = [caja(halo), caja(luz)];
    lugares.set(i, [...lugares.get(i) ?? [], [b.x, b.y]]);
    assert.deepEqual([a.w, a.h, pixeles(halo).size, b.w, b.h, pixeles(luz).size], [5, 5, 21, 3, 3, 5], "redondas");
    assert.deepEqual([b.x - a.x, b.y - a.y], [1, 1], "la luz va en medio");
    const P = pixeles(halo), espejo = q => q.split(",").map((v, i) => 2 * [a.x, a.y][i] + 4 - v).join();
    assert.ok([...P].every(q => P.has(espejo(q))), "parejo hacia todos lados");
    assert.ok(halo.every(q => q.alfa < alfa / 2) && halo[0].alfa > alfa / 5);
  }
  for (const L of brillos.values()) assert.ok(Math.max(...L) > .95 && L.filter(v => !v).length > 100, "se prende y se apaga");
  for (const L of lugares.values()) for (const eje of [0, 1]){
    const paso = L.slice(1).map((q, i) => Math.abs(q[eje] - L[i][eje])).filter(v => v < 200);   // sin contar la vuelta
    assert.ok(new Set(L.map(q => q[eje])).size > 6 && Math.max(...paso) < 30, "pasea sin brincar");
  }
});

test("al correr, lo de cerca se queda atrás más pronto; si nadie se mueve ni pasa el tiempo, nada cambia", () => {
  for (const mundo of MUNDOS.keys()){
    const { tipo } = MUNDOS[mundo].aire, L = movio(mundo, { camara: 900 }, { camara: 940 }).map(q => -q.dx);
    assert.ok(L.length > 8 && L.every(v => v > 8 && v < 60), `${tipo}: ${Math.min(...L)} a ${Math.max(...L)}`);
    assert.ok(Math.max(...L) > Math.min(...L) * 1.8, `${tipo}: unas cerca y otras lejos`);
    assert.deepEqual(mira(mundo), mira(mundo));
  }
});

test("todo aparece y desaparece fuera de la pantalla, y la llena pareja, del ancho que sea", () => {
  for (const mundo of [0, 2, 3]) for (const [ancho, alto] of [[480, 300], [300, 420], [1200, 250]]){
    const { tipo } = MUNDOS[mundo].aire, v = { ancho, alto, piso: alto - 50 }, X = [], Y = [];
    for (let t = 0; t < 120; t++){
      const [a, b] = [0, .016].map(dt => mira(mundo, { ...v, tiempo: t * .4 + dt, camara: (t * .4 + dt) * 300 }));
      for (const [i, L] of a.entries()){
        const [q, luego] = [caja(L.slice(0, 4)), caja(b[i].slice(0, 4))];
        X.push(q.x / ancho);
        Y.push(q.y / alto);
        const orilla = o => o.x < 12 || o.x + o.w > ancho - 12 || o.y < 12 || o.y + o.h > alto - 12;
        if (Math.abs(q.x - luego.x) > 40 || Math.abs(q.y - luego.y) > 40)
          assert.ok(orilla(q) && orilla(luego), `${tipo}: da la vuelta en ${q.x}, ${q.y} y sale en ${luego.x}, ${luego.y}`);
      }
    }
    for (const L of [X, Y]) assert.ok(Math.min(...L) < 0 && Math.max(...L) >= 1, `${tipo}: entra y sale por fuera`);
    for (const L of [X, Y]) for (let i = 0; i < 5; i++){
      const parte = L.filter(v => v >= i / 5 && v < (i + 1) / 5).length / L.length;
      assert.ok(parte > .13 && parte < .27, `${tipo} en ${ancho}×${alto}: ${Math.round(parte * 100)} % en un quinto`);
    }
    const [n, doble] = [ancho, ancho * 2].map(ancho => mira(mundo, { ...v, ancho }).length);
    assert.ok(Math.abs(n - doble / 2) <= 1, "el doble de ancho, el doble de cosas");
  }
});
