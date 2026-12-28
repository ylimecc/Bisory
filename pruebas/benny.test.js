/* Pruebas de cómo se ve Benny: qué dibujo le toca en cada momento, su sombra, su paliacate, su luz y su estela.
   Lo demás que se pinta se prueba en dibujo.test.js. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { abre, empieza, estado, g, toca, suelta, hasta, mientrasRegresa, solo, pon } = require("./jugar.js");
const { piezas, trazos, benny, cuadro, retrato, medio, redonda } = require("./lienzo.js");
const { BENNY } = require("../docs/juego/hojas.js"),
  { METRO } = require("../docs/juego/reglas.js"),
  { MUNDOS } = require("../docs/juego/mundos.js");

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
  for (const [y, golpe, sube, corre] of [[0, 0, 0, 0], [0, .25, 17, -9], [2, 0, 74, 0], [2, .25, 73, -9], [2, .4, 37, -15],
    [2, .5, 0, -19], [2, 3, 0, -19]]){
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
  assert.ok(Math.max(...brinca.map(q => q.sube)) > 14 && sentado.every(q => q.sube === 0), "brinca y queda en el camino");
  assert.ok(sentado.every(q => q.x === -19));
  assert.equal(brinca[0].estrellas.length, 0);
  for (const { estrellas, b } of sentado){
    assert.equal(estrellas.length, 4);
    for (const e of estrellas)
      assert.ok(e.x > b.x - 16 && e.x < b.x + b.ancho + 8 && Math.abs(medio(e)[1] - b.y) < 24, "en la cabeza");
    const [X, Y] = [0, 1].map(eje => estrellas.reduce((s, e) => s + medio(e)[eje], 0) / 4);
    assert.deepEqual([X - sitio, Y - p.juego.pintor.piso], [-14.5, -65.5], "repartidas a su alrededor");
    const [abarcan, separa] = [0, 1].map(eje => estrellas.map(e => medio(e)[eje])).map(L => Math.max(...L) - Math.min(...L));
    assert.ok(abarcan >= 26 && abarcan <= 38 && separa >= 8 && separa <= 13, `en óvalo: ${abarcan} por ${separa}`);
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
  assert.deepEqual(L.map(d => L[3].x - d.x), [30, 20, 10, 0], "la estela va pareja");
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
      assert.ok(t.ancho < 35 && t.turno < b.turno, `${que}: por detrás de Benny`);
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
  assert.ok(alto(salto) > 21 && alto(salto) < 30, `al caer sube ${alto(salto)} pixeles`);
  assert.ok(Math.min(...salto.map(q => q[1])) > 14);
  pon(p, "hidrante");
  hasta(p, "regresa");
  mientrasRegresa(p, () => {
    regreso.push(...mide());
    cuadro(p);
  });
  assert.ok(regreso.length > 60 && alto(regreso) < 21, `al regresar sube ${alto(regreso)}`);
});

test("esperando, el paliacate ondea tranquilo; corriendo, más alto, y más mientras más corre", async () => {
  const p = await empieza(), alto = (v, estado) => Math.max(...Array.from({ length: 150 }, (_, i) => {
    retrato(p, { v }, { dt: 1 / 60, estado });
    return i < 60 ? 0 : Math.max(...trazos(p).filter(t => ["#c23030", "#f2503f"].includes(t.color)).map(t => t.alto));
  })), L = [alto(9, "lista"), alto(9), alto(19)];
  assert.ok(L[0] >= 11 && L[1] > L[0] + 3 && L[2] > L[1] + 1, L.join());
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
    for (const { pintado: [hoja], trazos: [color] } of [L[0].imagen.lienzo, tinte]){
      const entera = [0, 0, hoja.imagen.width, hoja.imagen.height];
      for (const { x, y, ancho, alto } of [hoja, color]) assert.deepEqual([x, y, ancho, alto], entera, "sin correrse");
    }
  }
  retrato(p, { mundo: 0 });
  const [{ imagen }] = benny(p);
  retrato(p, { mundo: 0 });
  assert.equal(benny(p)[0].imagen, imagen, "se prepara una sola vez, no en cada cuadro");
});

test("la sombra de Benny se queda en el camino, mide lo que él y se encoge cuando sube", async () => {
  const p = await empieza(), sombra = y => {
    retrato(p, { y, piso: !y, vy: 1 });
    const L = trazos(p).filter(t => t.color === "rgba(20,8,28,.3)");
    assert.ok(L.every(t => t.y >= p.juego.pintor.piso));
    return Math.max(...L.map(t => t.ancho));
  }, L = [0, .7, 1.4, 2.1, 2.8].map(sombra);
  assert.ok(L.every((v, i) => !i || v < L[i - 1]) && L.at(-1) > 26, L.join());
  assert.equal(sombra(4.5), 26, "si rebota en una paloma alta, tampoco desaparece");
  const { sitio } = p.juego.pintor, abarca = (g, extra) => {
    retrato(p, g, extra);
    const L = trazos(p).filter(t => t.color === "rgba(20,8,28,.3)");
    redonda(L);
    return [Math.min(...L.map(t => t.x)), Math.max(...L.map(t => t.x + t.ancho))];
  };
  assert.deepEqual(abarca({}, { estado: "lista" }), [sitio - 40, sitio + 26], "de sus patas de atrás a las de adelante");
  for (let i = 0; i < 4; i++){   // sentado mueve la cabeza; la sombra no
    Object.assign(p.juego.pintor.efectos, { golpe: 2, tiempo: (i + .5) / 6 });
    const [izquierda, derecha] = abarca({ vivo: false }, { estado: "fin" }), [b] = benny(p);
    assert.equal(b.nombre, "sentado" + i);
    for (const sale of [b.x - izquierda, derecha - b.x - b.ancho])
      assert.ok(Math.abs(sale) <= 2, `${b.nombre}: la sombra sale ${sale}`);
  }
});
