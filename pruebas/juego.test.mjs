/* Pruebas de las reglas de Benny Runner: corren las de docs/juego/, no una copia. Sin dependencias: node --test desde la raíz del repo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../docs/juego/reglas.js";
import { Cinta } from "../docs/juego/cinta.js";
import { piloto } from "../docs/juego/piloto.js";
import { HOJA } from "../docs/juego/hojas.js";

const HZ = 60;
/* Partida sin nada en el camino, para poner a mano lo que se quiere probar. */
const vacia = (o = {}) => Object.assign(R.nueva({ ancho: 17, semilla: 1, ...o }), { siembra: Infinity });
/* Corre la partida y devuelve los avisos que dio. */
function corre(g, seg, { hz = HZ, cada = () => {} } = {}) {
  const avisos = [];
  for (let i = 0; i < seg * hz && g.vivo; i++) {
    cada(g, i / hz);
    R.paso(g, 1 / hz);
    avisos.push(...g.avisos);
    g.avisos.length = 0;
  }
  return avisos;
}
const pon = (g, tipo, lejos, y = 0, vx = 0) => {
  const o = { tipo, x: g.x + lejos, y, vx }; g.cosas.push(o); return o;
};
const cuantos = (avisos, cual) => avisos.filter(a => a === cual).length;
const pico = (g, seg, opciones) => {
  let m = 0;
  corre(g, seg, { ...opciones, cada: (g, t) => { opciones?.cada?.(g, t); m = Math.max(m, g.y); } });
  return m;
};

/* ---------- el salto ---------- */
test("dejar la tecla hace un salto más alto que un toque, y los dos regresan al camino", () => {
  const salto = soltar => {
    const g = vacia();
    R.salta(g);
    const m = pico(g, 1.5, { cada: (g, t) => { if (soltar && t > .05) R.suelta(g); } });
    assert.equal(g.y, 0);
    assert.equal(g.piso, true);
    return m;
  };
  const largo = salto(false), corto = salto(true);
  assert.ok(largo > corto + .5, `largo ${largo}, corto ${corto}`);
  assert.ok(corto > R.CAJAS.cono[1] + .15, `el salto corto, de ${corto.toFixed(2)} m, libra un cono`);
});
test("el salto llega igual de alto en pantallas de 60, 90 y 144 Hz", () => {
  const altos = [60, 90, 144].map(hz => { const g = vacia(); R.salta(g); return pico(g, 1.5, { hz }); });
  assert.ok(Math.max(...altos) - Math.min(...altos) < .05, altos.join());
});
test("un salto completo dura menos de 0.85 s: Benny ya cayó cuando llega lo que sigue", () => {
  const g = vacia();
  R.salta(g);
  let aire = 0;
  corre(g, 2, { hz: 240, cada: g => { if (!g.piso) aire += 1 / 240; } });
  assert.ok(aire > .6 && aire < .85, `${aire.toFixed(3)} s en el aire`);
});
test("brincar un poco antes de caer cuenta; en el aire no hay doble salto", () => {
  const h = vacia();
  R.salta(h);
  corre(h, .3);
  const antes = h.vy;
  R.salta(h);
  corre(h, 1 / HZ);
  assert.ok(h.vy < antes, "en el aire no vuelve a subir");
  const g = vacia();
  R.salta(g);
  let pedido = false;
  const avisos = corre(g, 1.3, { cada: g => {
    if (!pedido && g.vy < 0 && g.y < .5) { R.salta(g); pedido = true; }
  } });
  assert.equal(cuantos(avisos, "salto"), 2);
});
test("un cuadro muy largo, como al volver a la pestaña, no atraviesa obstáculos", () => {
  const g = vacia();
  pon(g, "cono", 3);
  for (let i = 0; i < 8 && g.vivo; i++) R.paso(g, .25);
  assert.equal(g.vivo, false);
});

/* ---------- lo que choca ---------- */
test("si nadie brinca, la partida se acaba con un solo golpe", () => {
  for (let s = 1; s <= 20; s++) {
    const g = R.nueva({ ancho: 14, semilla: s }), a = corre(g, 60);
    assert.equal(g.vivo, false);
    assert.equal(cuantos(a, "golpe"), 1);
    assert.ok(g.cosas.includes(g.choque));
  }
});
test("cada obstáculo choca de frente y se libra con un salto a tiempo", () => {
  for (const [tipo, y] of [["cono", 0], ["hidrante", 0], ["valla", 0], ["paloma", R.PALOMA.baja]]) {
    const g = vacia();
    pon(g, tipo, 8, y);
    corre(g, 2);
    assert.equal(g.vivo, false, `${tipo} debía chocar`);
    const h = vacia(), o = pon(h, tipo, 8, y);
    corre(h, 2, { cada: h => { if (o.x - h.x < h.v * .36) R.salta(h); } });
    assert.equal(h.vivo, true, `${tipo} se debía librar`);
  }
});
test("la paloma alta no toca a Benny si sigue de frente; si brinca, choca", () => {
  const g = vacia();
  pon(g, "paloma", 8, R.PALOMA.alta);
  corre(g, 2);
  assert.equal(g.vivo, true);
  let golpes = 0;
  for (let espera = .2; espera < .9; espera += .05) {
    const h = vacia();
    pon(h, "paloma", 8, R.PALOMA.alta);
    let ya = false;
    corre(h, 2, { cada: (h, t) => { if (!ya && t >= espera) { R.salta(h); ya = true; } } });
    golpes += !h.vivo;
  } assert.ok(golpes >= 3, `${golpes} golpes`);
});
test("caer sobre una paloma la libra, rebota y da puntos", () => {
  const g = vacia();
  Object.assign(g, { piso: false, y: 1.9, vy: -3 });
  const o = pon(g, "paloma", .5, R.PALOMA.baja), avisos = corre(g, .5);
  assert.ok(avisos.includes("rebote"));
  assert.equal(g.vivo, true);
  assert.equal(o.roto, true);
  assert.equal(g.extra, R.PUNTOS.rebote);
});
test("lo que choca es más chico que lo que se ve, para que nunca se sienta injusto", () => {
  for (const [tipo, [w, h]] of Object.entries(R.CAJAS))
    for (const n of tipo === "paloma" ? [0, 1, 2, 3, 4, 5].map(i => "paloma" + i) : [tipo]) {
      const [, , , , , , a, b] = HOJA[n];
      assert.ok(w <= a - .2 && h <= b - .15, `${n}: choca ${w} x ${h} y se ve ${a} x ${b}`);
    }
  const dibujo = n => HOJA[n].slice(4).map(v => v * R.ESCALA), [cx, , cw, ch] = dibujo("coche"),
    [bx, , bw] = dibujo("benny");
  assert.ok(R.COCHE[0] > cx + .1 && R.COCHE[0] + R.COCHE[2] < cx + cw - .1 && R.COCHE[3] < ch, "la caja del coche");
  assert.ok(R.BENNY[0] > bx && R.BENNY[0] + R.BENNY[2] < bx + bw, "la caja de Benny");
});

/* ---------- premios ---------- */
test("cada hueso se recoge una sola vez; doce llenan la carga y dan un replay, hasta tener tres", () => {
  const g = vacia(); assert.equal(g.replays, 1, "se empieza con uno");
  for (let i = 0; i < 40; i++) g.premios.push({ tipo: "hueso", x: g.x + 3 + i * .5, y: .7 });
  const avisos = corre(g, 4);
  assert.equal(g.huesos, 40);
  assert.equal(cuantos(avisos, "hueso"), 40);
  assert.equal(g.replays, R.REPLAYS);
  assert.equal(cuantos(avisos, "carga"), 2, "los que sobran no cuentan");
  assert.equal(g.carga, 0, "con los tres llenos ya no se junta más");
});
test("la pelota da el turbo: empuja lo que toca, corre más y al acabar deja un momento de gracia", () => {
  const g = vacia();
  g.premios.push({ tipo: "pelota", x: g.x + 2, y: .8 });
  corre(g, .5);
  assert.ok(g.turbo > 0);
  const o = pon(g, "hidrante", 6), rapido = g.v;
  const avisos = corre(g, 2);
  assert.equal(g.vivo, true);
  assert.equal(o.roto, true);
  assert.ok(avisos.includes("empuja"));
  assert.ok(g.v > rapido * 1.05 || g.v > R.V0 * 1.2, `${g.v} m/s`);
  const fin = corre(g, R.TURBO);
  assert.ok(fin.includes("turbo-fin"));
  assert.equal(g.turbo, 0);
  const h = vacia();
  h.turbo = .05;
  corre(h, .06);
  pon(h, "cono", 1);
  corre(h, .4);
  assert.equal(h.vivo, true, "recién acabado el turbo no choca");
  corre(h, 2);
  pon(h, "cono", 3);
  corre(h, 1);
  assert.equal(h.vivo, false);
});
test("en turbo, los huesos cercanos se vienen con Benny", () => {
  const cuenta = turbo => {
    const g = vacia();
    g.turbo = turbo;
    for (let i = 0; i < 10; i++) g.premios.push({ tipo: "hueso", x: g.x + 4 + i, y: 3.6 });
    corre(g, 2.5);
    return g.huesos;
  };
  assert.equal(cuenta(0), 0); assert.equal(cuenta(5), 10);
});

/* ---------- el camino ---------- */
test("siempre se puede pasar: 100 partidas de 5 minutos sin un solo choque", () => {
  for (const ancho of [9, 11, 14, 17, 22]) for (const hz of [60, 144]) for (let s = 1; s <= 10; s++) {
    const g = R.nueva({ ancho, semilla: s * 97 + ancho }); corre(g, 300, { hz, cada: piloto });
    assert.ok(g.vivo, `chocó: ancho ${ancho}, ${hz} Hz, semilla ${s}, a los ${g.t.toFixed(1)} s con ${g.choque?.tipo}`);
  }
});
/* Cuántos segundos hay para brincar un grupo y librarlo, a la velocidad que lleva la partida. */
function margen(ancho, t, grupo) {
  let bien = 0;
  for (let espera = 0; espera < .8; espera += .01) {
    const g = vacia({ ancho });
    g.t = t;
    R.paso(g, 0);
    const lejos = g.v * .8;
    for (const [tipo, dx, y, vx] of grupo) pon(g, tipo, lejos + dx + vx * .8, y, vx);
    let ya = false;
    corre(g, 1.8, { hz: 120, cada: (g, s) => { if (!ya && s >= espera) { R.salta(g); ya = true; } } });
    if (g.vivo) bien++;
  }
  return bien * .01;
}
test("una persona también puede: siempre hay al menos 0.18 s de margen para brincar", () => {
  const vistos = new Map();
  for (const ancho of [9, 11, 14, 17, 22]) for (let s = 1; s <= 10; s++) {
    const g = R.nueva({ ancho, semilla: s * 31 + ancho }); let hasta = 0;
    corre(g, 200, { cada: g => {
      piloto(g);
      const L = g.cosas.filter(o => o.x > hasta && !(o.y > 2)).sort((p, q) => p.x - q.x);
      if (!L.length || L[0].x > g.x + g.v * .9) return;
      const G = L.filter(o => o.x - L[0].x < 3.2);
      hasta = G.at(-1).x;
      const clave = [ancho, G.map(o => o.tipo).join("+"), Math.round(g.v)].join();
      if (!vistos.has(clave)) vistos.set(clave, [ancho, g.t, G.map(o => [o.tipo, o.x - G[0].x, o.y, o.vx])]);
    } });
  }
  let peor = [9];
  for (const [clave, v] of vistos) { const m = margen(...v); if (m < peor[0]) peor = [m, clave]; }
  if (process.env.VER) console.log("peor margen", peor, "grupos", vistos.size);
  assert.ok(vistos.size > 60, `solo vi ${vistos.size} grupos`);
  assert.ok(peor[0] >= .18, `margen de ${peor[0].toFixed(2)} s en ${peor[1]}`);
});
test("los cuatro mundos llegan en orden y después vuelve el primero", () => {
  const g = R.nueva({ ancho: 17, semilla: 5 }), orden = [], avisos = corre(g, 110, { cada: g => {
    piloto(g); if (orden.at(-1) !== g.mundo) orden.push(g.mundo);
  } });
  assert.deepEqual(orden.slice(0, 5), [0, 1, 2, 3, 0]);
  assert.equal(cuantos(avisos, "mundo"), orden.length - 1);
});
test("cerca del marco que cambia de mundo no hay obstáculos", () => {
  for (let s = 1; s <= 30; s++) {
    const g = R.nueva({ ancho: 14, semilla: s });
    corre(g, 60, { cada: g => {
      piloto(g);
      for (const o of g.cosas)
        if (!o.vx && !o.roto)
          assert.ok(o.x < g.marco - R.LIBRE.antes + 2 || o.x > g.marco + R.LIBRE.despues - 2,
            `un ${o.tipo} a ${(o.x - g.marco).toFixed(1)} m del marco`);
    } });
  }
});
test("al principio salen obstáculos sencillos y ninguno llega antes de dos segundos", () => {
  for (let s = 1; s <= 60; s++) {
    const g = R.nueva({ ancho: 9 + s % 14, semilla: s });
    let llega = 0;
    corre(g, 9, { cada: g => {
      if (!g.cosas.length) return;
      llega ||= g.t + (g.cosas[0].x - g.x) / g.v;
      assert.ok(["cono", "hidrante"].includes(g.cosas[0].tipo), g.cosas[0].tipo);
    } });
    assert.ok(llega >= 2 && llega < 3, `llega a los ${llega.toFixed(2)} s`);
  }
});
test("la velocidad sube poco a poco y nunca pasa de su tope", () => {
  for (const ancho of [9, 14, 22]) {
    const g = vacia({ ancho });
    let antes = 0;
    corre(g, 400, { cada: g => { assert.ok(g.v >= antes); antes = g.v; } });
    assert.ok(g.v <= R.tope(ancho));
    assert.ok(g.v > R.tope(ancho) * .95);
  }
});
test("si la ventana cambia de tamaño a media partida, de golpe o poco a poco, se puede seguir y el tope se ajusta", () => {
  for (const [de, a, pasos] of [[17, 9, 1], [9, 17, 1], [17, 9, 60], [9, 17, 60]]) for (let s = 1; s <= 12; s++) {
    const g = Object.assign(R.nueva({ ancho: de, semilla: s }), { pelota: Infinity });
    corre(g, 40 + s, { cada: piloto });
    for (let i = 1; i <= pasos; i++) { R.ajusta(g, de + (a - de) * i / pasos); corre(g, 1 / HZ, { cada: piloto }); }
    corre(g, 40, { cada: piloto });
    assert.equal(g.vivo, true, `de ${de} a ${a} en ${pasos}, semilla ${s}: ${g.choque?.tipo}`);
    assert.ok(g.v <= R.tope(a) && g.v > R.tope(a) * .8, `${g.v} m/s`);
  }
});
test("el récord se anuncia una sola vez, y nunca en la primera partida", () => {
  assert.equal(cuantos(corre(vacia({ record: 40 }), 10), "record"), 1);
  assert.equal(cuantos(corre(vacia(), 10), "record"), 0);
});
test("la misma semilla da la misma partida", () => {
  const final = s => {
    const g = R.nueva({ ancho: 14, semilla: s });
    corre(g, 60, { cada: piloto });
    return JSON.stringify(g);
  };
  assert.equal(final(7), final(7));
  assert.notEqual(final(7), final(8));
});

/* ---------- el replay: regresar el tiempo ---------- */
function golpeada(semilla, ancho = 14) {   // una partida que se jugó bien hasta que Benny dejó de brincar
  const g = R.nueva({ ancho, semilla }), cinta = new Cinta(), hasta = 12 + semilla % 25;
  corre(g, 90, { cada: g => { cinta.graba(g); if (g.t < hasta) piloto(g); else R.suelta(g); } });
  return { g, cinta };
}
test("al regresar, Benny queda en el camino, antes del golpe y con tiempo de sobra para reaccionar", () => {
  for (let s = 1; s <= 60; s++) {
    const { g, cinta } = golpeada(s, [9, 14, 22][s % 3]);
    assert.equal(g.vivo, false);
    const r = cinta.regresa(g).llega;
    assert.equal(r.vivo, true);
    assert.equal(r.piso, true);
    const atras = g.t - r.t;
    assert.ok(atras >= Cinta.ATRAS && atras <= Cinta.SEGUNDOS + .1, `regresó ${atras.toFixed(2)} s`);
    assert.equal(r.replays, g.replays - 1);
    const cerca = r.cosas.filter(o => !o.roto && o.y < 2 && o.x > r.x - 1).map(o => (o.x - r.x) / (r.v + o.vx));
    assert.ok(r.gracia > 1 || Math.min(...cerca, 9) >= Cinta.AIRE - .05, `algo a ${Math.min(...cerca).toFixed(2)} s`);
    corre(r, 30, { cada: piloto });
    assert.equal(r.vivo, true, "después de regresar se puede seguir");
  }
});
/* Una cinta hecha a mano: un cuadro cada décima. `cuadro` dice qué hay en cada uno; el golpe es en t = 4. */
function aMano(cuadro) {
  const cinta = new Cinta();
  for (let i = 0; i < 40; i++) cinta.graba(Object.assign(vacia(), { t: i / 10, tecla: true }, cuadro(i)));
  return cinta.regresa(Object.assign(vacia(), { t: 4, replays: 3 }));
}
const enfrente = (lejos, y = 0, mas = {}) => ({ tipo: "cono", x: lejos, y, vx: 0, ...mas });
test("regresa lo justo: al último momento en el camino y sin nada que brincar enseguida", () => {
  const llega = cuadro => +aMano(cuadro).llega.t.toFixed(1);
  assert.equal(llega(() => ({})), 2.4, "con todo libre, regresa 1.6 s");
  assert.equal(llega(i => ({ piso: i < 20 })), 1.9, "nunca a media altura");
  // un cono a 0.8 s no da tiempo; a 1 s, sí
  assert.equal(llega(i => ({ cosas: [enfrente(R.V0 * (i < 15 ? 1 : .8))] })), 1.4);
  assert.equal(llega(i => ({ cosas: i ? [enfrente(4)] : [] })), 0, "aunque sea el primer cuadro");
  // lo que viene volando cuenta desde donde se cruzan
  assert.equal(llega(i => ({ cosas: [enfrente(9, .6, { tipo: "paloma", vx: i < 12 ? 0 : 2 })] })), 1.1);
  for (const [que, o] of [["la paloma alta", enfrente(4, 2.7, { tipo: "paloma" })],
    ["lo que ya salió volando", enfrente(4, 0, { roto: true })], ["lo que quedó atrás", enfrente(-2.5)]])
    assert.equal(llega(() => ({ cosas: [o] })), 2.4, `${que} no estorba`);
  assert.equal(aMano(() => ({ gracia: 0 })).llega.gracia, 0);
});
test("si no hubo un momento despejado, regresa lo mismo y da dos segundos de gracia", () => {
  const siempre = { cosas: [enfrente(4)] }, { llega, cuadros } = aMano(() => siempre);
  assert.equal(+llega.t.toFixed(1), 2.4);
  assert.equal(llega.gracia, 2);
  assert.equal(llega.replays, 2);
  assert.equal(llega.tecla, false, "la tecla que venías apretando ya no cuenta");
  assert.equal(cuadros.length, 16);
  assert.equal(aMano(i => ({ ...siempre, piso: i < 5 })).llega.t, .4);
  assert.equal(aMano(() => ({ ...siempre, piso: false })).llega.t, 0, "si nunca tocó el camino, desde el principio");
});
test("la cinta va del golpe hacia atrás, sin brincos, y no guarda más de lo que usa", () => {
  const { g, cinta } = golpeada(4), { cuadros } = cinta.regresa(g);
  assert.ok(cuadros.length > 40);
  for (let i = 1; i < cuadros.length; i++) {
    assert.ok(cuadros[i].t < cuadros[i - 1].t); assert.ok(cuadros[i - 1].x - cuadros[i].x < .8);
  }
  const h = R.nueva({ ancho: 14, semilla: 2 }), c = new Cinta();
  corre(h, 60, { cada: h => { piloto(h); c.graba(h); } });
  assert.ok(c.cuadros.length <= (Cinta.SEGUNDOS + .1) * HZ);
});
test("lo que viene después de regresar es lo mismo que ya se había visto", () => {
  const { g, cinta } = golpeada(9), r = cinta.regresa(g).llega,
    lugares = q => q.cosas.filter(o => !o.vx).map(o => o.x.toFixed(3));
  const antes = lugares(g);
  corre(r, g.t - r.t - 1 / HZ, { cada: r => { r.gracia = 9; } });
  assert.deepEqual(lugares(r).filter(x => +x > g.x), antes.filter(x => +x > g.x));
});
test("la cinta no se altera si la partida sigue corriendo", () => {
  const g = vacia(), c = new Cinta();
  pon(g, "cono", 30);
  c.graba(g);
  const x = c.cuadros[0].x, cono = c.cuadros[0].cosas[0];
  corre(g, 1);
  g.cosas[0].x = 0;
  assert.equal(c.cuadros[0].x, x);
  assert.notEqual(cono.x, 0);
});
