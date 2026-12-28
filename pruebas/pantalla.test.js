/* Pruebas de Benny Runner en pantalla: lo que se ve, lo que se oye y lo que contesta a teclas, clics y dedos.
   Las reglas y la sesión se prueban solas en juego.test.mjs y partida.test.mjs. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { abrir } = require("./navegador.js");

/* Abre la 404 con un juego propio, para poder acomodar la partida. */
async function abre({ opciones, ...visita } = {}){
  const p = await abrir("404.html", { cambiar: h => h.replace('<script type="module" src="404.js"></script>', ""),
    ...visita }), { Juego } = await import("../docs/juego/juego.js");
  const juego = new Juego(p.id("juego"), opciones);
  await juego.abre();
  await p.respira();
  return Object.assign(p, { juego, pista: p.uno("#juego canvas").lienzo });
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
const hasta = (p, que, ms = 20000) => {
  for (let t = 0; t < ms && estado(p) !== que; t += 16) p.avanzar(16);
  assert.equal(estado(p), que);
};
// deja pasar el tiempo con el camino vacío; `cada` mira cada cuadro
const solo = (p, ms, cada = () => {}) => {
  for (let t = 0; t < ms; t += 16){
    Object.assign(g(p), { cosas: [], premios: [], marco: Infinity });
    p.avanzar(16);
    cada();
  }
};
// un obstáculo justo enfrente
const pon = (p, tipo) => { g(p).cosas = [{ tipo, x: g(p).x + 4, y: 0, vx: 0 }]; };
const cima = (p, ms = 1000) => {
  let y = 0;
  solo(p, ms, () => { y = Math.max(y, g(p).y); });
  return y;
};

/* ---------- controles ---------- */
test("espera con la tarjeta de inicio; al tocar la pista arranca y Benny salta", async () => {
  const p = await abre();
  p.avanzar(1000);
  assert.equal(estado(p), "lista");
  assert.ok(p.seVe(p.uno(".j-inicio")));
  for (const n of ["para", "salir", "puntos"]) assert.ok(!p.seVe(p.uno(`[data-j=${n}]`)), n);
  toca(p);
  p.avanzar(200);
  assert.equal(estado(p), "corre");
  assert.ok(g(p).y > .5);
  assert.ok(!p.seVe(p.uno(".j-inicio")));
  assert.ok(p.seVe(p.uno("[data-j=para]")));
  assert.ok(!p.seVe(p.uno("[data-j=salir]")), "la 404 no tiene a dónde salir");
});

test("mantener el dedo sube más que un toque, y soltar otro dedo no corta el salto", async () => {
  const salto = async suelto => {
    const p = await empieza();
    toca(p, 1);
    p.avanzar(48);
    suelto(p);
    return cima(p);
  };
  const corto = await salto(p => suelta(p, 1)), largo = await salto(() => {}), dos = await salto(p => suelta(p, 2));
  assert.ok(largo > corto + .4, `${corto} y ${largo}`);
  assert.equal(dos, largo);
  const p = await empieza();
  p.id("juego").dispara("pointerdown", { button: 2, pointerId: 1 });
  assert.equal(cima(p), 0, "el botón derecho no salta");
});

test("espacio, flecha arriba y W saltan, y soltarlas corta el salto; las demás teclas quedan libres", async () => {
  for (const tecla of ["Space", "ArrowUp", "KeyW"]){
    const p = await empieza();
    assert.ok(p.tecla(tecla).detenido, tecla);
    const largo = cima(p);
    p.tecla(tecla);
    p.avanzar(48);
    p.suelta(tecla);
    assert.ok(cima(p) < largo - .4, tecla);
    for (const con of ["ctrlKey", "metaKey", "altKey"]) assert.ok(!p.tecla(tecla, { [con]: true }).detenido, con);
    assert.equal(cima(p), 0);
  }
  const p = await empieza();
  assert.ok(!p.tecla("KeyA").detenido);
  p.tecla("Space", { repeat: true });
  assert.equal(cima(p), 0, "dejar la tecla no hace saltos nuevos");
});

test("P y Escape pausan y siguen; R empieza otra partida, también desde la pausa", async () => {
  for (const tecla of ["KeyP", "Escape"]){
    const p = await empieza();
    p.tecla(tecla);
    p.avanzar(50);
    assert.equal(estado(p), "pausa");
    assert.ok(p.seVe(p.uno(".j-alto")));
    const { x } = g(p);
    p.avanzar(3000);
    assert.equal(g(p).x, x);
    p.tecla(tecla);
    p.avanzar(50);
    assert.equal(estado(p), "corre");
    p.clic("[data-j=para]");
    p.avanzar(50);
    assert.equal(estado(p), "pausa");
    p.clic("[data-j=seguir]");
    p.avanzar(50);
    assert.equal(estado(p), "corre");
    assert.equal(g(p).y, 0, "seguir no hace saltar");
  }
  const p = await abre();
  p.tecla("KeyR");
  p.avanzar(50);
  assert.equal(estado(p), "lista");
  toca(p);
  p.avanzar(1500);
  p.tecla("KeyP");
  p.tecla("KeyR");
  p.avanzar(50);
  assert.equal(estado(p), "corre");
  assert.ok(g(p).t < .1);
});

test("después de usar un botón con el mouse, la barra espaciadora sigue siendo para saltar", async () => {
  const p = await empieza();
  for (const n of ["suena", "suena"]) p.clic(`[data-j=${n}]`);
  assert.ok(p.tecla("Space").detenido);
  assert.ok(cima(p) > 1);
  p.clic("[data-j=suena]", 0);
  assert.equal(p.activo, p.uno("[data-j=suena]"), "con el teclado, el foco se queda en el botón");
  assert.ok(!p.tecla("Space").detenido, "ahí, espacio es del botón");
  assert.equal(cima(p), 0);
  p.clic("[data-j=para]", 0);
  p.avanzar(20);
  p.clic("[data-j=seguir]", 0);
  assert.equal(p.activo, p.id("juego"), "un botón que desaparece no se lleva el foco");
  assert.equal(p.brincos, 0, "la página no se mueve sola");
});

test("al cambiar de pestaña o de ventana se pausa y espera a que vuelvas", async () => {
  for (const seVa of [p => p.esconde(true), p => p.ventana("blur"), p => p.asoma(false)]){
    const p = await empieza(), { x } = g(p);
    seVa(p);
    p.avanzar(3000);
    p.esconde(false);
    p.asoma(true);
    p.avanzar(1000);
    assert.equal(estado(p), "pausa");
    assert.equal(g(p).x, x);
    p.tecla("Space");
    p.avanzar(500);
    assert.equal(estado(p), "corre");
    assert.ok(g(p).x > x);
  }
});

test("la demostración juega sola: descansa si nadie la ve y al volver sigue donde iba", async () => {
  const p = await abre({ opciones: { auto: true } });
  p.avanzar(2000);
  assert.equal(estado(p), "corre");
  assert.ok(!p.seVe(p.uno(".j-capa")));
  const { t } = g(p);
  assert.ok(t > 1);
  p.esconde(true);
  p.avanzar(9000);
  assert.equal(g(p).t, t);
  p.esconde(false);
  p.avanzar(500);
  assert.ok(g(p).t > t && g(p).t < t + .6);
  toca(p);
  p.tecla("KeyP");
  p.avanzar(50);
  assert.equal(estado(p), "corre", "no obedece");
  assert.equal(p.notas.length, 0, "no suena");
  const quieta = await abre({ reducido: true, opciones: { auto: true } });
  quieta.avanzar(500);
  assert.equal(estado(quieta), "pausa");
  assert.ok(g(quieta).x > 40, "a quien pide menos movimiento, lo espera a media carrera");
});

/* ---------- lo que se lee ---------- */
test("cada botón tiene su dibujo y su nombre, en los dos idiomas", async () => {
  const NOMBRES = { jugar: ["Jugar", "Play"], seguir: ["Seguir", "Resume"], otra: ["Otra vez", "Play again"],
    para: ["Pausa", "Pause"], suena: ["Sonido", "Sound"], salir: ["Dejar de jugar", "Stop playing"] };
  for (const [i, navegador] of ["es-MX", "en-US"].entries()){
    const p = await abre({ navegador, opciones: { alSalir(){} } }), dice = n =>
      n.hijos.map(h => !h.tag ? h : h.lang && h.lang !== p.idioma ? "" : dice(h)).join("").trim();
    for (const [clave, nombre] of Object.entries(NOMBRES)){
      const boton = p.uno(`[data-j=${clave}]`);
      assert.equal(dice(boton), nombre[i]);
      assert.equal(boton.querySelectorAll("svg").length, +["para", "suena", "salir"].includes(clave), clave);
    }
    for (const sel of [".j-regresa", ".j-carga .etiqueta"]) assert.equal(dice(p.uno(sel)), "REPLAY");
    assert.equal(p.uno(".j-regresa").querySelectorAll("svg").length, 1);
  }
});

test("el marcador enseña puntos, replays, huesos y turbo", async () => {
  const p = await empieza();
  assert.equal(luces(p, "replays"), 1);
  assert.equal(luces(p, "huesos"), 0);
  assert.equal(p.uno("[data-j=puntos]").textContent, String(g(p).puntos));
  assert.ok(!p.uno("[data-j=turbo]").classList.contains("va"));
  Object.assign(g(p), { cosas: [], extra: 12345, carga: 7, replays: 2, turbo: 3 });
  p.avanzar(16);
  assert.match(p.uno("[data-j=puntos]").textContent, /^12,\d{3}$/);
  assert.equal(luces(p, "replays"), 2);
  assert.equal(luces(p, "huesos"), 7);
  assert.ok(p.uno("[data-j=turbo]").classList.contains("va"));
  assert.ok(Math.abs(p.uno("[data-j=turbo]").style["--queda"] - .5) < .02);
  g(p).replays = 3;
  p.avanzar(16);
  assert.equal(luces(p, "huesos"), 12, "con tres replays, la barra se queda llena");
});

test("al perder dice con qué chocaste y tus puntos, y el consejo cambia en cada partida", async () => {
  const DICE = { cono: ["Te ganó un cono", "A cone got you"], hidrante: ["Te ganó un hidrante", "A hydrant got you"],
    valla: ["Te ganó una valla", "A barrier got you"], paloma: ["Te ganó una paloma", "A pigeon got you"] };
  for (const navegador of ["es-MX", "en-US"]){
    const p = await empieza({ navegador }), consejos = new Set();
    for (const [tipo, dice] of Object.entries(DICE)){
      g(p).replays = 0;
      pon(p, tipo);
      hasta(p, "fin");
      const { puntos } = g(p);
      assert.ok(p.seVe(p.uno(".j-final")));
      assert.equal(leido(p, "[data-j=gano]"), dice[+(navegador === "en-US")]);
      assert.match(leido(p, ".j-total"), new RegExp(`^${puntos} (puntos|points)`));
      assert.ok(leido(p, "[data-j=voz]").startsWith(leido(p, "[data-j=gano]") + `. ${puntos} `));
      consejos.add(leido(p, "[data-j=consejo]"));
      p.avanzar(1000);
      p.clic("[data-j=otra]");
      p.avanzar(1200);
      assert.equal(estado(p), "corre");
      assert.equal(leido(p, "[data-j=voz]"), "");
    }
    assert.equal(consejos.size, 4);
  }
});

test("recuerda tu récord en la siguiente visita, y sin permiso de guardar se juega igual", async () => {
  const pierde = (p, extra) => {
    g(p).extra = extra;
    g(p).replays = 0;
    pon(p, "cono");
    hasta(p, "fin");
    return g(p).puntos;
  }, almacen = new Map([["perrito_runner_best", "40"]]);
  let p = await empieza({ almacen });
  assert.equal(leido(p, "[data-j=record]"), "Récord 40");
  g(p).extra = 40 - Math.floor(g(p).x);
  p.avanzar(16);
  assert.equal(g(p).puntos, 40);
  assert.equal(leido(p, "[data-j=record]"), "Récord 40", "un empate no es récord nuevo");
  g(p).extra = 5000;
  p.avanzar(16);
  assert.equal(leido(p, "[data-j=record]"), "Nuevo récord");
  const puntos = pierde(p, 5000);
  assert.equal(almacen.get("perrito_runner_best"), String(puntos));
  assert.match(leido(p, ".j-total"), /tu nuevo récord$/);
  p = await empieza({ almacen });
  assert.match(leido(p, "[data-j=record]"), /^Récord 5,0\d\d$/);
  pierde(p, 0);
  assert.match(leido(p, ".j-total"), /puntos\. Tu récord: 5,0\d\d$/);
  assert.equal(almacen.get("perrito_runner_best"), String(puntos), "una partida peor no lo borra");
  p = await empieza({ almacen: null });
  assert.equal(leido(p, "[data-j=record]"), "");
  pierde(p, 10);
  assert.match(leido(p, ".j-total"), /tu nuevo récord$/);
});

test("los letreros dicen el mundo nuevo, el replay ganado y el récord, y se van solos", async () => {
  const p = await empieza({ almacen: new Map([["perrito_runner_best", "9000"]]) }),
    letrero = () => p.uno("[data-j=letrero]"), seVe = () => letrero().classList.contains("va");
  assert.ok(!seVe());
  for (const [nombre, prepara] of Object.entries({
    "Playa": g => { g.marco = g.x + .1; },
    "+1 replay": g => { Object.assign(g, { carga: 11, premios: [{ tipo: "hueso", x: g.x + 1, y: 1 }] }); },
    "Nuevo récord": g => { g.extra = 9000; },
  })){
    g(p).cosas = [];
    prepara(g(p));
    p.avanzar(200);
    assert.ok(seVe(), nombre);
    assert.equal(leido(p, "[data-j=letrero]"), nombre);
    g(p).cosas = [];
    p.avanzar(1700);
    assert.ok(!seVe(), nombre);
  }
});

/* ---------- lo que se dibuja ---------- */
const { CAPAS, HOJA } = require("../docs/juego/hojas.js"),
  { CAJAS, COCHE, BENNY, TRAMO } = require("../docs/juego/reglas.js");
/* De qué imagen de docs/ salió un dibujo, aunque pase por varios lienzos. */
const origen = imagen => imagen.src ?? origen(imagen.lienzo.pintado[0].imagen);
const cuadro = (p, ms = 16) => {
  p.pista.pintado.length = p.pista.trazos.length = p.pista.textos.length = 0;
  p.avanzar(ms);
  return p.pista.pintado;
};
const capas = p => p.pista.pintado.filter(d => !d.de).map(d =>
  ({ ...d, nombre: origen(d.imagen).match(/([\w-]+)\.webp$/)[1] })).filter(d => d.nombre !== "hoja");
const piezas = (p, nombre) => {
  const [x, y, w, h] = HOJA[nombre], { escala } = p.juego.pintor;
  return p.pista.pintado.filter(({ de }) => de && [x, y, w, h].every((v, i) => Math.abs(de[i] - v * escala) < 1e-6));
};
const PANTALLAS = [[1440, 610], [1000, 560], [768, 700], [390, 560], [844, 340], [320, 420]];

test("el paisaje llena la pantalla sin huecos, también al sacudirse por un golpe", async () => {
  for (const [ancho, alto] of PANTALLAS){
    const p = await empieza({ ancho, alto }), W = ancho * 2, H = alto * 2;
    g(p).replays = 1;
    pon(p, "cono");
    for (let i = 0; i < 260; i++){
      cuadro(p);
      const L = capas(p);
      for (const capa of Object.keys(CAPAS)){
        let llega = 0;
        for (const d of L.filter(d => d.nombre.endsWith(capa)).sort((a, b) => a.x - b.x))
          if (d.x <= llega + .01) llega = Math.max(llega, d.x + d.ancho);
        assert.ok(llega >= W - .01, `${ancho}×${alto}, cuadro ${i}: ${capa} llega a ${llega} de ${W}`);
      }
      assert.ok(Math.max(...L.filter(d => d.nombre.endsWith("pista")).map(d => d.y + d.alto)) >= H - 1,
        "el camino llega hasta abajo");
    }
  }
});

test("cada obstáculo, Benny y su coche se pintan donde chocan, en cualquier pantalla", async () => {
  for (const [ancho, alto] of PANTALLAS){
    const p = await abre({ ancho, alto, opciones: { auto: true } });
    p.avanzar(9000);
    const vistos = new Set();
    for (let i = 0; i < 900; i++){
      cuadro(p);
      const { k, base, camara, metros } = p.juego.pintor, partida = g(p);
      if (Math.abs(p.juego.pintor.efectos.pose.giro) > .02) continue;
      const tapa = (nombre, x, y, w, h) => piezas(p,
        nombre).some(d => d.x <= (x - camara) * k + 1 && d.x + d.ancho >= (x + w - camara) * k - 1
        && d.y <= base - (y + h) * k + 1 && d.y + d.alto >= base - y * k - 1);
      for (const o of partida.cosas.filter(o => !o.roto && o.tipo !== "paloma" && o.x < camara + metros)) {
        const [w, h] = CAJAS[o.tipo];
        assert.ok(tapa(o.tipo, o.x - w / 2, o.y, w, h), `${o.tipo} en ${ancho}×${alto}`);
        vistos.add(o.tipo);
      }
      if (partida.piso && !partida.turbo && i % 9 === 0){
        assert.ok(tapa("coche", partida.x + COCHE[0], .3, COCHE[2], .3), "coche");
        assert.ok(tapa("benny", partida.x + BENNY[0] + .1, 1, BENNY[2] - .2, .7), "Benny");
        vistos.add("benny");
      }
    }
    assert.ok(vistos.size >= 3, [...vistos].join());
  }
});

test("con la pelota, Benny se pone los lentes; en la puerta va el número de la página", async () => {
  const p = await empieza();
  cuadro(p);
  assert.equal(piezas(p, "benny").length, 1);
  assert.equal(piezas(p, "jugador").length, 0);
  const [{ t, x, y }] = p.pista.textos, [coche] = piezas(p, "coche");
  assert.equal(t, "404");
  assert.ok(x > coche.x && x < coche.x + coche.ancho && y > coche.y && y < coche.y + coche.alto, "en la puerta");
  g(p).cosas = [];
  g(p).turbo = 2;
  cuadro(p);
  assert.equal(piezas(p, "benny").length, 0);
  assert.equal(piezas(p, "jugador").length, 1);
});

test("con turbo, lo que tocas sale volando, da vueltas y se desvanece; una paloma pisada, igual", async () => {
  for (const [tipo, y, benny] of [["cono", 0, { turbo: 5 }], ["paloma", .6, { piso: false, y: 1.9, vy: -3 }]]){
    const p = await empieza(), o = { tipo, x: g(p).x + 1.2, y, vx: 0 }, L = [];
    Object.assign(g(p), { cosas: [o], ...benny });
    for (let i = 0; i < 100; i++){
      cuadro(p);
      const pintadas = Object.keys(HOJA).filter(n => n.startsWith(tipo)).flatMap(n => piezas(p, n));
      if (o.roto) L.push(...pintadas.filter(d => d.alfa < 1));
    }
    assert.ok(L.length > 40, `${tipo}: ${L.length} cuadros`);
    assert.ok(L[0].alfa > .9 && L.at(-1).alfa < .05);
    assert.ok(L.every((d, i) => !i || d.alfa <= L[i - 1].alfa), "nunca vuelve a aparecer");
    assert.ok(new Set(L.map(d => d.giro.toFixed(1))).size > 20, "da vueltas");
    assert.equal(estado(p), "corre");
    assert.equal(g(p).replays, 1, "no cuesta un replay");
  }
});

test("al cruzar el marco se ven los dos mundos, y Benny pasa por en medio", async () => {
  const p = await empieza(), orden = n => p.pista.pintado.indexOf(piezas(p, n)[0]);
  g(p).cosas = [];
  g(p).marco = g(p).x + 5;
  cuadro(p);
  const mundos = () => [...new Set(capas(p).map(d => d.nombre.split("-")[0]))];
  assert.deepEqual(mundos(), ["parque", "playa"]);
  assert.ok(orden("marco0") >= 0 && orden("marco0") < orden("coche") && orden("coche") < orden("marco1"));
  for (let i = 0; i < 90; i++){
    g(p).cosas = [];
    cuadro(p);
  }
  assert.equal(g(p).mundo, 1);
  assert.deepEqual(mundos(), ["playa"]);
  assert.equal(orden("marco0"), -1);
});

test("en la ciudad es de noche: salen las estrellas y se prenden los faros y los rieles", async () => {
  const p = await empieza(), H = 1120, pinta = mundo => {
    Object.assign(g(p), { mundo, marco: g(p).x + TRAMO / 2, cosas: [], premios: [] });
    p.juego.pintor.efectos.particulas.length = 0;
    cuadro(p);
    return p.pista.trazos.map(t => ({ ...t }));
  };
  const [parque, playa, nieve, ciudad] = [0, 1, 2, 3].map(pinta), [coche] = piezas(p, "coche"),
    { base, k } = p.juego.pintor;
  assert.ok(parque.length === playa.length && playa.length === nieve.length);
  const estrellas = ciudad.filter(t => t.color === "#dbe9ff");
  assert.ok(estrellas.length >= 60 && estrellas.every(t => t.y > -5 && t.y < base && t.ancho < .06 * k), "en el cielo");
  assert.ok(new Set(estrellas.map(t => t.alfa.toFixed(2))).size > 10, "titilan");
  const de = lista => lista.map(t => t.color === "#dbe9ff" ? "" : JSON.stringify([t.x, t.y, t.ancho, t.alto]
    .map(Math.round))), deDia = new Set(de(parque));
  const faros = ciudad.filter(t => t.x > coche.x + coche.ancho * .7 && t.ancho > 3 * k && t.y > base - 2 * k);
  assert.equal(faros.length, 1);
  assert.ok(faros[0].x < coche.x + coche.ancho + 2, "salen de la trompa y alumbran hacia adelante");
  const rieles = ciudad.filter((t, i) => !deDia.has(de(ciudad)[i]) && t.ancho >= 2000 && t.alto < 2 * k);
  assert.equal(rieles.length, 2);
  assert.ok(rieles.every(t => t.y > base - 2 * k && t.y + t.alto < H + k), "a la altura del camino");
});

test("cada mundo se corta justo en el marco, y el marco no aparece ni desaparece de golpe", async () => {
  for (const [ancho, alto] of PANTALLAS){
    const p = await empieza({ ancho, alto }), W = ancho * 2, x = d => d.x, vistos = [];
    Object.assign(g(p), { cosas: [], premios: [], siembra: Infinity, marco: g(p).x + 22 });
    for (let i = 0; i < 400 && vistos.at(-1) !== null; i++){
      cuadro(p);
      const marco = piezas(p, "marco0")[0] ?? null;
      if (!marco){
        if (vistos.length) vistos.push(null);
        continue;
      }
      vistos.push(marco);
      const { k, camara } = p.juego.pintor, corte = (g(p).marco - (g(p).mundo ? TRAMO : 0) - camara) * k;
      for (const { nombre, recorte } of capas(p)){
        const orilla = nombre.startsWith("parque") ? recorte.x + recorte.ancho : recorte.x;
        assert.ok(Math.abs(orilla - Math.min(W, Math.max(0, corte))) <= 1, `${nombre}: ${orilla} y ${corte}`);
      }
    }
    assert.equal(vistos.pop(), null, "ya pasó");
    assert.ok(vistos.length > 60);
    assert.ok(vistos[0].x >= W && x(vistos.at(-1)) + vistos.at(-1).ancho <= 0, `en ${ancho}×${alto}`);
  }
});

test("el sol y las nubes van en el cielo, sin salirse, en cualquier pantalla", async () => {
  for (const [ancho, alto] of PANTALLAS){
    const p = await empieza({ ancho, alto });
    for (let mundo = 0; mundo < 4; mundo++){
      Object.assign(g(p), { mundo, marco: g(p).x + TRAMO / 2, cosas: [], premios: [] });
      cuadro(p);
      const { k, base } = p.juego.pintor, redondos = p.pista.trazos.filter(t =>
        Math.abs(t.ancho - t.alto) < 1e-6 && t.ancho > .7 * k && t.ancho < 2 * k && typeof t.color === "string");
      assert.equal(redondos.length, 1, "un solo sol, o luna");
      const [sol] = redondos;
      assert.ok(sol.x > 0 && sol.x + sol.ancho < ancho * 2 && sol.y > 0 && sol.y + sol.alto < base - k);
      const nubes = p.pista.pintado.filter(d => !d.de && origen(d.imagen).includes("hoja"));
      assert.equal(nubes.length, 4);
      assert.ok(nubes.every(n => n.y > 0 && n.y + n.alto < base), "ninguna baja al camino");
    }
  }
});

test("las hojas, la nieve y las sombras quedan por detrás de lo que se esquiva", async () => {
  const p = await empieza(), H = { cono: .62, coche: 1.5 };
  for (let mundo = 0; mundo < 4; mundo++){
    Object.assign(g(p), { mundo, marco: g(p).x + TRAMO / 2, premios: [], turbo: 0 });
    p.juego.pintor.efectos.particulas.length = 0;
    pon(p, "cono");
    cuadro(p);
    const { k, base } = p.juego.pintor, [cono] = piezas(p, "cono"), [coche] = piezas(p, "coche");
    const antes = p.pista.trazos.filter(t => t.turno < cono.turno);
    assert.ok(antes.filter(t => t.ancho < .3 * k && t.alto < .3 * k).length >= 34, "lo que vuela");
    for (const [cosa, nombre] of [[cono, "cono"], [coche, "coche"]]){
      const centro = cosa.x + cosa.ancho / 2, sombra = p.pista.trazos.find(t => t.turno < cosa.turno
        && t.ancho > 3 * t.alto && Math.abs(t.ancho - 2 * H[nombre] * k) < 2 && Math.abs(t.y + t.alto / 2 - base) < .1 * k);
      assert.ok(sombra && Math.abs(sombra.x + sombra.ancho / 2 - centro) < .1 * k, `la sombra de ${nombre}`);
    }
    const encima = p.pista.trazos.filter(t => t.turno > cono.turno && t.turno < coche.turno && t.ancho < .3 * k);
    assert.equal(encima.length, 0, "nada estorba");
  }
});

test("la sombra del coche se queda en el camino y se achica cuando Benny sube", async () => {
  const p = await empieza(), { k, base } = p.juego.pintor, sombra = () => {
    solo(p, 16);
    cuadro(p);
    const [coche] = piezas(p, "coche"), centro = coche.x + coche.ancho / 2;
    return p.pista.trazos.filter(t => t.ancho > 5 * t.alto && t.ancho < 4 * k && Math.abs(t.y + t.alto / 2 - base) < .1 * k
      && Math.abs(t.x + t.ancho / 2 - centro) < .3 * k)[0]?.ancho;
  };
  const abajo = sombra();
  toca(p);
  const L = Array.from({ length: 12 }, sombra);
  assert.ok(L.every((w, i) => w < (L[i - 1] ?? abajo)), L.join());
});

test("las llantas ruedan sin patinar: giran justo lo que avanza el coche", async () => {
  const p = await empieza(), { pintor, partida } = p.juego, { base, k } = pintor, PASO = .01;
  let vueltas = 0, antes = null, radio;
  for (let x = 100; x < 104; x += PASO){
    p.pista.pintado.length = 0;
    pintor.pinta({ estado: "corre", vista: { ...partida.vista, x, y: 0, piso: true, cosas: [], premios: [] } }, 0);
    const n = [0, 1, 2, 3, 4, 5].find(n => piezas(p, "rueda" + n).some(d => d.alfa === 1)),
      [llanta] = piezas(p, "rueda" + n);
    radio ??= (base - llanta.y - llanta.alto / 2) / k;
    if (antes !== null) vueltas += (n - antes + 9) % 6 - 3;
    antes = n;
  }
  // los 6 dibujos son un quinto de vuelta y van como las manecillas del reloj: así rueda lo que va a la derecha
  const giro = vueltas / 6 * (2 * Math.PI / 5);
  assert.ok(Math.abs(giro - 4 / radio) < .5, `giró ${giro} y debía ${4 / radio}`);
});

test("las rayas de velocidad pasan hacia atrás con turbo y hacia adelante cuando el tiempo regresa", async () => {
  const p = await empieza(), rayas = () => {
    cuadro(p);
    const [coche] = piezas(p, "coche");
    return p.pista.trazos.filter(t => t.turno > coche.turno && t.color === "#ffffff").map(t => t.x);
  };
  const corren = () => {
    const antes = rayas(), luego = rayas();
    assert.equal(antes.length, 16);
    return luego.filter((x, i) => x > antes[i]).length;
  };
  g(p).cosas = [];
  assert.equal(rayas().length, 0, "corriendo normal no hay");
  g(p).turbo = 5;
  assert.ok(corren() <= 2, "con turbo, a la izquierda");
  Object.assign(g(p), { turbo: 0, replays: 1 });
  pon(p, "valla");
  hasta(p, "regresa");
  assert.ok(corren() >= 14, "al regresar, a la derecha");
});

test("corriendo, el paisaje se pinta a su tamaño exacto; al esperar y al perder, la cámara se acerca", async () => {
  const p = await abre(), acerca = () => {
    cuadro(p);
    return capas(p)[0].ancho / capas(p)[0].imagen.width;
  };
  p.avanzar(500);
  assert.ok(acerca() > 1.1);
  toca(p);
  suelta(p);
  solo(p, 2600);
  assert.equal(acerca(), 1, "nítido");
  assert.ok(capas(p).every(d => Number.isInteger(d.x) && Number.isInteger(d.y)), "y sin medios pixeles");
  g(p).replays = 0;
  pon(p, "valla");
  hasta(p, "golpe");
  p.avanzar(300);
  assert.ok(acerca() > 1.05);
});

test("mientras dura la gracia el coche parpadea, y luego se queda firme", async () => {
  const p = await empieza(), alfas = () => {
    const L = [];
    for (let i = 0; i < 40; i++){
      g(p).cosas = [];
      cuadro(p);
      L.push(piezas(p, "coche")[0].alfa);
    }
    return L;
  };
  g(p).gracia = 1;
  const L = alfas(), tenue = L.filter(a => a < 1).length;
  assert.ok(tenue > 8 && tenue < 30 && Math.min(...L) > .4, `${tenue} de 40`);
  g(p).gracia = 0;
  assert.ok(alfas().every(a => a === 1));
});

test("los huesos y la pelota giran, la paloma aletea, y las chispas se ven donde van", async () => {
  const p = await empieza(), vistos = new Set(), { efectos } = p.juego.pintor;
  for (let i = 0; i < 60; i++){
    Object.assign(g(p), { cosas: [{ tipo: "paloma", x: g(p).x + 6, y: 3, vx: 0 }], premios: [
      { tipo: "hueso", x: g(p).x + 5, y: 1 }, { tipo: "pelota", x: g(p).x + 7, y: 1 }] });
    cuadro(p);
    for (const n of Object.keys(HOJA)) if (piezas(p, n).length) vistos.add(n);
  }
  for (const [n, cuantos] of [["paloma", 6], ["hueso", 7], ["pelota", 6]])
    assert.ok([...vistos].filter(v => v.startsWith(n)).length >= cuantos, n);
  solo(p, 1500);
  efectos.avisa("record", p.juego.partida);
  cuadro(p);
  const { k, base, camara } = p.juego.pintor;
  assert.ok(efectos.particulas.length > 20);
  for (const q of efectos.particulas){
    const x = (q.x - camara) * k, y = base - q.y * k;
    assert.ok(p.pista.trazos.some(t => t.color === q.color && Math.abs(t.x + t.ancho / 2 - x) < 1
      && Math.abs(t.y + t.alto / 2 - y) < 1 && t.alfa > .8), "una chispa en su lugar");
  }
});

test("si las imágenes de un mundo no llegan, se sigue en el anterior", async () => {
  const p = await empieza({ sinImagen: /nieve-medio/ }), ve = mundo => {
    g(p).mundo = mundo;
    g(p).marco = g(p).x + TRAMO / 2;
    g(p).cosas = [];
    cuadro(p);
    return [...new Set(capas(p).map(d => d.nombre.split("-")[0]))].join();
  };
  assert.deepEqual([0, 1, 2, 3].map(ve), ["parque", "playa", "playa", "ciudad"]);
});

test("el lienzo tiene los pixeles de la pantalla, y al girar el celular la partida sigue", async () => {
  const p = await empieza({ ancho: 390, alto: 560 }), lienzo = p.uno("#juego canvas");
  assert.deepEqual([lienzo.width, lienzo.height], [780, 1120]);
  p.mide(p.id("juego"), 844, 340);
  assert.deepEqual([lienzo.width, lienzo.height], [1688, 680]);
  assert.ok(capas(p).length);
  p.avanzar(300);
  assert.equal(estado(p), "corre");
  for (const [w, h] of [[0, 0], [390, 0], [0, 560]]) p.mide(p.id("juego"), w, h);
  assert.equal(lienzo.width, 1688, "una caja escondida no cuenta");
  const { tiempo } = p.juego.pintor.efectos;
  globalThis.devicePixelRatio = 3;
  p.mide(p.id("juego"), 390, 560);
  assert.equal(lienzo.width, 780, "a más de 2 ya no se nota, solo pesa");
  assert.equal(p.juego.pintor.efectos.tiempo, tiempo, "acomodarse no adelanta nada");
});

test("a quien pide menos movimiento no se le sacude la cámara", async () => {
  for (const reducido of [false, true]){
    const p = await empieza({ reducido });
    g(p).replays = 0;
    pon(p, "valla");
    hasta(p, "golpe");
    let sacude = 0;
    for (let i = 0; i < 20; i++){
      p.avanzar(16);
      sacude = Math.max(sacude, ...p.juego.pintor.efectos.camara.map(Math.abs));
    }
    assert.equal(sacude > .01, !reducido);
  }
});

test("el polvo y las chispas se acaban solos, y el coche se asienta después de caer", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor;
  for (let i = 0; i < 30; i++) efectos.avisa("record", p.juego.partida);
  assert.ok(efectos.particulas.length > 20 && efectos.particulas.length <= 160, "con tope, para que no se trabe");
  toca(p);
  suelta(p);
  p.avanzar(80);
  assert.ok(Math.abs(efectos.pose.giro) > .02, "al subir levanta la trompa");
  solo(p, 2400);
  assert.equal(efectos.particulas.length, 0);
  const { giro, sx, sy, dx, dy } = efectos.pose;
  assert.ok(Math.abs(giro) < .001 && Math.abs(sx - sy) < .002 && !dx && !dy);
});

test("al saltar, el coche se estira y Benny se hunde; al caer se aplasta; pronto queda como estaba", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor, limpio = ms => {
    solo(p, ms);
    return efectos.pose;
  }, quieto = limpio(1500);
  toca(p);
  const sube = limpio(64);
  assert.ok(sube.sy > quieto.sy + .01 && sube.sx < quieto.sx - .005, "se estira");
  assert.ok(sube.asoma < -.01 && sube.ladea < -.005, "Benny se hunde y se echa para atrás");
  while (g(p).vy > 0) limpio(16);
  assert.ok(limpio(200).asoma > .01, "al bajar se despega del asiento");
  assert.ok(efectos.pose.giro < -.02, "y la trompa apunta abajo");
  while (!g(p).piso) limpio(16);
  const cae = limpio(48);
  assert.ok(cae.sy < quieto.sy - .01 && cae.sx > quieto.sx + .005, "se aplasta");
  const luego = limpio(1500);
  for (const que of ["sx", "sy", "giro", "asoma", "ladea", "infla"])
    assert.ok(Math.abs(luego[que] - quieto[que]) < .004, `${que}: ${luego[que]} y ${quieto[que]}`);
});

test("al chocar, el coche brinca hacia atrás y cae, y la cámara deja de moverse en medio segundo", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor, L = [];
  g(p).replays = 0;
  pon(p, "valla");
  hasta(p, "golpe");
  assert.ok(Math.abs(efectos.pose.dx) < .1);
  for (let t = 0; t < 560; t += 16){ p.avanzar(16); L.push({ ...efectos.pose, camara: efectos.camara }); }
  assert.ok(L.every((q, i) => !i || q.dx <= L[i - 1].dx), "siempre hacia atrás");
  assert.ok(L.at(-1).dx < -.5 && L.at(-1).dx > -.6);
  assert.ok(Math.max(...L.map(q => q.dy)) > .45 && L.every(q => q.dy > -1e-9 && q.dy < .55));
  assert.ok(Math.max(...L.map(q => q.giro)) > .12, "levanta la trompa");
  assert.ok(Math.abs(L.at(-1).dy) < 1e-9);
  for (const eje of [0, 1]) assert.ok(L.slice(0, 6).some(q => Math.abs(q.camara[eje]) > .02), "la cámara se sacude");
  assert.equal(L.at(-1).camara[2], 0);
});

test("con la pelota, Benny crece un momento mientras se pone los lentes", async () => {
  const p = await empieza(), { efectos } = p.juego.pintor, L = [];
  efectos.avisa("pelota", p.juego.partida);
  solo(p, 640, () => L.push(efectos.pose.infla));
  assert.ok(Math.max(...L) > 1.2 && Math.min(...L) > .999);
  assert.ok(Math.abs(L.at(-1) - 1) < 1e-9);
});

test("el polvo sale de las llantas y las chispas de donde tocó, y todo se acaba en un segundo", async () => {
  const { efectos } = (await abre()).juego.pintor, vista = { x: 100, y: 0, v: 12, piso: true };
  const partida = { g: vista, vista };
  const paso = (seg, hz = 60) => { for (let i = 0; i < seg * hz; i++) efectos.paso(1 / hz, partida); };
  for (const [aviso, desde, hastaX] of [["salto", -2.2, -.2], ["empieza", -2, 0], ["cae", -1, 1], ["rebote", 0, 0],
    ["pelota", 0, 0], ["carga", 0, 0], ["record", 0, 0], ["hueso", .5, 1.4], ["mundo", .2, 1], ["empuja", 1, 1.6],
    ["golpe", 1, 1.6]]){
    efectos.particulas.length = 0;
    efectos.avisa(aviso, partida);
    const L = efectos.particulas, antes = L.map(q => ({ ...q }));
    assert.ok(L.length >= 5, aviso);
    for (const { x, y } of L)
      assert.ok(x >= 100 + desde && x <= 100 + hastaX && y >= 0 && y < 3, `${aviso}: ${x}, ${y}`);
    paso(.1);
    assert.ok(L.some((q, i) => q.y > antes[i].y), `${aviso}: algo sube`);
    assert.ok(L.every((q, i) => Math.abs(q.x - antes[i].x) < 2 && Math.abs(q.y - antes[i].y) < 1), aviso);
    assert.ok(L.every((q, i) => q.vy < antes[i].vy), `${aviso}: el peso las baja`);
    paso(.95);
    assert.equal(efectos.particulas.length, 0, aviso);
  }
  efectos.avisa("record", partida);
  efectos.avisa("regresa", partida);
  assert.equal(efectos.particulas.length, 0, "al regresar el tiempo no queda nada volando");
  const estira = hz => {
    paso(3);
    efectos.avisa("salto", partida);
    paso(.1, hz);
    return efectos.pose.sy;
  };
  assert.ok(Math.abs(estira(60) - estira(144)) < .004, "se ve igual a 60 y a 144 Hz");
});

/* ---------- lo que se oye ---------- */
const silencio = (notas, desde, a) => Math.max(...[desde,
  ...notas.map(n => n.t).filter(t => t > desde && t < a).sort((x, y) => x - y),
  a].map((t, i, L) => i ? t - L[i - 1] : 0));

test("nada suena antes del primer toque; después la canción no se corta, y en pausa y al perder se calla", async () => {
  const p = await abre();
  p.avanzar(2000);
  assert.equal(p.notas.length, 0);
  toca(p);
  suelta(p);
  solo(p, 8000);
  assert.ok(silencio(p.notas, 2.1, 9.9) < .35);
  p.tecla("KeyP");
  p.avanzar(300);
  const { length } = p.notas;
  p.avanzar(3000);
  assert.equal(p.notas.length, length);
  p.tecla("KeyP");
  p.avanzar(500);
  assert.ok(p.notas.length > length);
  g(p).replays = 0;
  pon(p, "cono");
  hasta(p, "fin");
  p.avanzar(1000);
  const fin = p.notas.length;
  p.avanzar(3000);
  assert.equal(p.notas.length, fin);
});

test("M y el botón callan todo, se recuerda, y el botón dice cómo está", async () => {
  const almacen = new Map(), p = await empieza({ almacen }), boton = p.uno("[data-j=suena]"),
    volumen = () => p.juego.sonido.salida.gain.value;
  assert.equal(boton.getAttribute("aria-pressed"), "true");
  assert.equal(volumen(), 1);
  p.tecla("KeyM");
  assert.equal(volumen(), 0);
  assert.equal(boton.getAttribute("aria-pressed"), "false");
  const otra = await empieza({ almacen });
  assert.equal(otra.uno("[data-j=suena]").getAttribute("aria-pressed"), "false");
  assert.equal(otra.juego.sonido.salida.gain.value, 0);
  otra.clic("[data-j=suena]");
  assert.equal(otra.juego.sonido.salida.gain.value, 1);
  assert.equal(almacen.get("benny_sonido"), "si");
});

test("la canción cambia de tono con el mundo, y una partida nueva empieza en el suyo", async () => {
  const p = await empieza(), primeras = () => {
    const n = p.notas.length;
    p.tecla("KeyR");
    return p.notas.slice(n, n + 12).map(n => Math.round(n.f));
  }, parque = primeras();
  p.avanzar(500);
  g(p).cosas = [];
  g(p).marco = g(p).x + .1;
  p.avanzar(300);
  assert.equal(g(p).mundo, 1);
  assert.notEqual(p.juego.sonido.mundo, 0);
  assert.deepEqual(primeras(), parque);
});

test("los huesos seguidos van subiendo de nota y, si pasa un rato, empiezan otra vez", async () => {
  const p = await empieza(), { sonido, partida } = p.juego, hueso = ms => {
    p.avanzar(ms);
    const n = p.notas.length;
    sonido.avisa("hueso", partida);
    return p.notas[n].f;
  };
  p.tecla("KeyP");
  const L = Array(12).fill(300).map(hueso);
  assert.deepEqual(L, L.toSorted((a, b) => a - b));
  assert.equal(new Set(L).size, 8);
  assert.equal(hueso(2000), L[0]);
});

test("si una llamada interrumpe el sonido, vuelve al tocar la pantalla o al quitar la pausa", async () => {
  for (const vuelve of [p => toca(p), p => { p.clic("[data-j=para]"); p.clic("[data-j=para]"); }]){
    const p = await empieza();
    assert.equal(p.contextos.length, 1);
    p.contextos[0].state = "interrupted";
    vuelve(p);
    assert.equal(p.contextos[0].state, "running");
  }
});

test("si el navegador no trae sonido, o no lo deja empezar, se juega igual", async () => {
  const p = await empieza({ sinSonido: true });
  assert.ok(cima(p) === 0 && p.tecla("Space").detenido);
  assert.ok(cima(p) > 1, "salta");
  p.clic("[data-j=suena]");
  assert.equal(p.uno("[data-j=suena]").getAttribute("aria-pressed"), "false");
  p.clic("[data-j=para]");
  p.avanzar(50);
  assert.equal(estado(p), "pausa");
  p.clic("[data-j=seguir]");
  g(p).replays = 1;
  pon(p, "cono");
  hasta(p, "regresa");
  hasta(p, "corre");
  assert.equal(p.notas.length, 0);

  const q = await empieza();
  Object.assign(q.contextos[0], { state: "suspended", resume: () => Promise.reject(new Error("no se pudo")) });
  toca(q);
  await q.respira();
  assert.ok(cima(q) > 1);
});

/* Toca cada aviso en cada mundo y devuelve sus notas. */
const AVISOS = ["empieza", "salto", "cae", "hueso", "pelota", "turbo-fin", "empuja", "rebote", "cien", "carga", "mundo",
  "record", "golpe", "regresa", "sigue", "fin"];
const orquesta = async () => {
  const p = await empieza(), { sonido, partida } = p.juego, L = [];
  p.tecla("KeyP");
  p.avanzar(300);
  for (const aviso of AVISOS) for (let mundo = 0; mundo < 4; mundo++){
    const n = p.notas.length;
    sonido.avisa(aviso, { vista: { ...partida.vista, mundo } });
    L.push({ aviso, mundo, notas: p.notas.slice(n) });
  }
  return L;
};
test("cada aviso del juego tiene su sonido, y ninguno pide algo que el navegador rechace", async () => {
  for (const { aviso, notas } of await orquesta()) assert.ok(notas.length, aviso);
});

test("ninguna nota truena: todas empiezan y terminan en silencio, y ninguna satura", async () => {
  for (const { aviso, notas } of await orquesta()) for (const n of notas){
    let q = n.nodo;
    while (q.tipo !== "Gain") q = q.hacia;
    const { pasos } = q.gain, [[v0, t0]] = pasos, [v1, t1] = pasos.at(-1), alto = Math.max(...pasos.map(([v]) => v));
    assert.deepEqual([v0, t0], [0, n.t], aviso);
    assert.ok(v1 < .001 && t1 > n.t + .02 && t1 <= n.fin, `${aviso}: termina en ${v1}`);
    assert.ok(alto > .004 && alto <= .5, `${aviso}: ${alto}`);
    assert.ok(pasos.every(([, t], i) => !i || t >= pasos[i - 1][1]), aviso);
  }
});

test("la canción y los efectos usan siempre la misma escala, así que combinan en los cuatro mundos", async () => {
  // cuántos medios tonos hay de la nota más baja de la escala a cada una
  const nota = f => 69 + 12 * Math.log2(f / 440), clase = n => (Math.round(n) % 12 + 12) % 12, tonicas = new Set();
  const p = await empieza(), afinadas = notas => notas.filter(n => n.tipo === "Oscillator"
    && n.nodo.frequency.pasos.length === 1).map(n => nota(n.f));
  for (const { aviso, mundo, notas } of await orquesta()) for (const n of afinadas(notas)){
    assert.ok(Math.abs(n - Math.round(n)) < 1e-6, `${aviso}: desafinada`);
    const tonica = [0, 5, 2, 9][mundo];
    tonicas.add(tonica);
    assert.ok([0, 2, 4, 5, 7, 9, 11].includes(clase(n - tonica)), `${aviso} en el mundo ${mundo}: ${n}`);
  }
  assert.equal(tonicas.size, 4);
  solo(p, 20800);
  const cancion = afinadas(p.notas);
  assert.ok(cancion.length > 300);
  for (const n of cancion) assert.ok([0, 2, 4, 5, 7, 9, 11].includes(clase(n)), `en la canción: ${n}`);
});

test("la canción lleva el ritmo, y al quitar la pausa sigue donde iba", async () => {
  const cancion = async pausa => {
    const p = await empieza(), { musica } = p.juego.sonido;
    solo(p, 3200);
    if (pausa){ p.tecla("KeyP"); p.avanzar(2000); p.tecla("KeyP"); }
    solo(p, 8000);
    return p.notas.filter(n => n.tipo === "Oscillator" && n.nodo.hacia.hacia === musica);
  };
  const corrida = await cancion(false), dieciseisavo = 60 / 108 / 4;
  for (const { t } of corrida){
    const pasos = (t - corrida[0].t) / dieciseisavo;
    assert.ok(Math.abs(pasos - Math.round(pasos)) < 1e-6, `fuera de tiempo: ${t}`);
  }
  const notas = L => L.slice(0, 200).map(n => Math.round(n.f * 100));
  assert.deepEqual(notas(await cancion(true)), notas(corrida));
});
