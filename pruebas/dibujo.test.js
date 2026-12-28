/* Pruebas de lo que se dibuja en Benny Runner: que se vea lo que hay, donde está, y que nada tiemble.
   Que quepa en cualquier pantalla se prueba en pantallas.test.js. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { arma, abre, empieza, estado, g, leido, toca, suelta, hasta, solo, pon } = require("./jugar.js");
const { piezas, trazos, benny, cuadro, retrato, medio, enCada } = require("./lienzo.js");
const { BENNY, PAISAJES } = require("../docs/juego/hojas.js"),
  { AVES, METRO } = require("../docs/juego/reglas.js"),
  { MUNDOS } = require("../docs/juego/mundos.js");

/* ---------- el camino ---------- */
test("nada resbala ni tiembla: el camino y lo que está parado en él se mueven juntos; lo lejano, más despacio", async () => {
  const p = await empieza();
  for (const [mundo, { clave }] of MUNDOS.entries()){
    const { capas } = PAISAJES[clave], orden = [...capas.keys()].map(i => "capa" + i), x0 = 500 + mundo;
    const mira = (x, dt = 0) => {
      retrato(p, { mundo, x, cosas: [{ tipo: "hidrante", x: x0 + 5, y: 0, vx: 0 }] }, { dt });
      const lugar = n => piezas(p).filter(d => d.hoja === clave && d.nombre === n)[0];
      return { capas: orden.map(lugar), suelo: lugar("suelo"), hidrante: piezas(p, "hidrante")[0] };
    };
    const corrio = (a, b) => ((a.x - b.x) % a.ancho + a.ancho) % a.ancho;
    let antes = mira(x0);
    for (let x = x0; x < x0 + 1; x += .0137){
      const luego = mira(x), va = corrio(antes.suelo, luego.suelo);
      assert.equal(antes.hidrante.x - luego.hidrante.x, va, "parado en el camino");
      antes = luego;
    }
    const [a, b] = [mira(x0), mira(x0 + 10)], pasan = a.capas.map((c, i) => corrio(c, b.capas[i]));
    assert.ok(Math.abs(corrio(a.suelo, b.suelo) - 10 * METRO) <= 1, "el camino pasa a la velocidad de Benny");
    assert.ok(pasan.every((v, i) => v > (pasan[i - 1] ?? 0) && v < 10 * METRO), `${clave}: ${pasan}`);
    const luego = mira(x0 + 10, 2);
    assert.equal(corrio(b.suelo, luego.suelo), 0);
    for (const [i, c] of b.capas.entries()){
      const sola = corrio(c, luego.capas[i]);
      assert.ok(i ? sola === 0 : sola >= 3 && sola <= 11, `${clave}: solo las nubes avanzan solas, despacio, y no ${sola}`);
    }
  }
});

test("el lago va detrás de los árboles, con su reflejo justo debajo del sol y olas que pasan con la cámara", () =>
  enCada((p, donde) => {
    const { claro, hondo, brillo, olas } = MUNDOS[0].agua, { ancho } = p.juego.pintor, crece = [0, 0];
    const mira = (x, dt = 0) => {
      retrato(p, { mundo: 0, x }, { dt });
      return trazos(p).filter(t => [claro, hondo, brillo, olas].includes(t.color));
    };
    for (let i = 0; i < 12; i++){
      const antes = mira(60 + i), [agua, fondo, horizonte, ...rayas] = mira(61 + i, .13), [sol] = piezas(p, "sol"),
        turnos = n => piezas(p, n).map(d => d.turno), abajo = agua.y + agua.alto;
      for (const t of [agua, fondo, horizonte]) assert.deepEqual([t.x, t.ancho], [0, ancho], `${donde}: de lado a lado`);
      assert.deepEqual([agua.color, fondo.color, horizonte.color], [claro, hondo, brillo]);
      assert.ok(fondo.y > agua.y + 6 && fondo.y < abajo - 6 && fondo.y + fondo.alto === abajo, "más hondo hacia abajo");
      assert.deepEqual([horizonte.y, horizonte.alto], [agua.y, 1]);
      assert.ok(Math.max(...turnos("capa1")) < agua.turno && rayas.at(-1).turno < Math.min(...turnos("capa2")));
      for (const t of rayas) assert.ok(t.alto === 1 && t.y > agua.y && t.y < abajo && t.ancho >= 4, `${donde}: en el agua`);
      for (const t of rayas.filter(t => t.color === brillo)){
        assert.ok(Math.abs(medio(t)[0] - medio(sol)[0]) <= 4, `${donde}: el reflejo va en ${medio(t)[0]} y el sol en ${medio(sol)[0]}`);
        crece[+(t.y > medio(agua)[1])] += t.ancho;
      }
      retrato(p, { mundo: 0, x: 62 + i });
      const luego = trazos(p).filter(t => t.color === olas), pasan = rayas.filter(t => t.color === olas)
        .map((t, k) => t.x - luego[k].x).filter(Boolean);
      assert.ok(antes.length > 40 && pasan.length >= 60, `${donde}: ${pasan.length} olas`);
      assert.ok(pasan.every(v => v === 5 || v === 6 || v < -ancho), "más lento que los árboles y más rápido que los montes");
    }
    assert.ok(crece[1] > crece[0] * 1.3, "el reflejo se abre hacia acá");
  }));

test("los rayos nacen en el sol, llegan al camino parejos a los dos lados y se mecen despacio", async () => {
  const p = await empieza();
  for (const [mundo, { clave, rayos }] of MUNDOS.entries()){
    const mira = dt => {
      retrato(p, { mundo, x: 300 }, { dt });
      const [X, Y] = medio(piezas(p, "sol")[0]), { piso } = p.juego.pintor;
      const L = trazos(p).filter(t => t.color === rayos).map(t => {
        assert.ok(Math.abs(t.y - Y) < 1 && t.x < X + 1 && t.x + t.ancho > X - 1, `${clave}: nacen en el sol`);
        assert.ok(t.y + t.alto > piso, `${clave}: llegan al camino`);
        return [X - t.x, t.x + t.ancho - X];   // hasta dónde llega a cada lado
      });
      for (const [i, [izquierda, derecha]] of L.slice(0, L.length / 2).entries())
        assert.deepEqual(L[i + L.length / 2].map(Math.round), [derecha, izquierda].map(Math.round), "parejos");
      return L;
    };
    const antes = mira(0), luego = mira(4);
    assert.equal(antes.length, rayos ? 10 : 0, clave);
    const mece = antes.map((r, i) => Math.max(...r.map((v, k) => Math.abs(v - luego[i][k]))));
    assert.ok(!rayos || Math.max(...mece) > 2 && Math.max(...mece) < 20, `${clave}: ${mece}`);
    assert.ok(!rayos || new Set(antes.map(r => Math.round(r[0] - r[1]))).size === 10, "abiertos en abanico");
  }
});

test("Benny va delante del paisaje, de lo que vuela y de los obstáculos; las sombras, por detrás", async () => {
  const p = await empieza();
  for (const [mundo, { clave, aire }] of MUNDOS.entries()){
    retrato(p, { mundo, cosas: [{ tipo: "hidrante", x: g(p).x + 4, y: 0, vx: 0 }] });
    const [cosa] = piezas(p, "hidrante"), [b] = benny(p), { piso } = p.juego.pintor,
      fondo = piezas(p).filter(d => d.hoja === clave && d.nombre !== "frente"),
      vuela = trazos(p).filter(t => aire.colores.includes(t.color));
    assert.ok(vuela.length > 10, `algo vuela en ${clave}`);
    for (const d of [...fondo, ...vuela]) assert.ok(d.turno < cosa.turno, `${clave}: nada tapa lo que se esquiva`);
    assert.ok(cosa.turno < b.turno);
    for (const d of [cosa, b]){
      const [centro] = medio(d), sombra = trazos(p).filter(t => t.turno < d.turno
        && String(t.color).startsWith("rgba(20,8,28") && t.x < centro && t.x + t.ancho > centro);
      assert.ok(sombra.length >= 2 && sombra.every(t => t.y >= piso && t.y < piso + 7), "su sombra va en el camino");
      if (d === cosa) redonda(sombra);
    }
  }
});
/* Una sombra: renglones pegados, centrados, y el de abajo más corto. */
const redonda = L => {
  const filas = L.toSorted((a, b) => a.y - b.y);
  for (const [i, t] of filas.entries()) if (i){
    assert.equal(t.y, filas[i - 1].y + filas[i - 1].alto, "sin huecos ni encimarse");
    assert.equal(medio(t)[0], medio(filas[0])[0], "centrada");
  }
  assert.ok(filas.at(-1).ancho < filas.at(-2).ancho, "redonda");
};

test("la sombra de Benny se queda en el camino y se encoge cuando sube", async () => {
  const p = await empieza(), sombra = y => {
    retrato(p, { y, piso: !y, vy: 1 });
    const L = trazos(p).filter(t => t.color === "rgba(20,8,28,.3)");
    assert.ok(L.every(t => t.y >= p.juego.pintor.piso));
    return Math.max(...L.map(t => t.ancho));
  }, L = [0, .7, 1.4, 2.1, 2.8].map(sombra);
  assert.ok(L.every((v, i) => !i || v < L[i - 1]) && L.at(-1) > 30, L.join());
  retrato(p);
  redonda(trazos(p).filter(t => t.color === "rgba(20,8,28,.3)"));
});

test("los obstáculos respiran: su parte de arriba baja un pixel y la de abajo no se mueve; con menos movimiento, quietos", async () => {
  for (const reducido of [false, true]){
    const p = await empieza({ reducido }), arriba = new Set(), abajo = new Set();
    for (let i = 0; i < 60; i++){
      retrato(p, { cosas: [{ tipo: "muneco", x: g(p).x + 4, y: 0, vx: 0 }] }, { dt: .016 });
      const [b, a] = piezas(p, "muneco");
      abajo.add(b.y + b.alto - p.juego.pintor.piso);
      arriba.add(a.y - b.y);
      assert.ok(a.y + a.alto >= b.y, "sin partirse");
    }
    assert.equal(abajo.size, 1);
    assert.equal(arriba.size, reducido ? 1 : 2);
    if (!reducido) assert.equal(Math.max(...arriba) - Math.min(...arriba), 1);
  }
});

test("el farol y las calabazas alumbran desde adentro, y su luz no apaga lo demás", async () => {
  const p = await empieza(), brillo = new Set();
  for (const tipo of ["farol", "calabazas"]) for (let i = 0; i < 40; i++){
    retrato(p, { cosas: [{ tipo, x: g(p).x + 4, y: 0, vx: 0 }] }, { dt: .03 });
    const [luz] = piezas(p, "brillo"), [X, Y] = medio(luz), L = piezas(p, tipo), [arriba, abajo] = [L[1], L[0]];
    brillo.add(luz.alfa.toFixed(2));
    assert.ok(luz.alfa >= .6 && luz.alfa <= 1 && L.every(d => d.alfa === 1), `${tipo}: ${luz.alfa}`);
    assert.ok(X > arriba.x + 4 && X < arriba.x + arriba.ancho - 4 && Y > arriba.y && Y < abajo.y + abajo.alto, tipo);
  }
  assert.ok(brillo.size > 10, "titila");
});

test("un «!» en la orilla avisa que viene un ave y a qué altura; en cuanto se ve, se quita", async () => {
  const p = await empieza(), { ancho, sitio } = p.juego.pintor, borde = (ancho - sitio) / METRO;
  const avisa = (lejos, mas = {}, estado = "corre") => {
    let n = 0, donde;
    for (let i = 0; i < 40; i++){
      retrato(p, { cosas: [{ tipo: "paloma", x: g(p).x + lejos, y: 2.65, vx: 2, ...mas }] }, { dt: .025, estado });
      const [s] = piezas(p, "senal");
      n += !!s;
      donde = s ?? donde;
    }
    return { n, donde };
  }, { n, donde } = avisa(borde + 2);
  assert.ok(n > 20 && n < 40, `parpadea: ${n} de 40`);
  assert.ok(donde.x > ancho - 30 && donde.x + donde.ancho <= ancho, "en la orilla");
  assert.ok(Math.abs(medio(donde)[1] - (p.juego.pintor.piso - 2.65 * METRO - 7)) < 2, "a su altura");
  assert.ok(avisa(borde + .8).n > 20, "hasta que asoma");
  for (const lejos of [.3, -.3, -1]) assert.equal(avisa(borde + lejos).n, 0, "ya se ve");
  assert.equal(avisa(borde + 2, { tipo: "hidrante", y: 0 }).n, 0, "un hidrante no se avisa");
  assert.equal(avisa(borde + 2, {}, "fin").n, 0, "en la repetición no hace falta");
});

/* ---------- Benny ---------- */
const poses = (p, cuantas, cada) => Array.from({ length: cuantas }, (_, i) => {
  cada(i);
  return benny(p).at(-1)?.nombre;
});
test("esperando respira y parpadea; corriendo, sus ocho dibujos van en orden", async () => {
  const p = await abre(), quieto = new Set(poses(p, 260, () => cuadro(p)));
  assert.deepEqual([...quieto].sort(), ["parpadea0", "quieto0", "quieto1", "quieto2", "quieto3", "quieto4", "quieto5"]);
  toca(p);
  suelta(p);
  solo(p, 1200);
  const L = poses(p, 60, () => { solo(p, 16); });
  assert.equal(new Set(L).size, 8);
  for (const [i, n] of L.entries()) if (i && n !== L[i - 1])
    assert.equal(+n.at(-1), (+L[i - 1].at(-1) + 1) % 8, `de ${L[i - 1]} pasa a ${n}`);
});

test("al saltar se estira, al caer baja las patas, y al tocar el camino dobla las rodillas un instante", async () => {
  const p = await empieza();
  toca(p);
  const L = poses(p, 60, () => { solo(p, 16); }), orden = L.filter((n, i) => n !== L[i - 1]);
  assert.deepEqual(orden.slice(0, 6), ["salta0", "salta1", "cae0", "cae1", "aterriza0", orden[5]]);
  assert.match(orden[5], /^corre/);
  const cae = L.filter(n => n === "aterriza0").length;
  assert.ok(cae >= 3 && cae <= 6, `${cae} cuadros`);
});

/* Un instante suelto de Benny: qué dibujo le toca y cuánto sube sobre el camino. */
const instante = (p, vista, { golpe = 0, tiempo = 0, estado } = {}) => {
  Object.assign(p.juego.pintor.efectos, { golpe, tiempo });
  retrato(p, vista, { estado });
  const { nombre, x, y, de } = benny(p).at(-1), [X, Y, , , izq, arriba] = BENNY[nombre], { sitio, piso } = p.juego.pintor;
  assert.deepEqual(de.slice(0, 2), [X - 1, Y - 1], "su dibujo, con un pixel de más para la orilla");
  return { nombre, corre: x + 1 - izq - sitio, sube: piso - (y + 1 - arriba) };
};
test("cada momento tiene su dibujo: subir, caer y parpadear dos veces seguidas", async () => {
  const p = await empieza();
  for (const [vy, nombre] of [[9, "salta0"], [5.2, "salta0"], [5, "salta1"], [.5, "salta1"], [-.5, "cae0"], [-6, "cae0"],
    [-6.3, "cae1"]])
    assert.deepEqual(instante(p, { piso: false, y: 1, vy }), { nombre, corre: 0, sube: METRO }, `a ${vy}`);
  const cierra = [];
  for (let t = .005; t < 6.8; t += .01) cierra.push(instante(p, {}, { tiempo: t, estado: "lista" }).nombre === "parpadea0");
  assert.equal(cierra.filter((v, i) => v && !cierra[i - 1]).length, 4, "dos veces cada 3.4 segundos");
  assert.ok(Math.abs(cierra.filter(Boolean).length - 48) <= 2, "un cuarto de segundo en total cada vez");
});

test("si choca en el aire, cae desde donde iba y termina sentado en el camino", async () => {
  const p = await empieza();
  for (const [y, golpe, sube, corre] of [[0, 0, 0, 0], [0, .25, 24, -13], [2, 0, 74, 0], [2, .25, 80, -13], [2, .4, 41, -21],
    [2, .5, 0, -26], [2, 3, 0, -26]]){
    const b = instante(p, { vivo: false, piso: !y, y }, { golpe });
    assert.deepEqual([b.sube, b.corre], [sube, corre], `a ${golpe} s, desde ${y} m`);
    assert.equal(b.nombre.startsWith("sentado"), golpe >= .5);
  }
});

test("al chocar brinca hacia atrás, cae sentado y ve estrellas; al jugar otra vez vuelve a su lugar", async () => {
  const p = await empieza(), { sitio } = p.juego.pintor;
  g(p).replays = 0;
  pon(p, "hidrante");
  hasta(p, "golpe");
  const L = Array.from({ length: 90 }, () => {
    cuadro(p);
    const [b] = benny(p), { nombre } = b, [, , , , izq, arriba] = BENNY[nombre];
    return { nombre, b, x: b.x + 1 - izq - sitio, sube: p.juego.pintor.piso - (b.y + 1 - arriba),
      estrellas: piezas(p, "estrella"), sacude: p.juego.pintor.efectos.camara };
  }), brinca = L.filter(q => q.nombre === "golpe0"), sentado = L.filter(q => q.nombre.startsWith("sentado"));
  assert.ok(brinca.length > 25 && brinca.length < 35 && sentado.length > 50, `${brinca.length} y ${sentado.length}`);
  const quietos = brinca.filter(q => !q.sacude[0]);
  assert.ok(quietos.every((q, i) => !i || q.x <= quietos[i - 1].x), "siempre hacia atrás");
  assert.ok(Math.max(...brinca.map(q => q.sube)) > 20 && sentado.every(q => q.sube === 0), "brinca y queda en el camino");
  assert.ok(sentado.every(q => q.x === -26));
  assert.equal(brinca[0].estrellas.length, 0);
  for (const { estrellas, b } of sentado){
    assert.equal(estrellas.length, 4);
    for (const e of estrellas)
      assert.ok(e.x > b.x - 16 && e.x < b.x + b.ancho + 8 && Math.abs(medio(e)[1] - b.y) < 24, "en la cabeza");
    const [X, Y] = [0, 1].map(eje => estrellas.reduce((s, e) => s + medio(e)[eje], 0) / 4);
    assert.ok(Math.abs(X - sitio + 22) <= 1 && Math.abs(Y - p.juego.pintor.piso + 90) <= 1, "repartidas a su alrededor");
    const X4 = estrellas.map(e => medio(e)[0]);
    assert.ok(Math.max(...X4) - Math.min(...X4) >= 37, "sin amontonarse");
  }
  assert.ok(new Set(sentado.map(q => q.estrellas[0].x)).size > 15, "dan vueltas");
  assert.equal(new Set(sentado.map(q => q.nombre)).size, 4, "mueve la cabeza");
  hasta(p, "fin");
  p.avanzar(1000);
  toca(p);
  cuadro(p);
  const [b] = benny(p);
  assert.equal(b.x + 1 - BENNY[b.nombre][4], sitio);
});

test("mientras dura la gracia, Benny late a media luz, sin destellar; luego se queda firme", async () => {
  for (const reducido of [false, true]){
    const p = await empieza({ reducido }), alfas = gracia => Array.from({ length: 120 }, () => {
      retrato(p, { gracia }, { dt: 1 / 60 });
      const L = benny(p);
      assert.equal(L.length, 1, "nunca desaparece");
      return L[0].alfa;
    });
    const L = alfas(1), valles = L.filter((a, i) => i && a < L[i - 1] && a <= (L[i + 1] ?? 0)).length;
    assert.ok(Math.min(...L) > .35 && Math.min(...L) < .7, "se nota que nada lo tira");
    retrato(p, { gracia: 1 });
    assert.ok(piezas(p, "frente").every(d => d.alfa === 1), "lo demás se queda firme");
    if (reducido) assert.equal(new Set(L).size, 1, "a quien pide menos movimiento, fijo");
    else assert.ok(Math.max(...L) > .95 && valles >= 3 && valles <= 6, `late ${valles} veces en 2 segundos`);
    assert.deepEqual([...new Set(alfas(0))], [1]);
  }
});

test("con turbo deja una estela y rayas que pasan hacia atrás; sin turbo, nada de eso", async () => {
  const p = await empieza(), rayas = () => trazos(p).filter(t => t.alto === 1 && t.ancho >= 40 && t.color === "#ffffff");
  retrato(p);
  assert.equal(benny(p).length, 1);
  assert.equal(rayas().length, 0);
  retrato(p, { turbo: 3 });
  const L = benny(p), antes = rayas();
  assert.equal(L.length, 4);
  assert.deepEqual(L.map(d => L[3].x - d.x), [42, 28, 14, 0], "la estela va pareja");
  assert.deepEqual(L.map(d => +d.alfa.toFixed(2)), [.15, .3, .45, 1], "y se va borrando");
  assert.deepEqual(L.slice(0, 3).map(d => d.imagen.lienzo.trazos.map(t => [t.color, t.alfa])),
    ["#f2503f", "#33b5d9", "#f2503f"].map(color => [[color, 1]]), "de los colores de Bisory");
  assert.equal(antes.length, 16);
  retrato(p, { turbo: .4 }, { dt: .016 });
  assert.equal(benny(p).length, 4, "dura lo que dura el turbo");
  assert.ok(rayas().filter((t, i) => t.x < antes[i].x).length >= 14);
  const { ancho, alto, base } = p.juego.pintor, velo = trazos(p).at(-1);
  for (const t of antes) assert.ok(t.y >= 0 && t.y < base && t.ancho <= 130 && t.alfa >= .08 && t.alfa <= .21, "tenues");
  assert.equal(velo.alfa, 1);
  assert.deepEqual([0, 1, 3, 4].map(i => velo.color.args[i]), [0, 0, 0, 0], "parejo hacia todas las orillas");
  assert.deepEqual([velo.x, velo.y, velo.ancho, velo.alto].map(Math.round), [0, 0, ancho, alto],
    "las orillas se tiñen, de lado a lado");
});

test("el paliacate sale siempre de su cuello, ondea hacia atrás, y sentado no se ve", async () => {
  const p = await empieza(), formas = new Set(),
    rojo = () => trazos(p).filter(t => ["#c23030", "#f2503f"].includes(t.color));
  const revisa = que => {
    const [b] = benny(p).slice(-1), R = rojo();
    if (!b) return;
    if (b.nombre.startsWith("sentado")) return assert.equal(R.length, 0);
    const [, , , , izq, arriba, nudoX, nudoY] = BENNY[b.nombre],
      X = b.x + 1 - izq + nudoX, Y = b.y + 1 - arriba + nudoY;
    assert.equal(R.length, 2);
    for (const t of R){
      assert.ok(Math.abs(t.x + t.ancho - X) < 6 || t.x <= X && t.x + t.ancho >= X, `${que}: pegado al cuello`);
      assert.ok(t.y <= Y && t.y + t.alto >= Y - 3 && t.y + t.alto < Y + 12, `${que}: no asoma por la panza`);
      assert.ok(t.ancho < 48 && t.turno < b.turno, `${que}: por detrás de Benny`);
    }
    formas.add(R.map(t => [t.ancho, t.alto]).join());
  };
  for (let i = 0; i < 80; i++){ cuadro(p); g(p).cosas = []; revisa("corriendo"); }
  assert.ok(formas.size > 10, "ondea");
  assert.ok(rojo().every(t => t.x + t.ancho / 2 < medio(benny(p)[0])[0]), "hacia atrás");
  toca(p);
  for (let i = 0; i < 60; i++){ cuadro(p); g(p).cosas = []; revisa("al saltar"); }
  for (const replays of [1, 0]){
    g(p).replays = replays;
    pon(p, "hidrante");
    for (let i = 0; i < 260; i++){ cuadro(p); revisa(`después de chocar, ${estado(p)}`); }
  }
});

test("el paliacate nunca se para como antena: al caer ondea en diagonal y, cuando el tiempo regresa, va tendido", async () => {
  const p = await empieza();
  const mide = () => {   // cuánto sube sobre el nudo y qué tan ancho se ve
    const [b] = benny(p), [, , , , , arriba, , nudoY] = BENNY[b.nombre], nudo = b.y + 1 - arriba + nudoY;
    return trazos(p).filter(t => ["#c23030", "#f2503f"].includes(t.color)).map(t => [nudo - t.y, t.ancho]);
  };
  const salto = [], regreso = [], alto = L => Math.max(...L.map(q => q[0]));
  toca(p);
  solo(p, 160);
  suelta(p);
  solo(p, 640, () => salto.push(...mide()));
  assert.ok(alto(salto) > 30 && alto(salto) < 41, `al caer sube ${alto(salto)} pixeles`);
  assert.ok(Math.min(...salto.map(q => q[1])) > 20);
  pon(p, "hidrante");
  hasta(p, "regresa");
  while (estado(p) === "regresa"){
    regreso.push(...mide());
    cuadro(p);
  }
  assert.ok(regreso.length > 60 && alto(regreso) < 30, `al regresar sube ${alto(regreso)}`);
});

test("esperando, el paliacate ondea tranquilo; corriendo, más alto, y más mientras más corre", async () => {
  const p = await empieza(), alto = (v, estado) => Math.max(...Array.from({ length: 150 }, (_, i) => {
    retrato(p, { v }, { dt: 1 / 60, estado });
    return i < 60 ? 0 : Math.max(...trazos(p).filter(t => ["#c23030", "#f2503f"].includes(t.color)).map(t => t.alto));
  })), L = [alto(9, "lista"), alto(9), alto(19)];
  assert.ok(L[0] >= 12 && L[1] > L[0] + 4 && L[2] > L[1] + 2, L.join());
});

test("cada mundo le da a Benny su luz y una orilla clara de un pixel", async () => {
  const p = await empieza();
  for (const [mundo, { luz }] of MUNDOS.entries()){
    retrato(p, { mundo });
    const [{ imagen: { lienzo } }] = benny(p), L = lienzo.pintado, tinte = L.at(-1).imagen.lienzo;
    assert.deepEqual(L.map(d => [d.x, d.y]), [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 0]],
      "la orilla rodea al dibujo, que va encima");
    assert.deepEqual(L[0].imagen.lienzo.trazos.map(t => [t.color, t.alfa, t.mezcla]), [[luz.orilla, 1, "source-atop"]]);
    assert.deepEqual(tinte.trazos.map(t => [t.color, t.alfa, t.mezcla]), [[luz.tinte, luz.fuerza, "source-atop"]]);
    for (const { pintado: [hoja], trazos: [color] } of [L[0].imagen.lienzo, tinte]) for (const { x, y, ancho, alto } of [hoja, color])
      assert.deepEqual([x, y, ancho, alto], [0, 0, hoja.imagen.width, hoja.imagen.height], "la hoja entera, sin correrse");
  }
  retrato(p, { mundo: 0 });
  const [{ imagen }] = benny(p);
  retrato(p, { mundo: 0 });
  assert.equal(benny(p)[0].imagen, imagen, "se prepara una sola vez, no en cada cuadro");
});

/* ---------- lo que se mueve en el aire ---------- */
const flota = p => {
  const { colores } = MUNDOS[p.juego.partida.vista.mundo].aire;
  return trazos(p).filter(t => colores.includes(t.color)).map(t => [t.x, t.y]);
};
test("las hojas, la nieve y la lluvia caen y se quedan atrás al correr; con menos movimiento son pocas", async () => {
  for (const mundo of [0, 2, 3]){
    const p = await empieza();
    g(p).mundo = mundo;
    const foto = (x, dt) => { retrato(p, { mundo, x }, { dt }); return flota(p); };
    const antes = foto(300, 0), luego = foto(300, .02), cayeron = luego.filter(([, y], i) => y > antes[i][1]).length;
    const atras = foto(300.3, 0).filter(([x], i) => x < luego[i][0]).length;
    assert.ok(antes.length > 30);
    assert.ok(cayeron > luego.length * .3, `${MUNDOS[mundo].clave}: cayeron ${cayeron} de ${luego.length}`);
    assert.ok(atras > luego.length * .85, `${MUNDOS[mundo].clave}: ${atras} de ${luego.length} se quedan atrás`);
    const q = await empieza({ reducido: true });
    g(q).mundo = mundo;
    retrato(q, { mundo, x: 300 });
    assert.ok(flota(q).length < antes.length / 2);
  }
});

test("las luciérnagas se prenden y se apagan sobre el camino", async () => {
  const p = await empieza(), brillo = new Set();
  g(p).mundo = 1;
  for (let i = 0; i < 90; i++){
    retrato(p, { mundo: 1, x: 300 }, { dt: .05 });
    const L = trazos(p).filter(t => MUNDOS[1].aire.colores.includes(t.color));
    for (const t of L) brillo.add(t.alfa.toFixed(1));
    assert.ok(L.length > 8 && L.length < 24 * 4 * p.juego.pintor.ancho / 480 - 8, "unas sí y otras no");
  }
  assert.ok(brillo.size > 6);
});

test("cuando el tiempo regresa todo va al revés: las patas, las hojas, las rayas y la imagen, como en una cinta", async () => {
  for (const reducido of [false, true]){
    const p = await empieza({ reducido });
    solo(p, 1500);
    g(p).replays = 1;
    pon(p, "hidrante");
    hasta(p, "golpe");
    hasta(p, "regresa");
    const L = [], X = [], rayas = [];
    while (estado(p) === "regresa"){
      cuadro(p);
      if (estado(p) !== "regresa") break;
      L.push(benny(p).at(-1).nombre);
      X.push(piezas(p, "suelo")[0].x);
      rayas.push(trazos(p).filter(t => t.alto === 1 && t.ancho >= 40 && t.color === "#ffffff").map(t => t.x));
      const franjas = piezas(p, "video"), { fino } = p.juego.pintor;
      assert.equal(franjas.length, reducido ? 0 : 2, "dos franjas corridas, salvo con menos movimiento");
      for (const d of franjas) assert.deepEqual(d.de, [0, d.y, d.ancho, d.alto].map(v => v * fino), "sin deformarse");
    }
    const patas = L.filter(n => n.startsWith("corre")).map(n => +n.at(-1));
    const pasos = patas.slice(1).map((n, i) => (n - patas[i] + 8) % 8), cuenta = L => pasos.filter(n => L.includes(n)).length;
    assert.ok(cuenta([6, 7]) > 5 && cuenta([1, 2]) === 0, `las patas corren al revés: ${patas}`);
    assert.ok(X.filter((x, i) => i && x > X[i - 1]).length > X.length * .8, "el camino va hacia adelante");
    assert.ok(rayas[3].filter((x, i) => x > rayas[2][i]).length >= 14, "y las rayas también");
    p.avanzar(50);
    assert.equal(piezas(p, "video").length, 0);
  }
});

test("a medio paso, el mundo se ve igual en el mismo instante: por eso el regreso no brinca", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor;
  const foto = () => JSON.stringify([piezas(p).filter(d => d.hoja === "otono").map(d => [d.nombre, d.x, d.y]), flota(p)]);
  retrato(p, { x: 80 });
  const antes = foto(), { tiempo } = efectos;
  retrato(p, { x: 82 }, { dt: .5 });
  assert.notEqual(foto(), antes);
  efectos.tiempo = tiempo;
  retrato(p, { x: 80 });
  assert.equal(foto(), antes);
});

test("si los dibujos de un mundo no llegan, se sigue en el anterior", async () => {
  const p = await empieza({ sinImagen: /nieve/ }), ve = mundo => {
    retrato(p, { mundo });
    return [...new Set(piezas(p).map(d => d.hoja).filter(h => h in PAISAJES))].join();
  };
  assert.deepEqual([0, 1, 2, 3].map(ve), ["otono", "bambu", "bambu", "ciudad"]);
});

/* ---------- premios, chispas y polvo ---------- */
test("los huesos y la pelota giran y flotan donde se recogen; la pelota brilla, y las aves aletean", async () => {
  const p = await empieza();
  for (const [tipo, y, cuantos] of [["hueso", 1, 4], ["pelota", 1.5, 4], ["paloma", .54, 4], ["petirrojo", .54, 4]]){
    const vistos = new Set(), ave = AVES.has(tipo);
    for (let i = 0; i < 80; i++){
      const o = { tipo, x: g(p).x + 5, y, vx: 0 };
      retrato(p, ave ? { cosas: [o] } : { premios: [o] }, { dt: .02 });
      const [d] = piezas(p, tipo), { piso, camara } = p.juego.pintor, [X, Y] = medio(d);
      vistos.add(d.nombre);
      assert.ok(Math.abs(X - o.x * METRO + camara) <= 1.5);
      assert.ok(Math.abs(Y - piso + (y + .2) * METRO) < 7, `${tipo} a ${piso - Y} pixeles`);
      assert.equal(piezas(p, "brillo").length, +(tipo === "pelota"));
    }
    assert.equal(vistos.size, cuantos, tipo);
  }
});

test("con turbo, lo que tocas sale volando y parpadea hasta irse; un ave pisada, igual", async () => {
  for (const [tipo, y, comoVa] of [["hidrante", 0, { turbo: 5 }], ["paloma", .54, { piso: false, y: 1.3, vy: -3 }]]){
    const p = await empieza(), o = { tipo, x: g(p).x + .4, y, vx: 0 }, L = [];
    Object.assign(g(p), { cosas: [o], premios: [], siembra: Infinity, ...comoVa });
    for (let i = 0; i < 110; i++){
      cuadro(p);
      L.push(piezas(p, tipo).length > 0);
    }
    assert.ok(o.roto);
    const veces = L.slice(0, 90).filter(Boolean).length;
    assert.ok(veces > 25 && veces < 75, `se ve ${veces} de 90`);
    assert.ok(!L.at(-1), "ya se fue");
    assert.equal(g(p).replays, 1, "no cuesta un replay");
  }
});

test("el polvo es del color de cada mundo y sale de las patas; las chispas, de donde tocó; todo se acaba solo", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor,
    partida = { g: { ...g(p), x: 100, y: 0, v: 12, piso: true } };
  const suelta = aviso => {
    efectos.particulas.length = 0;
    efectos.avisa(aviso, partida);
    return efectos.particulas.map(q => ({ ...q, dx: q.x - 100 * METRO }));
  };
  for (const [mundo, { polvo }] of MUNDOS.entries()){
    partida.g.mundo = mundo;
    for (const aviso of ["salto", "cae", "empieza"]) for (const q of suelta(aviso)){
      assert.ok(polvo.includes(q.color) && q.y <= 3, aviso);
      assert.ok(q.dx > -52 && q.dx < 32, `${aviso}: sale a ${q.dx}`);
    }
  }
  for (const [aviso, n, dx, dy] of [["hueso", 5, 30, 40], ["pelota", 26, 20, 40], ["carga", 18, 10, 60], ["rebote", 14, 0, 0],
    ["empuja", 14, 50, 25], ["mundo", 26, 0, 40], ["record", 34, 0, 60], ["golpe", 20, 46, 40]]){
    const L = suelta(aviso);
    assert.equal(L.length, n, aviso);
    assert.ok(L.every(q => q.dx === dx && q.y === dy), aviso);
    assert.ok(new Set(L.map(q => q.color)).size >= 2);
  }
  const vista = { vista: { ...partida.g, piso: false, vivo: true }, estado: "corre" },
    antes = efectos.particulas.map(q => ({ ...q }));
  efectos.paso(.05, vista);
  const { particulas } = efectos;
  assert.ok(particulas.some((q, i) => q.y > antes[i].y) && particulas.every((q, i) => q.vy < antes[i].vy), "saltan y caen");
  for (let i = 0; i < 60; i++) efectos.paso(1 / 60, vista);
  assert.equal(efectos.particulas.length, 0, "en un segundo no queda nada");
  for (let i = 0; i < 30; i++) efectos.avisa("record", partida);
  assert.equal(efectos.particulas.length, 160, "con tope, para que no se trabe");
  efectos.avisa("regresa", partida);
  assert.equal(efectos.particulas.length, 0, "al regresar el tiempo no queda nada volando");
});

test("el polvo sale hacia atrás y se riega poco; las chispas saltan para todos lados y siguen a Benny", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor, partida = { g: { ...g(p), x: 100, y: 1, v: 10, piso: true } };
  // cientos de partículas: entre qué valores va cada una de sus cuentas
  const rango = (suelta, cuentas) => {
    const L = [];
    for (let i = 0; i < 300; i++){
      efectos.particulas.length = 0;
      suelta();
      L.push(...efectos.particulas);
    }
    return Object.fromEntries(Object.entries(cuentas).map(([k, f]) => [k, [Math.min, Math.max].map(m => m(...L.map(f)))]));
  };
  const cerca = (medido, esperado) => {
    for (const [k, [a, b]] of Object.entries(esperado)) for (const [i, v] of [a, b].entries())
      assert.ok(Math.abs(medido[k][i] - v) <= (b - a) * .08, `${k}: ${medido[k]}, y no ${[a, b]}`);
  };
  const POLVO = { lejos: q => q.x - 100 * METRO, alto: q => q.y, vx: q => q.vx, vy: q => q.vy, dura: q => q.vida };
  const comun = { alto: [0, 3], vy: [12, 52], dura: [.25, .6] };
  for (const aviso of ["salto", "empieza"])
    cerca(rango(() => efectos.avisa(aviso, partida), POLVO), { ...comun, lejos: [-51, -37], vx: [-84, -24] });
  const cae = que => rango(() => {
    efectos.avisa("cae", partida);
    efectos.particulas = efectos.particulas.filter(que);
  }, POLVO);
  cerca(cae(q => q.x < 100 * METRO), { ...comun, lejos: [-51, -37], vx: [-98, -28] });
  cerca(cae(q => q.x > 100 * METRO), { ...comun, lejos: [17, 31], vx: [28, 98] });
  const pisadas = pata => rango(() => {
    for (const zancada of [0, pata]) efectos.paso(0, { vista: { ...partida.g, vivo: true, zancada }, estado: "corre" });
  }, POLVO);
  cerca(pisadas(2), { ...comun, lejos: [13, 27], vx: [-42, -12] });
  cerca(pisadas(5), { ...comun, lejos: [-39, -25], vx: [-42, -12] });
  const CHISPA = { vx: q => q.vx - 5 * METRO, vy: q => q.vy - 70, fuerza: q => Math.hypot(q.vx - 5 * METRO, q.vy - 70),
    dura: q => q.vida, lado: q => q.lado, x: q => q.x - 100 * METRO, y: q => q.y - METRO };
  cerca(rango(() => efectos.avisa("golpe", partida), CHISPA), { vx: [-150, 150], vy: [-150, 150], fuerza: [40, 150],
    dura: [.4, .8], lado: [2, 4], x: [46, 46], y: [40, 40] });
});

test("las chispas se pintan donde van y se encogen hasta desaparecer", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor;
  efectos.particulas = [{ x: g(p).x * METRO + 100, y: 50, vx: 0, vy: 0, peso: 0, t: 0, vida: .8, lado: 4, color: "#123456" }];
  const L = [];
  for (let i = 0; i < 70; i++){
    retrato(p, {}, { dt: 1 / 60 });
    const [q] = trazos(p).filter(t => t.color === "#123456");
    if (!q){ L.push(0); continue; }
    assert.equal(q.ancho, q.alto);
    assert.equal(q.x, p.juego.pintor.sitio + 100);
    assert.equal(q.y, p.juego.pintor.piso - 50);
    L.push(q.ancho);
  }
  assert.ok(L[0] === 4 && L.every((v, i) => !i || v <= L[i - 1]) && L.at(-1) === 0);
  assert.deepEqual([2, 1].map(v => L.includes(v)), [true, true], "poco a poco");
});

test("al correr levanta polvo en cada zancada, no en cada cuadro; en el aire, no", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor, cuenta = vista => {
    efectos.particulas.length = 0;
    let zancada = 0, n = 0, antes = 0;
    for (let i = 0; i < 120; i++){
      efectos.paso(1 / 60, { vista: { ...g(p), vivo: true, zancada, ...vista }, estado: "corre" });
      n += Math.max(0, efectos.particulas.length - antes);
      antes = efectos.particulas.length;
      zancada += 20 / 60;
    }
    return n;
  };
  const n = cuenta({ piso: true });
  assert.ok(n >= 12 && n <= 24, `${n} en 5 zancadas completas`);
  assert.equal(cuenta({ piso: false }), 0);
});

/* ---------- la cámara ---------- */
test("un golpe sacude la cámara menos de medio segundo; a quien pide menos movimiento, nada", async () => {
  for (const reducido of [false, true]){
    const p = await abre({ reducido }), L = [], lados = [new Set(), new Set()], { efectos } = p.juego.pintor;
    cuadro(p);
    assert.ok(efectos.camara.every(v => !v), "al abrir está firme");
    toca(p);
    suelta(p);
    p.avanzar(1200);
    g(p).replays = 0;
    pon(p, "hidrante");
    hasta(p, "golpe");
    for (let t = 0; t < 560; t += 16){
      p.avanzar(16);
      for (const eje of [0, 1]) lados[eje].add(Math.sign(efectos.camara[eje]) || 0);
      L.push(efectos.camara.map(Math.abs));
    }
    assert.deepEqual(lados.map(s => s.size), reducido ? [1, 1] : [3, 3], "va y viene");
    assert.ok(L.flat().every(v => Number.isInteger(v) && v <= 4), "sin marear, y en pixeles enteros");
    for (const eje of [0, 1]) assert.equal(L.some(v => v[eje] > 1), !reducido);
    assert.ok(L.slice(26).flat().every(v => v === 0), "se acaba pronto");
  }
});

test("en pausa todo se queda quieto, hasta las nubes", async () => {
  const p = await empieza(), foto = () => {
    cuadro(p);
    return JSON.stringify([...piezas(p).map(d => [d.nombre, d.x, d.y]), ...trazos(p).map(t => [t.x, t.y, t.ancho])]);
  };
  p.tecla("KeyP");
  p.avanzar(1000);
  const quieta = foto();
  p.avanzar(1500);
  assert.equal(foto(), quieta);
});

/* ---------- mientras llega ---------- */
test("mientras llega el juego solo se ve el aviso; si algo falla, lo vuelve a pedir", async () => {
  let llega = false;
  const p = await arma({ sinImagen: { test: src => !llega && src.includes("benny") } }),
    pedidas = () => p.abiertas.filter(src => src.includes("benny")).length,
    pasan = async segundos => { for (let i = 0; i < segundos; i++){ p.avanzar(1000); await p.respira(); } };
  p.juego.abre();
  await p.respira();
  assert.equal(leido(p, "#juego"), "Benny viene en camino");
  assert.equal(p.estilo(p.uno("#juego canvas"), "opacity"), "0", "el dibujo entra de a poco, no de golpe");
  assert.equal(pedidas(), 1);
  await pasan(4);
  assert.equal(pedidas(), 3, "al segundo y a los 3 segundos");
  await pasan(116);
  assert.ok(pedidas() > 8 && pedidas() < 14, `en 2 minutos la pidió ${pedidas()} veces`);
  llega = true;
  await pasan(17);
  assert.equal(estado(p), "lista");
  assert.ok(p.seVe(p.uno(".j-inicio")) && !p.seVe(p.uno(".j-espera")));
  assert.equal(p.estilo(p.uno("#juego canvas"), "opacity"), "1");
});

test("mientras llega, ni las teclas ni los toques lo empiezan; si ya pidieron jugar, abre con la tarjeta", async () => {
  const p = await arma({ opciones: { auto: true } }), viene = p.juego.abre();
  p.juego.jugar();
  p.tecla("Space");
  toca(p);
  p.avanzar(500);
  assert.equal(leido(p, "#juego"), "Benny viene en camino");
  assert.equal(p.notas.length, 0, "sin nada que ver, tampoco hay música");
  await viene;
  p.avanzar(50);
  assert.equal(estado(p), "lista");
  p.clic("[data-j=jugar]");
  p.avanzar(50);
  assert.equal(estado(p), "corre");
  const alto = () => { let y = 0; solo(p, 1000, () => { y = Math.max(y, g(p).y); }); return y; }, brinquito = alto();
  p.tecla("Space");
  assert.ok(alto() > brinquito + .4, "«Jugar» no deja apretada la tecla");
});
