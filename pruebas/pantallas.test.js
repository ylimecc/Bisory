/* Pruebas de Benny Runner en pantallas de todos los tamaños, de un celular chico a un monitor ancho. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { abre, empieza, estado, g, toca, olvida, solo } = require("./jugar.js");
const { HOJAS, piezas, trazos, benny, cuadro, retrato, medio, alcanza, enCada } = require("./lienzo.js");
const { PAISAJES } = require("../docs/juego/hojas.js"),
  { CAJAS, METRO, SALTO, cajas } = require("../docs/juego/reglas.js"),
  { MUNDOS } = require("../docs/juego/mundos.js");

test("cada pixel sale cuadrado y parejo; donde no cabe ni el doble, se pinta más fino y se reduce", () =>
  enCada((p, donde, { ancho, alto, densidad }) => {
    const { width, height, style } = p.uno("#juego canvas"), k = parseFloat(style.width) * densidad / width;
    assert.ok(Math.abs(parseFloat(style.height) * densidad / height - k) < 1e-9, `${donde}: cuadrados`);
    for (const [mide, caja] of [[style.width, ancho], [style.height, alto]])
      assert.ok(parseFloat(mide) >= caja - 1e-9 && parseFloat(mide) < caja + 8, `${donde}: ${mide} tapan ${caja}`);
    if (style.imageRendering === "pixelated")
      assert.ok(Math.abs(k - Math.round(k)) < 1e-9 && k >= 2, `${donde}: ${k} exactos`);
    else assert.ok(k < 1, `${donde}: se reduce, no se amplía borroso`);
    assert.equal(p.pista.imageSmoothingEnabled, false);
    solo(p, 32);
    for (const d of piezas(p)) assert.ok([d.x, d.y].every(Number.isInteger), `${donde}: ${d.nombre} va en pixeles enteros`);
  }));

test("cada pixel del dibujo mide lo más que se puede sin dejar de ver el camino", async () => {
  for (const [ancho, alto, densidad, mide] of [[1440, 610, 2, 4], [1000, 560, 1, 2], [390, 560, 3, 3], [844, 340, 3, 3],
    [2400, 1200, 1.25, 5], [600, 900, 2, 4], [768, 1400, 1, 3], [1801, 708, 1, 3], [1801, 707, 1, 2], [2600, 500, 1, 2],
    [901, 473, 1, 2], [900, 473, 1, 1.69], [320, 420, 1, 1.07], [360, 480, 1, 1.2], [300, 262, 1, .94]]){
    const p = await abre({ ancho, alto, densidad }), { width, style } = p.uno("#juego canvas");
    const k = parseFloat(style.width) * densidad / width * p.juego.pintor.fino;
    assert.equal(+k.toFixed(2), mide, `${ancho}×${alto} a ${densidad}`);
  }
});

test("en cualquier pantalla se ve bastante camino, y Benny cabe entero en lo más alto del salto", () =>
  enCada((p, donde, { alto, densidad }) => {
    const { ancho, alto: H, base, sitio } = p.juego.pintor;
    assert.ok(ancho >= 262 && ancho <= 960, `${donde}: ${ancho} pixeles`);
    assert.ok(ancho - sitio > 205, `${donde}: ve ${ancho - sitio} pixeles enfrente`);
    assert.ok(alto * densidad / H > .95, `${donde}: nada se ve diminuto`);
    assert.ok(H - base >= 44 && H - base <= 110, `${donde}: el camino va abajo`);
    retrato(p, { y: SALTO.impulso ** 2 / 2 / SALTO.sube, piso: false, vy: .1 });
    const [b] = benny(p);
    assert.ok(b.y > 0 && b.x >= 4, `${donde}: sus orejas quedan en ${b.y} y su cola en ${b.x}`);
  }));

test("si la página le encima algo abajo, el camino va arriba de eso y el salto aún cabe; al quitarlo, baja", async () => {
  for (const [ancho, alto, densidad, tapa] of [[510, 280, 2, 71], [609, 335, 2, 71], [778, 350, 3, 71], [688, 387, 2, 94],
    [754, 424, 2, 94], [944, 531, 2, 94], [1208, 680, 2, 94]]){
    const visita = { ancho, alto, densidad }, encima = { hay: tapa }, donde = `${ancho}×${alto}`,
      sinNada = (await abre(visita)).juego.pintor.base,
      p = await abre({ ...visita, opciones: { auto: true, tapa: () => encima.hay } }), { pintor } = p.juego,
      libre = alto - tapa - pintor.base * parseFloat(pintor.lienzo.style.width) / pintor.ancho;
    assert.ok(libre >= 9 && libre < 30, `${donde}: entre el camino y lo que tapa quedan ${libre}`);
    retrato(p, { y: SALTO.impulso ** 2 / 2 / SALTO.sube, piso: false, vy: .1 });
    assert.ok(benny(p)[0].y > 0, `${donde}: Benny cabe en lo más alto`);
    assert.ok(alcanza(piezas(p, "suelo")) >= pintor.ancho && piezas(p, "suelo").every(d => d.y + d.alto >= pintor.alto));
    encima.hay = 0;
    p.juego.jugar();
    assert.equal(pintor.base, sinNada, `${donde}: al jugar no hay nada encima`);
  }
});

test("el paisaje llena la pantalla sin huecos en los cuatro mundos, también al sacudirse", () =>
  enCada((p, donde) => {
    const { ancho, alto, efectos } = p.juego.pintor;
    for (let i = 0; i < 80; i++){
      const mundo = i % 4;
      efectos.sacude = 1;
      retrato(p, { mundo, x: 100 + i * 7.3 }, { dt: .016 });
      const { clave } = MUNDOS[mundo], L = piezas(p).filter(d => d.hoja === clave), de = n => L.filter(d => d.nombre === n);
      for (const n of Object.keys(HOJAS[clave]).filter(n => n !== "sol"))
        assert.ok(alcanza(de(n)) >= ancho, `${donde}: ${n} de ${clave} llega a ${alcanza(de(n))} de ${ancho}`);
      const [cielo] = de("cielo"), [suelo] = de("suelo"), [sol] = de("sol");
      assert.ok(cielo.y <= 0, `${donde}: el cielo empieza en ${cielo.y}`);
      assert.ok(suelo.y < cielo.y + cielo.alto, `${donde}: del cielo al suelo no hay hueco`);
      assert.ok(suelo.y + suelo.alto >= alto, `${donde}: el suelo llega a ${suelo.y + suelo.alto} de ${alto}`);
      assert.ok(sol.x > 0 && sol.x + sol.ancho < ancho && medio(sol)[1] < suelo.y, `${donde}: el sol va en el cielo`);
      for (const f of de("frente")) assert.equal(f.y + f.alto, alto + 2, `${donde}: lo de enfrente llega hasta abajo`);
    }
  }));

test("el lienzo sigue a la pantalla: al girar el celular la partida no se corta, y en el acto se vuelve a pintar", async () => {
  const p = await empieza({ ancho: 390, alto: 560, densidad: 3 }), lienzo = p.uno("#juego canvas");
  assert.deepEqual([lienzo.width, lienzo.height], [390, 560]);
  olvida(p);
  p.mide(p.id("juego"), 844, 340);
  assert.deepEqual([lienzo.width, lienzo.height], [844, 340]);
  assert.ok(piezas(p).length, "nunca se queda en blanco");
  p.avanzar(300);
  assert.equal(estado(p), "corre");
  for (const [w, h] of [[0, 0], [390, 0], [0, 560]]) p.mide(p.id("juego"), w, h);
  assert.equal(lienzo.width, 844, "una caja escondida no cuenta");
  const { tiempo } = p.juego.pintor.efectos;
  p.mide(p.id("juego"), 390, 560);
  assert.equal(p.juego.pintor.efectos.tiempo, tiempo, "acomodarse no adelanta nada");
});

test("cada obstáculo y Benny se pintan donde chocan, en cualquier pantalla", () => enCada(async (p, donde) => {
  const vistos = new Set();
  p.avanzar(3000);
  for (let i = 0; i < 800; i++){
    if (i % 200 === 199) Object.assign(g(p), { mundo: (g(p).mundo + 1) % 4, cosas: [], premios: [] });
    cuadro(p);
    if (i % 5) continue;
    const { camara, piso, ancho } = p.juego.pintor, partida = g(p), L = piezas(p);
    const tapa = (es, [x, y, w, h], suelo) => {   // la caja, dentro de lo que ocupa el dibujo
      const izq = x * METRO - camara, der = izq + w * METRO, abajo = piso - y * METRO, arriba = abajo - h * METRO;
      const S = L.filter(es);
      return S.length && izq >= Math.min(...S.map(d => d.x)) - 1 && der <= Math.max(...S.map(d => d.x + d.ancho)) + 1
        && arriba >= Math.min(...S.map(d => d.y)) - 1 && abajo <= Math.max(suelo, ...S.map(d => d.y + d.alto)) + 1;
    };
    for (const o of partida.cosas.filter(o => !o.roto && o.x * METRO - camara < ancho)){
      const [w, h] = CAJAS[o.tipo], X = o.x * METRO - camara;
      const cerca = d => d.nombre.startsWith(o.tipo) && Math.abs(medio(d)[0] - X) < 3;
      assert.ok(tapa(cerca, [o.x - w / 2, o.y, w, h], 0), `${o.tipo} en ${donde}`);
      vistos.add(o.tipo);
    }
    // al galopar hay un instante en que ninguna pata toca el camino: su caja llega al suelo de todos modos
    if (!partida.gracia && !partida.turbo) for (const [x, y, w, h] of cajas(partida))
      assert.ok(tapa(d => d.hoja === "benny", [partida.x + x, partida.y + y, w, h], partida.piso ? piso : 0), `Benny en ${donde}`);
  }
  assert.ok(vistos.size >= 3, [...vistos].join());
}, o => abre({ ...o, opciones: { auto: true } })));

test("al cruzar el portal se ven los dos mundos, cada uno de su lado, y Benny pasa por delante", () => enCada(async (p, donde) => {
  const { ancho, alto } = p.juego.pintor, vistos = [];
  Object.assign(g(p), { cosas: [], premios: [], siembra: Infinity, portal: g(p).x + ancho / METRO + 3 });
  for (let i = 0; i < 250 && vistos.at(-1) !== null; i++){
    p.avanzar(16);
    cuadro(p);
    const [torii] = piezas(p, "torii"), paisaje = piezas(p).filter(d => d.hoja in PAISAJES),
      ve = [...new Set(paisaje.map(d => d.hoja))];
    if (!torii){
      assert.deepEqual(ve, [vistos.length ? "bambu" : "otono"], `${donde}: un solo mundo`);
      if (vistos.length) vistos.push(null);
      continue;
    }
    vistos.push(torii);
    const [corte] = medio(torii), { piso } = p.juego.pintor;
    assert.ok(Math.abs(torii.y + torii.alto - piso) <= 3, "se apoya en el camino");
    assert.ok(benny(p)[0].turno > torii.turno);
    for (const { hoja, recorte: { x, y, ancho: w, alto: h, puntos } } of paisaje){
      const orilla = hoja === "otono" ? x + w : x;
      assert.ok(Math.abs(orilla - corte) < 7, `${donde}: ${hoja} acaba en ${orilla} y el portal está en ${corte}`);
      assert.ok(hoja === "otono" ? x <= 0 : x + w >= ancho, `${donde}: ${hoja} llega hasta la orilla de la pantalla`);
      assert.ok(y <= 0 && y + h >= alto, `${donde}: y de arriba abajo`);
      if (corte < 10 || corte > ancho - 10) continue;
      const [X, Y] = [0, 1].map(eje => puntos.map(q => q[eje])), afuera = Math[hoja === "otono" ? "min" : "max"](...X);
      assert.deepEqual(Y.filter((_, i) => X[i] === afuera), [Math.min(...Y), Math.max(...Y)], `${donde}: con sus esquinas`);
    }
    if (ve.length === 1) assert.ok(corte < -5 || corte > ancho + 5, `${donde}: falta un mundo, con el portal en ${corte}`);
    assert.equal(torii.alfa, 1);
    if (corte > 10 && corte < ancho - 10) assert.deepEqual(ve, ["otono", "bambu"], donde);
    const portal = trazos(p).filter(t => t.turno < torii.turno), chispas = portal.splice(-16), luz = Map.groupBy(
      portal.filter(t => t.alto === 3 && ["#33b5d9", "#ffffff", "#8ff0ff", "#f2503f"].includes(t.color)), t => t.y);
    assert.ok(luz.size * 3 >= alto, `${donde}: con su orilla de luz, de arriba abajo`);
    for (const [y, L] of luz){
      const [a, b, c] = L.toSorted((a, b) => a.x - b.x);
      assert.deepEqual([L.length, a.color, c.color], [3, "#33b5d9", "#f2503f"], `en ${y}`);
      assert.deepEqual([b.x, c.x], [a.x + a.ancho, b.x + b.ancho], "pegadas");
      assert.ok(Math.abs(b.x + 1 - corte) < 6 && [a, b, c].every(t => t.alfa === 1));
    }
    for (const t of chispas){
      const lejos = (t.color === "#ff7a63" ? 1 : -1) * (t.x - corte);
      assert.ok(lejos > 1 && lejos < 31 && Math.abs(t.alfa - 1 + (lejos - 3) / 26) < .08, "se apagan al alejarse");
      assert.ok(t.y <= piso && t.y > piso - 100, "junto al portal");
    }
  }
  assert.equal(vistos.pop(), null, "ya pasó");
  assert.ok(vistos[0].x > ancho - 20 && vistos.at(-1).x + vistos.at(-1).ancho < 20, `${donde}: entra y sale por la orilla`);
}));
