/* Pruebas de las reglas de Benny Runner: corren las de docs/juego/, no una copia.
   Sin dependencias: node --test desde la raíz del repo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../docs/juego/reglas.js";
import { Cinta } from "../docs/juego/cinta.js";
import { piloto } from "../docs/juego/piloto.js";
import { BENNY, COSAS } from "../docs/juego/hojas.js";

const HZ = 60, enMetros = pixeles => pixeles / R.METRO;
/* Lo que puede salir al camino, por mundo. El hidrante sale en todos. */
const PROPIOS = [["calabazas", "farol", "paloma"], ["brotes", "farol", "paloma"], ["muneco", "petirrojo"],
  ["basura", "paloma"]], AVES = ["paloma", "petirrojo"], esAve = o => AVES.includes(o.tipo);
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
  const o = { tipo, x: g.x + lejos, y, vx };
  g.cosas.push(o);
  return o;
};
const cuantos = (avisos, cual) => avisos.filter(a => a === cual).length;
const pico = (g, seg, opciones) => {
  let m = 0;
  corre(g, seg, { ...opciones, cada: (g, t) => { opciones?.cada?.(g, t); m = Math.max(m, g.y); } });
  return m;
};

/* ---------- la salida ---------- */
test("se empieza en el camino, con un replay y lo demás en cero; nadie brinca sin que lo pidan", () => {
  const g = R.nueva();
  for (const n of ["t", "x", "y", "vy", "turbo", "gracia", "carga", "huesos", "extra", "puntos", "mundo"])
    assert.equal(g[n], 0, n);
  assert.deepEqual([g.vivo, g.piso, g.replays], [true, true, 1]);
  assert.equal(pico(g, 1), 0);
});
test("mientras más corre, más aprisa van las patas", () => {
  const dibujos = v => {   // por segundo
    const g = Object.assign(vacia(), { v });
    R.paso(g, 1 / HZ);
    return g.zancada * HZ;
  };
  assert.ok(dibujos(7) > 14 && dibujos(17) > dibujos(7) + 5 && dibujos(17) < 28, `${dibujos(7)} y ${dibujos(17)}`);
});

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
  assert.ok(corto > R.CAJAS.hidrante[1] + .15, `el salto corto, de ${corto.toFixed(2)} m, libra un hidrante`);
});
test("el salto llega igual de alto en pantallas de 60, 90 y 144 Hz, y en un equipo que apenas da 20", () => {
  const altos = [20, 60, 90, 144].map(hz => { const g = vacia(); R.salta(g); return pico(g, 1.5, { hz }); });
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
  const q = vacia();
  R.salta(q);
  corre(q, .2);
  R.salta(q);
  assert.equal(cuantos(corre(q, 1.5), "salto"), 0, "pedirlo mucho antes no cuenta");
});
test("un cuadro muy largo, como al volver a la pestaña, no atraviesa obstáculos", () => {
  const g = vacia();
  pon(g, "hidrante", 3);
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
test("al chocar se acaba ese instante: un solo golpe, y ya no recoge ni anuncia nada", () => {
  const g = Object.assign(vacia({ record: 5 }), { x: 5.99 });
  pon(g, "hidrante", 1.1);
  pon(g, "hidrante", 1.1);   // dos a la vez: el segundo ya no cuenta
  g.premios.push({ tipo: "hueso", x: g.x + .5, y: 1 });
  assert.deepEqual(corre(g, .1), ["golpe"]);
  assert.equal(g.huesos, 0);
});
test("cada obstáculo choca de frente y se libra con un salto a tiempo", () => {
  for (const tipo of Object.keys(R.CAJAS)) {
    const y = AVES.includes(tipo) ? R.VUELO.baja : 0;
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
  pon(g, "paloma", 8, R.VUELO.alta);
  corre(g, 2);
  assert.equal(g.vivo, true);
  let golpes = 0;
  for (let espera = .2; espera < .9; espera += .05) {
    const h = vacia();
    pon(h, "paloma", 8, R.VUELO.alta);
    let ya = false;
    corre(h, 2, { cada: (h, t) => { if (!ya && t >= espera) { R.salta(h); ya = true; } } });
    golpes += !h.vivo;
  }
  assert.ok(golpes >= 3, `${golpes} golpes`);
});
test("choca justo donde empieza y termina el cuerpo de Benny, ni antes ni después", () => {
  const { alta, baja } = R.VUELO, corre = {}, cae = { piso: false, vy: -1 }, sube = { piso: false, vy: 1 };
  /* Una cosa, ya casi encima de Benny: ¿choca? Todo va en pixeles del dibujo. */
  const toca = (tipo, x, y, benny) => {
    const g = Object.assign(vacia(), benny, { y: enMetros(benny.y ?? 0) });
    pon(g, tipo, enMetros(x), y);
    R.paso(g, 1e-6);
    return !g.vivo;
  };
  const ancho = tipo => R.CAJAS[tipo][0] * R.METRO / 2;
  for (const d of [-.3, .3]) {   // apenas adentro y apenas afuera
    const pega = d < 0;
    for (const [tipo, frente] of [["calabazas", 24], ["brotes", 24], ["hidrante", 31], ["basura", 40], ["farol", 40],
      ["muneco", 40]]) {
      assert.equal(toca(tipo, frente + ancho(tipo) + d, 0, corre), pega, `${tipo}: el pecho, la cara o el hocico`);
      assert.equal(toca(tipo, -31 - ancho(tipo) - d, 0, corre), pega, `${tipo}: las patas de atrás`);
      const alto = R.CAJAS[tipo][1] * R.METRO;
      assert.equal(toca(tipo, 0, 0, { ...sube, y: alto - 20 + d }), pega, `${tipo}: la panza, al subir`);
      assert.equal(toca(tipo, 23, 0, { ...cae, y: alto - 12 + d }), pega, `${tipo}: las manos, al caer`);
    }
    assert.equal(toca("paloma", 40 + ancho("paloma") + d, enMetros(45), corre), pega, "el hocico");
    assert.equal(toca("paloma", 22, enMetros(58) + enMetros(d), corre), pega, "las orejas");
    assert.equal(toca("paloma", 24 + ancho("paloma") + d, baja, corre), pega, "la paloma baja, en el pecho");
    assert.equal(toca("paloma", -18, enMetros(30 + d), corre), pega, "el lomo");
    const bajo = { ...sube, y: 10 }, casi = { ...cae, y: 22 };   // a media altura de un hidrante, y a punto de librarlo
    for (const [que, tipo, x, y, benny] of [["el pecho", "hidrante", 25 + ancho("hidrante") + d, 0, bajo],
      ["las ancas", "hidrante", -33 - ancho("hidrante") - d, 0, bajo], ["el lomo", "paloma", -18, enMetros(51 + d), bajo],
      ["las manos, por delante", "hidrante", 31 + ancho("hidrante") + d, 0, casi],
      ["las manos, por detrás", "hidrante", 17 - ancho("hidrante") - d, 0, casi],
      ["las manos, por arriba", "paloma", 26 + ancho("paloma"), enMetros(42 + d), casi]])
      assert.equal(toca(tipo, x, y, benny), pega, `en el aire, ${que}`);
  }
  assert.equal(toca("paloma", 22, alta, corre), false, "la paloma alta pasa por arriba");
  for (const [hacia, va] of [["subir", sube], ["caer", cae]])   // a la misma altura
    assert.equal(toca("hidrante", 23, 0, { ...va, y: 22 }), hacia === "caer", `las manos, al ${hacia}`);
});
test("en un equipo lento se choca en el mismo lugar que en uno rápido", () => {
  const donde = hz => {
    const g = vacia();
    pon(g, "hidrante", 11.3);
    for (let i = 0; i < 3 * hz && g.vivo; i++) R.paso(g, 1 / hz);
    assert.ok(!g.vivo);
    return g.x;
  }, bien = donde(240);
  for (const hz of [10, 20, 60, 144]) assert.ok(Math.abs(donde(hz) - bien) < .3, `a ${hz} Hz: ${donde(hz)} y ${bien}`);
});
test("caer sobre un ave la libra, rebota y da puntos; con lo demás, o de otra forma, no", () => {
  const encima = (tipo, benny) => {
    const g = Object.assign(vacia(), { piso: false, y: 1.1, vy: -3, ...benny });
    return { g, o: pon(g, tipo, .3, AVES.includes(tipo) ? R.VUELO.baja : 0), avisos: corre(g, .1) };
  };
  for (const ave of AVES) {
    const { g, o, avisos } = encima(ave);
    assert.ok(avisos.includes("rebote"));
    assert.equal(g.vivo, true);
    assert.equal(o.roto, true);
    assert.ok(g.vy > 5, "Benny sube otra vez");
    assert.ok(o.y < R.VUELO.baja, "el ave cae");
    assert.equal(g.extra, R.PUNTOS.rebote);
  }
  for (const [que, tipo, benny] of [["un hidrante no rebota", "hidrante", { y: .8 }],
    ["de subida choca", "paloma", { y: .1, vy: 1 }], ["por debajo choca", "paloma", { y: .3 }],
    ["de lado choca", "paloma", { y: R.VUELO.baja + R.CAJAS.paloma[1] * .2, vy: -1 }],
    ["corriendo choca", "paloma", { y: 0, vy: 0, piso: true }]]) assert.equal(encima(tipo, benny).g.vivo, false, que);
});
test("lo que choca es un poco más chico que lo que se ve: ni es injusto ni atraviesa nada", () => {
  for (const [tipo, caja] of Object.entries(R.CAJAS))
    for (const n of AVES.includes(tipo) ? [0, 1, 2, 3].map(i => tipo + i) : [tipo]) {
      const [w, h] = caja.map(v => v * R.METRO), [, , ancho, alto] = COSAS[n];
      assert.ok(w <= ancho - 10 && h <= alto - 8, `${n}: choca ${w} x ${h} y se ve ${ancho} x ${alto}`);
    }
  for (const [nombre, g] of [["corre", { piso: true }], ["salta", { vy: 1 }], ["cae", { vy: -1 }]])
    for (const [n, [, , ancho, alto, izq, arriba]] of Object.entries(BENNY).filter(([n]) => n.startsWith(nombre))) {
      const L = R.cajas(g).map(caja => caja.map(v => v * R.METRO)), llega = lado => Math.max(...L.map(lado));
      const falta = { cola: -izq - llega(([x]) => -x), hocico: izq + ancho - llega(([x, , w]) => x + w),
        orejas: -arriba - llega(([, y, , h]) => y + h) };
      for (const [que, mucho] of [["cola", 28], ["hocico", 14], ["orejas", 18]])
        assert.ok(falta[que] > 3 && falta[que] <= mucho, `${n}: del ${que} sobran ${falta[que]} pixeles`);
      if (!g.piso) for (const [, y] of L) assert.ok(y >= -arriba - alto + 3, `${n}: en el aire, la panza y las manos`);
    }
});

/* ---------- premios ---------- */
test("cada hueso se recoge una sola vez; doce llenan la carga y dan un replay, hasta tener tres", () => {
  const g = vacia();
  assert.equal(g.replays, 1, "se empieza con uno");
  for (let i = 0; i < 40; i++) g.premios.push({ tipo: "hueso", x: g.x + 3 + i * .5, y: .7 });
  const avisos = corre(g, 4);
  assert.equal(g.huesos, 40);
  assert.equal(cuantos(avisos, "hueso"), 40);
  assert.equal(g.replays, R.REPLAYS);
  assert.equal(cuantos(avisos, "carga"), 2, "los que sobran no cuentan");
  assert.equal(g.carga, 0, "con los tres llenos ya no se junta más");
});
test("un premio se recoge en cuanto lo toca Benny, y no antes", () => {
  const recoge = (...pixeles) => {
    const g = vacia(), [dx, y] = pixeles.map(enMetros);
    g.premios.push({ tipo: "hueso", x: g.x + dx, y });
    R.paso(g, 1e-6);
    return g.huesos === 1;
  };
  // atrás, adelante y arriba: un pixel antes sí, y uno después no
  for (const [X, Y, dx, dy] of [[-45, 17, -1, 0], [55, 45, 1, 0], [22, 70, 0, 1]]) {
    assert.ok(recoge(X - dx, Y - dy), `a ${X} y ${Y} pixeles`);
    assert.ok(!recoge(X + dx, Y + dy), `después de ${X} y ${Y} pixeles`);
  }
});
test("los puntos son los metros, más cinco por hueso; cada cien se avisa una vez", () => {
  const g = vacia();
  g.premios.push({ tipo: "hueso", x: g.x + 2, y: .7 }, { tipo: "hueso", x: g.x + 3, y: .7 });
  const avisos = corre(g, 60);
  assert.equal(g.huesos, 2);
  assert.equal(g.puntos, Math.floor(g.x) + 10);
  assert.equal(cuantos(avisos, "cien"), Math.floor(g.puntos / 100));
  g.extra += 450;
  assert.equal(cuantos(corre(g, .1), "cien"), 1, "un brinco de puntos no suena cinco veces");
  assert.ok(g.cien > g.puntos && g.cien <= g.puntos + 100);
});
test("la pelota da el turbo: empuja lo que toca, corre más y al acabar deja un momento de gracia", () => {
  const g = vacia();
  g.premios.push({ tipo: "pelota", x: g.x + 2, y: .8 });
  corre(g, .5);
  assert.ok(g.turbo > 0);
  const o = pon(g, "hidrante", 6), rapido = g.v;
  const avisos = corre(g, .7);
  assert.equal(g.vivo, true);
  assert.equal(o.roto, true);
  assert.ok(o.x > g.x + 1 && o.y > 1, "sale volando hacia adelante");
  assert.ok(avisos.includes("empuja"));
  assert.ok(o.x < g.x + 8 && o.y < 2, "y ya viene cayendo");
  corre(g, 1.3);
  assert.ok(g.v > rapido * 1.05 || g.v > R.V0 * 1.2, `${g.v} m/s`);
  const fin = corre(g, R.TURBO);
  assert.equal(cuantos(avisos, "turbo-fin"), 0);
  assert.equal(cuantos(fin, "turbo-fin"), 1);
  assert.equal(g.turbo, 0);
  // hasta el último instante de los dos
  for (const [que, avisa] of [["turbo", "empuja"], ["gracia", undefined]]) {
    const q = Object.assign(vacia(), { [que]: .2 });
    pon(q, "hidrante", 1);
    assert.deepEqual(corre(q, .1), [avisa].filter(Boolean), que);
    assert.equal(q.vivo, true, que);
  }
  const h = vacia();
  h.turbo = .05;
  corre(h, .06);
  pon(h, "hidrante", 1);
  corre(h, .4);
  assert.equal(h.vivo, true, "recién acabado el turbo no choca");
  corre(h, 2);
  pon(h, "hidrante", 3);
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
  assert.equal(cuenta(0), 0);
  assert.equal(cuenta(5), 10);
  const g = Object.assign(vacia(), { turbo: 5 }), [cerca, lejos] = [4, 9].map(x => ({ tipo: "hueso", x, y: 3.6 }));
  g.premios.push(cerca, lejos);
  corre(g, .1);
  assert.ok(cerca.x < 3.5 && cerca.y < 3, `${cerca.x}, ${cerca.y}`);
  assert.deepEqual([lejos.x, lejos.y], [9, 3.6], "los de más allá esperan su turno");
});

/* ---------- el camino ---------- */
const ANCHOS = [8, 10, 13, 17, 24];   // metros a la vista: de un celular de pie a un monitor ancho
test("siempre se puede pasar: 100 partidas de 5 minutos sin un solo choque", () => {
  for (const ancho of ANCHOS) for (const hz of [60, 144]) for (let s = 1; s <= 10; s++) {
    const g = R.nueva({ ancho, semilla: s * 97 + ancho }); corre(g, 300, { hz, cada: piloto });
    assert.ok(g.vivo, `chocó: ancho ${ancho}, ${hz} Hz, semilla ${s}, a los ${g.t.toFixed(1)} s con ${g.choque?.tipo}`);
  }
});
/* Lo que sale al camino mientras el piloto juega, grupo por grupo y con sus premios. `cada` ve cada cuadro. */
function camino({ seg = 150, cada = () => {}, extra = 0, ...o }) {
  const g = Object.assign(R.nueva(o), { extra, pelota: o.pelota ?? Infinity }), vistos = new Set(), L = [];
  corre(g, seg, { cada: g => {
    const nuevos = lista => g[lista].filter(q => !vistos.has(q) && vistos.add(q));
    const cosas = nuevos("cosas"), premios = nuevos("premios");
    if (cosas.length) L.push({ cosas, premios, v: g.v, x: g.x, donde: cosas.map(c => c.x) });
    piloto(g);
    cada(g, L);
  } });
  assert.ok(g.vivo);
  return L;
}
const CAMINOS = [9, 14, 22].flatMap(ancho => [1, 2, 3, 4].map(s => ({ ancho, semilla: s * 41 + ancho })));
const medio = L => L.reduce((s, v) => s + v, 0) / L.length;

test("salen todas las figuras: sueltas, en grupos de dos y de tres, y aves bajas y altas; cada mundo pone lo suyo", () => {
  const vistas = PROPIOS.map(() => new Set());
  for (const o of CAMINOS) {
    let mundo = 0;
    for (const { cosas, donde } of camino({ ...o, extra: 600 })) {
      mundo = Math.max(mundo, Math.ceil(donde[0] / R.TRAMO) - 1);
      if (!cosas[0].vx) vistas[mundo % R.MUNDOS].add(cosas.map(c => c.tipo).join("+"));
      else for (const alto of ["baja", "alta"]) if (cosas[0].y === R.VUELO[alto]) vistas[mundo % R.MUNDOS].add(alto);
      for (const c of cosas) if (c.vx) vistas[mundo % R.MUNDOS].add(c.tipo);
    }
  }
  for (const [mundo, propios] of PROPIOS.entries()) {
    const chico = propios[0], sueltos = propios.filter(t => !AVES.includes(t));
    assert.deepEqual([...vistas[mundo]].filter(v => !AVES.includes(v)).sort(), ["alta", "baja", "hidrante", ...sueltos,
      "hidrante+hidrante", "hidrante+hidrante+hidrante", `hidrante+${chico}`, `hidrante+${chico}+hidrante`].sort());
    assert.ok(vistas[mundo].has(propios.at(-1)), `falta ${propios.at(-1)}`);
  }
});
test("nada del mundo que sigue sale antes de su portal; las aves del que se acaba, a lo mucho, lo cruzan volando", () => {
  for (const o of CAMINOS) camino({ ...o, cada: g => {
    for (const c of g.cosas) if (!c.roto && c.tipo !== "hidrante") {
      const mundo = (g.mundo + 5 + Math.floor((c.x - g.portal) / R.TRAMO)) % R.MUNDOS;
      assert.ok(PROPIOS[mundo].includes(c.tipo) || c.vx, `${c.tipo} en el mundo ${mundo}`);
    }
  } });
});
test("en un grupo nada se encima; entre un grupo y otro hay 0.9 s libres o más, y con más puntos salen más seguido", () => {
  const espera = extra => {
    const L = [];
    for (const o of CAMINOS) {
      let fin = null;
      for (const { cosas, donde, v } of camino({ ...o, extra, seg: 60 })) {
        for (let i = 1; i < cosas.length; i++) assert.ok(donde[i] - donde[i - 1] >= 1, "encimados");
        const orilla = (i, lado) => donde.at(i) + lado * R.CAJAS[cosas.at(i).tipo][0] / 2;
        if (fin !== null && !cosas[0].vx) L.push((orilla(0, -1) - fin) / v);
        fin = cosas[0].vx ? null : orilla(-1, 1);
      }
    }
    assert.ok(Math.min(...L) >= .93, `${Math.min(...L)} s`);
    return medio(L);
  };
  const pocos = espera(0), muchos = espera(3000);
  assert.ok(muchos < pocos - .1, `${pocos} y ${muchos}`);
});
test("ningún hueso está en un lugar imposible: jugando bien se recogen todos, también las pelotas", () => {
  for (const o of CAMINOS) {
    let quedan = 0;
    const L = camino({ ...o, pelota: 130, cada: g => { quedan += g.premios.some(p => p.x < g.x - 3); } });
    assert.equal(quedan, 0);
    assert.ok(L.flatMap(l => l.premios).length > 200);
  }
});
test("los huesos van en arco sobre lo que se brinca y en fila bajo la paloma alta; las palomas llegan a tiempo", () => {
  const cruces = [];
  for (const o of CAMINOS) {
    const L = camino({ ...o, cada: (g, L) => {
      for (const l of L.filter(l => l.cosas[0].vx && l.premios.length >= 5)) {
        l.centro ??= medio(l.premios.slice(0, 5).map(p => p.x));
        if (l.ya || g.x < l.centro) continue;
        l.ya = true;
        cruces.push(l.cosas[0].x - g.x);
      }
    } });
    for (const { cosas, premios, donde } of L.filter(l => l.premios.length >= 5)) {
      const cinco = premios.slice(0, 5), [a, b, c, d, e] = cinco.map(p => p.y);
      if (cosas[0].y > 2) assert.ok(cinco.every(p => p.y < 1), "en fila, abajo");
      else assert.ok(a < b && b < c && c > d && d > e && c > 3, "en arco: el de en medio, en lo más alto del salto");
      if (!cosas[0].vx) assert.ok(Math.abs(cinco[2].x - (donde[0] + donde.at(-1)) / 2) < .01, "al centro del grupo");
      const largo = cinco[4].x - cinco[0].x;
      assert.ok(largo > 2.7 && largo < 7, `${largo} m`);
    }
  }
  // con cada grupo salen cinco o ninguno y, si hay espacio antes del que sigue, tres más
  const alta = l => l.cosas[0].y > 2, todos = CAMINOS.flatMap(camino);
  for (const L of [todos.filter(alta), todos.filter(l => !alta(l))]) for (const n of [0, 3, 5, 8])
    assert.ok(L.some(l => l.premios.length === n), `de ${n}`);
  assert.ok(cruces.length > 40, `${cruces.length} cruces`);
  assert.ok(cruces.every(d => Math.abs(d) < .5), `a ${Math.max(...cruces.map(Math.abs)).toFixed(2)} m`);
});
test("la pelota sale sola, en lo más alto de un arco, después de los 130 m y muy de vez en cuando", () => {
  for (const o of CAMINOS) {
    const L = camino({ ...o, pelota: 130 }).flatMap(({ premios }) => {
      const pelotas = premios.filter(p => p.tipo === "pelota");
      assert.ok(pelotas.length <= 1);
      if (pelotas.length) assert.equal(premios.indexOf(pelotas[0]), 2, "la de en medio");
      return pelotas.map(p => p.y > 3 && premios[0].x + 1);
    });
    assert.ok(L.length >= 2 && L[0] > 130, L.join());
    for (let i = 1; i < L.length; i++) assert.ok(L[i] - L[i - 1] > 370, L.join());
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
  for (const ancho of ANCHOS) for (let s = 1; s <= 10; s++) {
    const g = R.nueva({ ancho, semilla: s * 31 + ancho });
    let hasta = 0;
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
test("en la demostración, Benny pasa justo por encima del centro de cada grupo", () => {
  for (const o of CAMINOS) {
    let subia = false;
    const lejos = [];
    camino({ ...o, cada: (g, L) => {
      const baja = subia && g.vy <= 0;
      subia = g.vy > 0;
      const l = L.findLast(l => !l.cosas[0].vx && l.donde[0] < g.x + 3 && l.donde.at(-1) > g.x - 3);
      if (baja && l) lejos.push(Math.abs(g.x - (l.donde[0] + l.donde.at(-1)) / 2));
    } });
    assert.ok(lejos.length > 20 && Math.max(...lejos) < .3, `a ${Math.max(...lejos).toFixed(2)} m, ${lejos.length}`);
  }
});
test("los cuatro mundos llegan en orden y después vuelve el primero", () => {
  const g = R.nueva({ ancho: 17, semilla: 5 }), orden = [], avisos = corre(g, 110, { cada: g => {
    piloto(g); if (orden.at(-1) !== g.mundo) orden.push(g.mundo);
  } });
  assert.deepEqual(orden.slice(0, 5), [0, 1, 2, 3, 0]);
  assert.equal(cuantos(avisos, "mundo"), orden.length - 1);
});
test("cerca del portal que cambia de mundo no hay obstáculos", () => {
  for (let s = 1; s <= 30; s++) {
    const g = R.nueva({ ancho: 14, semilla: s });
    corre(g, 60, { cada: g => {
      piloto(g);
      for (const o of g.cosas)
        if (!o.vx && !o.roto)
          assert.ok(o.x < g.portal - R.LIBRE.antes + 2 || o.x > g.portal + R.LIBRE.despues - 2,
            `un ${o.tipo} a ${(o.x - g.portal).toFixed(1)} m del portal`);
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
      assert.ok(["calabazas", "hidrante"].includes(g.cosas[0].tipo), g.cosas[0].tipo);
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
test("si la ventana cambia de tamaño a media partida, de golpe o poco a poco, se puede seguir", () => {
  for (const [de, a, pasos] of [[17, 9, 1], [9, 17, 1], [17, 9, 60], [9, 17, 60]]) for (let s = 1; s <= 12; s++) {
    const g = Object.assign(R.nueva({ ancho: de, semilla: s }), { pelota: Infinity });
    corre(g, 40 + s, { cada: piloto });
    for (let i = 1; i <= pasos; i++) { R.ajusta(g, de + (a - de) * i / pasos); corre(g, 1 / HZ, { cada: piloto }); }
    corre(g, 40, { cada: piloto });
    assert.equal(g.vivo, true, `de ${de} a ${a} en ${pasos}, semilla ${s}: ${g.choque?.tipo}`);
    assert.ok(g.v <= R.tope(a) && g.v > R.tope(a) * .8, `${g.v} m/s`);
  }
});
test("al cambiar de tamaño solo se vuelve a sembrar lo de adelante, y si cambia muy poco, nada", () => {
  const g = vacia({ ancho: 17 }), roto = pon(g, "hidrante", 5, 0, 1), atras = pon(g, "hidrante", -3);
  roto.roto = true;
  pon(g, "farol", 9);
  g.premios.push({ tipo: "hueso", x: g.x + 9, y: 1 }, { tipo: "hueso", x: g.x - 3, y: 1 });
  R.ajusta(g, 16.8);
  assert.deepEqual([g.cosas.length, g.premios.length, g.siembra], [3, 2, Infinity]);
  assert.equal(g.ancho, 16.8);
  R.ajusta(g, 9);
  assert.deepEqual(g.cosas, [roto, atras]);
  assert.equal(g.premios.length, 1);
  assert.ok(g.siembra > g.x + 12 && g.siembra < g.x + 20, "lo siguiente sale adelante, con tiempo de verlo");
  pon(g, "hidrante", 9);
  R.ajusta(g, 9.1);
  assert.equal(g.cosas.length, 3, "lo que ya salió con esta medida se queda");
});
test("el récord se anuncia una sola vez, al pasarlo y no al empatarlo, y nunca en la primera partida", () => {
  assert.equal(cuantos(corre(vacia({ record: 40 }), 10), "record"), 1);
  assert.equal(cuantos(corre(vacia(), 10), "record"), 0);
  const g = Object.assign(vacia({ record: 40 }), { x: 40.2 });
  assert.deepEqual(corre(g, 1 / HZ), []);
  assert.equal(g.puntos, 40);
  assert.deepEqual(corre(g, .1), ["record"]);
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
const enfrente = (lejos, y = 0, mas = {}) => ({ tipo: "hidrante", x: lejos, y, vx: 0, ...mas });
test("regresa lo justo: al último momento en el camino y sin nada que brincar enseguida", () => {
  const llega = cuadro => +aMano(cuadro).llega.t.toFixed(1);
  assert.equal(llega(() => ({})), 2.4, "con todo libre, regresa 1.6 s");
  assert.equal(llega(i => ({ piso: i < 20 })), 1.9, "nunca a media altura");
  // un hidrante a 0.8 s no da tiempo; a 1 s, sí
  assert.equal(llega(i => ({ cosas: [enfrente(R.V0 * (i < 15 ? 1 : .8))] })), 1.4);
  assert.equal(llega(i => ({ cosas: i ? [enfrente(4)] : [] })), 0, "aunque sea el primer cuadro");
  // lo que viene volando cuenta desde donde se cruzan
  assert.equal(llega(i => ({ cosas: [enfrente(R.V0 * 1.05, .6, { tipo: "paloma", vx: i < 12 ? 0 : 2 })] })), 1.1);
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
    assert.ok(cuadros[i].t < cuadros[i - 1].t);
    assert.ok(cuadros[i - 1].x - cuadros[i].x < .8);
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
  // lo que apenas venía asomando en el último cuadro no cuenta
  const cerca = L => L.filter(x => +x > g.x && +x < g.x + g.ancho);
  assert.ok(cerca(antes).length);
  assert.deepEqual(cerca(lugares(r)), cerca(antes));
});
test("la cinta no se altera si la partida sigue corriendo", () => {
  const g = vacia(), c = new Cinta();
  pon(g, "hidrante", 30);
  c.graba(g);
  const x = c.cuadros[0].x, cosa = c.cuadros[0].cosas[0];
  corre(g, 1);
  g.cosas[0].x = 0;
  assert.equal(c.cuadros[0].x, x);
  assert.notEqual(cosa.x, 0);
});
