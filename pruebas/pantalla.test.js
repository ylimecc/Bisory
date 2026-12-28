/* Pruebas de Benny Runner en pantalla: lo que se lee, lo que se oye y lo que contesta a teclas, clics y dedos.
   Las reglas y la sesión se prueban solas en juego.test.mjs y partida.test.mjs; lo que se dibuja, en dibujo.test.js. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { arma, abre, empieza, estado, g, leido, luces, toca, suelta, hasta, solo, pon, cima } = require("./jugar.js");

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
    p.suelta("KeyM");
    assert.equal(cima(p), largo, "soltar otra tecla no lo corta");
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
    assert.equal(p.uno("#juego canvas").getAttribute("aria-hidden"), "true", "el dibujo no se lee en voz alta");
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

test("el marcador solo escribe en la página lo que cambió", async () => {
  const p = await empieza({ almacen: new Map([["perrito_runner_best", "9000"]]) }),
    escrito = () => p.uno("[data-j=record]").children[0], antes = escrito();
  p.avanzar(160);
  assert.ok(escrito() === antes, "en cada cuadro sería un desperdicio");
  g(p).extra = 9000;
  p.avanzar(16);
  assert.ok(escrito() !== antes);
});

test("al perder dice con qué chocaste y tus puntos, y el consejo cambia en cada partida", async () => {
  const DICE = { hidrante: ["Te ganó un hidrante", "A hydrant got you"], calabazas: ["Te ganó una calabaza", "A pumpkin got you"],
    farol: ["Te ganó un farol", "A lantern got you"], brotes: ["Te ganó un bambú", "A bamboo shoot got you"],
    muneco: ["Te ganó un muñeco", "A snowman got you"], basura: ["Te ganó un bote", "A trash can got you"],
    paloma: ["Te ganó una paloma", "A pigeon got you"], petirrojo: ["Te ganó un petirrojo", "A robin got you"] };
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
    pon(p, "hidrante");
    hasta(p, "fin");
    return g(p).puntos;
  }, almacen = new Map([["perrito_runner_best", "40"]]);
  let p = await empieza({ almacen });
  assert.equal(leido(p, "[data-j=record]"), "Récord 40");
  const x = Math.floor(g(p).x);
  Object.assign(g(p), { x: x + .2, extra: 40 - x });
  p.avanzar(16);
  assert.equal(g(p).puntos, 40);
  assert.equal(leido(p, "[data-j=record]"), "Récord 40", "un empate no es récord nuevo");
  g(p).extra = 5000;
  p.avanzar(16);
  assert.equal(leido(p, "[data-j=record]"), "Nuevo récord");
  almacen.clear();
  toca(p);
  p.avanzar(300);
  assert.equal(almacen.size, 0, "se guarda al terminar, no a cada salto");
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
    "Bambú": g => { g.portal = g.x + .1; },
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
  const { marcador, partida } = p.juego, leidos = [];
  // al medir algo, el navegador se pone al día: si ahí no tenía «va», la animación empieza otra vez
  Object.defineProperty(letrero(), "offsetWidth", { get(){ leidos.push(seVe()); } });
  marcador.avisa("carga", partida);
  p.avanzar(1200);
  marcador.avisa("mundo", partida);
  assert.deepEqual(leidos, [false, false]);
  p.avanzar(1200);
  assert.ok(seVe(), "si llega otro, se queda su tiempo completo");
  p.avanzar(600);
  assert.ok(!seVe());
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
  const { gain } = p.juego.sonido.musica;
  assert.ok(gain.value > .2);
  p.tecla("KeyP");
  assert.equal(gain.value, 0, "lo que ya estaba sonando también se calla");
  p.avanzar(300);
  const { length } = p.notas;
  p.avanzar(3000);
  assert.equal(p.notas.length, length);
  p.tecla("KeyP");
  p.avanzar(500);
  assert.ok(p.notas.length > length);
  g(p).replays = 0;
  pon(p, "hidrante");
  hasta(p, "fin");
  p.avanzar(1000);
  const fin = p.notas.length;
  p.avanzar(3000);
  assert.equal(p.notas.length, fin);
  for (let i = 0; i < 3; i++) p.tecla("KeyR");
  p.avanzar(500);
  p.tecla("KeyP");
  p.avanzar(300);
  const pausa = p.notas.length;
  p.avanzar(3000);
  assert.equal(p.notas.length, pausa, "empezar varias veces no deja otra canción sonando");
  p.tecla("KeyP");
  p.tecla("KeyP");
  const [ultimo] = p.juego.sonido.musica.gain.pasos.toSorted(([, a], [, b]) => b - a);
  assert.equal(ultimo[0], 0, "ni pausar en cuanto empieza");
});

test("todo lo que suena llega a las bocinas, con eco, y pasa por el volumen: apagarlo calla todo", async () => {
  const p = await empieza(), { salida, musica } = p.juego.sonido, [{ destination }] = p.contextos;
  toca(p);
  solo(p, 2000);
  // los nodos por los que pasa; `cerrado`: el que no deja pasar
  const camino = (n, cerrado) => n === cerrado ? [] : [n, ...(n.salidas ?? []).flatMap(q => camino(q, cerrado))];
  assert.ok(p.notas.some(n => camino(n.nodo).includes(musica)) && p.notas.some(n => !camino(n.nodo).includes(musica)));
  for (const { nodo } of p.notas){
    assert.ok(camino(nodo).includes(destination));
    assert.ok(!camino(nodo, salida).includes(destination));
    const eco = camino(nodo).find(n => n.tipo === "Delay");
    assert.ok(eco.delayTime.value > .2 && camino(eco).includes(destination));
    assert.ok(camino(nodo, eco).includes(destination), "no solo su eco");
  }
});

test("al chocar, la canción se oye tapada; al regresar el tiempo o empezar otra vez, clara", async () => {
  const p = await empieza(), { frequency } = p.juego.sonido.tapa, choca = replays => {
    g(p).replays = replays;
    pon(p, "hidrante");
    hasta(p, "golpe");
    assert.ok(frequency.value < 500);
  };
  assert.ok(frequency.value > 5000);
  choca(1);
  hasta(p, "corre");
  assert.ok(frequency.value > 5000);
  choca(0);
  hasta(p, "fin");
  p.avanzar(1000);
  toca(p);
  assert.ok(frequency.value > 5000);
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
  const p = await empieza(), { musica } = p.juego.sonido, primeras = () => {
    const antes = p.notas.length;
    p.tecla("KeyR");
    p.avanzar(1000);
    return p.notas.slice(antes).filter(n => n.nodo.hacia.hacia === musica).slice(0, 12).map(n => Math.round(n.f));
  }, otono = primeras();
  assert.equal(otono.length, 12);
  g(p).cosas = [];
  g(p).portal = g(p).x + .1;
  p.avanzar(300);
  assert.equal(g(p).mundo, 1);
  assert.notEqual(p.juego.sonido.mundo, 0);
  assert.deepEqual(primeras(), otono);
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
  pon(p, "hidrante");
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
    L.push({ aviso, mundo, notas: p.notas.slice(n), ahora: p.contextos[0].currentTime });
  }
  return L;
};
test("cada aviso del juego tiene su sonido, suena pronto y ninguno pide algo que el navegador rechace", async () => {
  for (const { aviso, notas, ahora } of await orquesta()) {
    assert.ok(notas.length, aviso);
    assert.ok(Math.min(...notas.map(n => n.t)) < ahora + .12, `${aviso}: empieza en cuanto pasa`);
    assert.ok(Math.max(...notas.map(n => n.t)) < ahora + .8, `${aviso}: no se queda sonando después`);
  }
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
    assert.ok(n.fin < t1 + .1, `${aviso}: se apaga al terminar`);
    if (n.tipo !== "BufferSource") continue;
    assert.ok(n.nodo.buffer.getChannelData().some(v => v > .5), `${aviso}: el aire trae ruido`);
    assert.equal(n.nodo.hacia.frequency.pasos.length, 2, `${aviso}: y su filtro va de un tono a otro`);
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

test("la batería marca el compás, y la melodía avanza y da la vuelta", async () => {
  const p = await empieza(), { musica } = p.juego.sonido, paso = 60 / 108 / 4;
  solo(p, 36400);
  const salida = n => { let q = n.nodo; while (q.tipo !== "Gain") q = q.hacia; return q.hacia; };
  const L = p.notas.filter(n => salida(n) === musica), inicio = Math.min(...L.map(n => n.t));
  const golpes = es => [...new Set(L.filter(es).map(n => Math.round((n.t - inicio) / paso) % 16))].sort((a, b) => a - b);
  const filtro = tipo => n => n.tipo === "BufferSource" && n.nodo.hacia.type === tipo;
  assert.deepEqual(golpes(n => n.tipo === "Oscillator" && n.nodo.frequency.pasos.length > 1), [0, 8], "bombo");
  assert.deepEqual(golpes(filtro("bandpass")), [4, 12], "tarola");
  assert.deepEqual(golpes(filtro("highpass")), [0, 2, 4, 6, 8, 10, 12, 14], "platillo");
  assert.deepEqual(golpes(n => n.nodo.type === "triangle" && n.f < 200), [0, 6, 8, 14], "bajo");
  assert.deepEqual(golpes(n => n.nodo.hacia.gain.pasos?.some(([v]) => v === .045)), [2, 6, 10, 14], "acordes");
  const vuelta = v => L.filter(n => Math.floor(Math.round((n.t - inicio) / paso) / 128) === v && n.f).map(n => Math.round(n.f));
  assert.ok(new Set(vuelta(0)).size > 30, "no se queda en la misma nota");
  assert.deepEqual(vuelta(1), vuelta(0));
});

test("la canción lleva el ritmo, y al quitar la pausa sigue donde iba", async () => {
  const cancion = async pausa => {
    const p = await empieza(), { musica } = p.juego.sonido;
    solo(p, 3200);
    if (pausa){ p.tecla("KeyP"); p.avanzar(2000); p.tecla("KeyP"); }
    solo(p, 8000);
    assert.ok(p.notas.every(n => n.t >= n.pedida), "nada se pide tarde: sonaría todo de golpe");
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
