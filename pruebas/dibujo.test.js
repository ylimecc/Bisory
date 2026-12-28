/* Pruebas de lo que se dibuja en Benny Runner: que se vea lo que hay, donde está, y que nada tiemble.
   Benny se prueba en benny.test.js; que todo quepa en cualquier pantalla, en pantallas.test.js. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { arma, abre, empieza, estado, g, leido, toca, suelta, hasta, mientrasRegresa, solo, pon } = require("./jugar.js");
const { piezas, trazos, benny, cuadro, retrato, medio, redonda, enCada } = require("./lienzo.js");
const { PAISAJES } = require("../docs/juego/hojas.js"),
  { AVES, METRO, VUELO } = require("../docs/juego/reglas.js"),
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

test("el camino queda justo donde pisan, y cada capa asoma detrás de la que sigue, sin dejar huecos", async () => {
  const p = await empieza();
  for (const [mundo, { clave }] of MUNDOS.entries()){
    retrato(p, { mundo, x: 300 });
    const { piso } = p.juego.pintor, { capas, suelo } = PAISAJES[clave], de = n => piezas(p, n).find(d => d.hoja === clave);
    const abajo = de("suelo"), [nubes, ...fondo] = capas.map((_, i) => de("capa" + i));
    assert.equal(abajo.y - suelo.y, piso, clave);
    assert.ok(nubes.y + nubes.alto < piso - 80, `${clave}: las nubes van en el cielo`);
    for (const [i, c] of fondo.entries()){
      const sigue = fondo[i + 1] ?? abajo;
      assert.ok(c.y < piso - 100, `${clave}: la capa ${i + 1} se ve sobre el camino`);
      assert.ok(c.y + c.alto >= sigue.y && c.y + c.alto > piso - 60, `${clave}: la capa ${i + 1} no flota`);
    }
  }
});

test("el lago va detrás de los árboles, con su reflejo justo debajo del sol y olas que pasan con la cámara", () =>
  enCada((p, donde) => {
    const { claro, hondo, brillo, olas } = MUNDOS[0].agua, { ancho, piso } = p.juego.pintor, crece = [0, 0];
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
      assert.ok(agua.y > medio(sol)[1] && abajo < piso, "entre el sol y el camino");
      assert.ok(Math.max(...turnos("capa1")) < agua.turno && rayas.at(-1).turno < Math.min(...turnos("capa2")));
      for (const t of rayas) assert.ok(t.alto === 1 && t.y > agua.y && t.y < abajo && t.ancho >= 4, `${donde}: en el agua`);
      const filas = Array.from({ length: agua.alto - 1 }, (_, j) => rayas.filter(t => t.y === agua.y + 1 + j).length);
      assert.ok(filas.every((n, j) => j % 3 ? n < 2 : n === 7 || n === 8), `${donde}: olas cada tres renglones: ${filas}`);
      assert.ok(filas.some((n, j) => j % 3 && !n), `${donde}: el reflejo va cortado`);
      for (const t of rayas.filter(t => t.color === brillo)){
        const [[va], [toca]] = [t, sol].map(medio);
        assert.ok(Math.abs(va - toca) <= 4, `${donde}: el reflejo va en ${va} y el sol en ${toca}`);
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
        assert.ok(Math.hypot(t.ancho, t.alto) > 524, `${clave}: se abren al alejarse`);   // sin abrirse mediría 520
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

/* ---------- lo que se mueve en el aire ---------- */
const flota = p => {
  const { colores } = MUNDOS[p.juego.partida.vista.mundo].aire;
  return trazos(p).filter(t => colores.includes(t.color)).map(t => [t.x, t.y]);
};
test("la paloma alta pasa arriba de sus orejas, con aire a la vista: se nota que ahí no se brinca", async () => {
  const p = await empieza(), { x } = g(p);
  const aire = Array.from({ length: 8 }, (_, zancada) => {
    retrato(p, { zancada, cosas: [{ tipo: "paloma", x, y: VUELO.alta, vx: 0 }] });
    const [ave] = piezas(p, "paloma"), [b] = benny(p);
    return b.y + 1 - ave.y - ave.alto;
  });
  assert.ok(Math.min(...aire) >= 18 && Math.min(...aire) <= 24, `quedan ${aire} pixeles`);
});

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

test("cuando el tiempo regresa todo va al revés: las patas, las hojas, las rayas y la imagen, como en una cinta", async () => {
  for (const caja of [{}, { reducido: true }, { ancho: 320, alto: 420, densidad: 1 }]){
    const p = await empieza(caja), { reducido } = caja;
    solo(p, 1500);
    g(p).replays = 1;
    pon(p, "hidrante");
    hasta(p, "golpe");
    hasta(p, "regresa");
    const L = [], X = [], rayas = [];
    mientrasRegresa(p, () => {
      cuadro(p);
      if (estado(p) !== "regresa") return;
      L.push(benny(p).at(-1).nombre);
      X.push(piezas(p, "suelo")[0].x);
      rayas.push(trazos(p).filter(t => t.alto === 1 && t.ancho >= 40 && t.color === "#ffffff").map(t => t.x));
      assert.match(trazos(p).at(-1).color.colores?.at(-1) ?? "", /^rgba\(20,110,150,/, "todo se ve azulado");
      const franjas = piezas(p, "video"), { fino } = p.juego.pintor;
      assert.equal(franjas.length, reducido ? 0 : 2, "dos franjas corridas, salvo con menos movimiento");
      for (const d of franjas) assert.deepEqual(d.de, [0, d.y, d.ancho, d.alto].map(v => v * fino), "sin deformarse");
    });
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

test("cada imagen se pide una sola vez; si los dibujos de un mundo no llegan, se sigue en el anterior", async () => {
  const p = await empieza({ sinImagen: /nieve/ }), ve = mundo => {
    retrato(p, { mundo });
    return [...new Set(piezas(p).map(d => d.hoja).filter(h => h in PAISAJES))].join();
  };
  assert.deepEqual([0, 1, 2, 3].map(ve), ["otono", "bambu", "bambu", "ciudad"]);
  assert.deepEqual(p.abiertas, [...new Set(p.abiertas)]);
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
    const p = await empieza(), o = { tipo, x: g(p).x + .4, y, vx: 0 }, L = [], alturas = [];
    Object.assign(g(p), { cosas: [o], premios: [], siembra: Infinity, ...comoVa });
    for (let i = 0; i < 110; i++){
      cuadro(p);
      L.push(piezas(p, tipo).length > 0);
      alturas.push(o.y);
      if (o.roto) assert.ok(!trazos(p).some(t => t.color === "rgba(20,8,28,.42)"), "ya no tiene sombra en el camino");
    }
    assert.ok(o.roto);
    const veces = L.slice(0, 90).filter(Boolean).length;
    assert.ok(veces > 25 && veces < 75, `se ve ${veces} de 90`);
    assert.ok(alturas.at(-1) < Math.max(...alturas) - 5, "y cae");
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
      assert.ok(q.dx > -39 && q.dx < 25, `${aviso}: sale a ${q.dx}`);
    }
  }
  for (const [aviso, n, dx, dy] of [["hueso", 5, 21, 28], ["pelota", 26, 14, 28], ["carga", 18, 7, 42], ["rebote", 14, 0, 0],
    ["empuja", 14, 35, 18], ["mundo", 26, 0, 28], ["record", 34, 0, 42], ["golpe", 20, 32, 28]]){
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
  assert.ok(particulas.every((q, i) => Math.abs(q.x - antes[i].x - q.vx * .05) < .01), "y avanzan a su paso");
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
    cerca(rango(() => efectos.avisa(aviso, partida), POLVO), { ...comun, lejos: [-38, -24], vx: [-84, -24] });
  const cae = que => rango(() => {
    efectos.avisa("cae", partida);
    efectos.particulas = efectos.particulas.filter(que);
  }, POLVO);
  cerca(cae(q => q.x < 100 * METRO), { ...comun, lejos: [-38, -24], vx: [-98, -28] });
  cerca(cae(q => q.x > 100 * METRO), { ...comun, lejos: [10, 24], vx: [28, 98] });
  const pisadas = pata => rango(() => {
    for (const zancada of [0, pata]) efectos.paso(0, { vista: { ...partida.g, vivo: true, zancada }, estado: "corre" });
  }, POLVO);
  cerca(pisadas(2), { ...comun, lejos: [7, 21], vx: [-42, -12] });
  cerca(pisadas(5), { ...comun, lejos: [-30, -16], vx: [-42, -12] });
  const CHISPA = { vx: q => q.vx - 5 * METRO, vy: q => q.vy - 70, fuerza: q => Math.hypot(q.vx - 5 * METRO, q.vy - 70),
    dura: q => q.vida, lado: q => q.lado, x: q => q.x - 100 * METRO, y: q => q.y - METRO };
  cerca(rango(() => efectos.avisa("golpe", partida), CHISPA), { vx: [-150, 150], vy: [-150, 150], fuerza: [40, 150],
    dura: [.4, .8], lado: [2, 4], x: [32, 32], y: [28, 28] });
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

test("al correr levanta polvo en cada zancada, no en cada cuadro; en el aire o cuando el tiempo regresa, no", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor, cuenta = (vista, estado = "corre") => {
    efectos.particulas.length = 0;
    let zancada = 0, n = 0, antes = 0;
    for (let i = 0; i < 120; i++){
      efectos.paso(1 / 60, { vista: { ...g(p), vivo: true, zancada, ...vista }, estado });
      n += Math.max(0, efectos.particulas.length - antes);
      antes = efectos.particulas.length;
      zancada += 20 / 60;
    }
    return n;
  };
  const n = cuenta({ piso: true });
  assert.ok(n >= 12 && n <= 24, `${n} en 5 zancadas completas`);
  assert.equal(cuenta({ piso: false }), 0);
  assert.equal(cuenta({ piso: true }, "regresa"), 0);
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

test("empujar algo con el turbo también sacude la cámara, pero apenas", async () => {
  const { efectos } = (await empieza()).juego.pintor, sacude = aviso => {
    efectos.avisa(aviso, { g: g0 });
    return Math.max(...Array.from({ length: 40 }, () => {
      efectos.paso(1 / 60, { vista: g0, estado: "corre" });
      return efectos.camara.map(Math.abs);
    }).flat());
  }, g0 = { x: 100, y: 0, v: 12, mundo: 0, vivo: true, piso: false, zancada: 0 };
  assert.deepEqual([sacude("empuja"), sacude("golpe") > 2, sacude("hueso")], [1, true, 0]);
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
