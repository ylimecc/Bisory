/* Pruebas de la portada: la ventana donde juega Benny, «Guardar replay» y las funciones que se prueban con la mano. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { abrir } = require("./navegador.js");
const { piezas } = require("./lienzo.js");
const { PAISAJES } = require("../docs/juego/hojas.js");

const modo = p => p.uno("#juego").dataset.modo, estado = p => p.uno("#juego").dataset.estado;
const barras = p => p.uno("#barras").children.map(b => b.style["--h"]);

test("la ventana juega sola, sin marcador, sin ruido y sin quitarle las teclas a la página", async () => {
  const p = await abrir("index.html"); p.avanzar(3000);
  assert.equal(modo(p), "solo");
  assert.equal(estado(p), "corre");
  assert.ok(!p.seVe(p.uno(".j-capa")));
  assert.ok(p.seVe(p.uno("#juega")) && p.seVe(p.uno(".mando")));
  p.uno("#juego").focus();
  assert.ok(!p.tecla("Space").detenido, "la barra espaciadora debe seguir bajando la página");
  p.uno("#juego").dispara("pointerdown", { button: 0, pointerId: 1 });
  assert.equal(p.notas.length, 0);
});

test("«Jugar» te da el control: aparece el marcador, se esconde la barra y la ventana queda a la vista", async () => {
  const p = await abrir("index.html");
  p.avanzar(3000);
  p.clic("#juega");
  p.avanzar(50);
  assert.equal(modo(p), "tuyo");
  assert.equal(estado(p), "corre");
  assert.ok(p.seVe(p.uno(".j-capa")));
  assert.ok(!p.seVe(p.uno(".mando")) && !p.seVe(p.uno("#juega")));
  assert.ok(p.activo === p.uno("#juego"), "el teclado manda al juego");
  assert.deepEqual([p.raiz.aLaVista.nodo.id, p.raiz.aLaVista.block], ["ventana", "center"]);
  assert.equal(p.brincos, 0, "solo se mueve para centrar la ventana");
  assert.ok(p.notas.length > 0);
  assert.equal(p.uno("[data-j=puntos]").textContent, "0");
  p.avanzar(1200);
  const antes = p.notas.length;
  assert.ok(p.tecla("Space").detenido);
  p.avanzar(20);
  assert.ok(p.notas.length > antes + 1, "con espacio, Benny salta");
});

test("la barra nunca tapa el camino; cuando alguien juega ya no está, y el camino baja", async () => {
  const p = await abrir("index.html", { ancho: 778, alto: 350, densidad: 3 }), caja = p.uno("#juego"), mando = p.uno(".mando");
  Object.assign(caja, { offsetHeight: 350 });
  Object.defineProperties(mando, { offsetHeight: { get: () => p.seVe(mando) ? 60 : 0 }, offsetTop: { value: 279 } });
  p.mide(caja, 778, 350);
  const pista = p.uno("#juego canvas").lienzo, camino = () => {   // a cuántos pixeles de la página va
    pista.pintado.length = 0;
    p.avanzar(16);
    return (piezas({ ...p, pista, juego: { pintor: { fino: 1 } } }, "suelo")[0].y - PAISAJES.otono.suelo.y) * 4 / 3;
  };
  const va = camino();
  assert.ok(va < 279 - 9 && va > 279 - 30, `justo arriba de la barra: va en ${va} y ella empieza en 279`);
  p.clic("#juega");
  assert.ok(camino() > 279, "baja a su lugar");
});

test("al girar el celular a media partida, la ventana queda otra vez a la vista; si nadie juega, nada se mueve", async () => {
  const p = await abrir("index.html"), gira = () => {
    p.raiz.aLaVista = null;
    p.ventana("(orientation:portrait)");
    return p.raiz.aLaVista?.nodo.id;
  };
  p.avanzar(500);
  assert.equal(gira(), undefined);
  p.clic("#juega");
  p.avanzar(500);
  assert.equal(gira(), "ventana");
});

test("«Dejar de jugar» regresa la demostración y calla la música", async () => {
  const p = await abrir("index.html");
  p.avanzar(500);
  p.clic("#pausa");
  p.clic("#juega");
  p.avanzar(2000);
  p.clic("[data-j=salir]");
  p.avanzar(500);
  const notas = p.notas.length;
  p.avanzar(4000);
  assert.equal(modo(p), "solo");
  assert.equal(estado(p), "corre");
  assert.ok(p.seVe(p.uno(".mando")));
  assert.ok(p.activo === p.uno("#juega"), "el teclado regresa al botón");
  assert.equal(p.uno("#pausa").getAttribute("aria-pressed"), "false", "aunque la hubieran pausado antes de jugar");
  assert.equal(p.notas.length, notas);
  assert.equal(p.brincos, 0);
});

test("la pausa de la demostración la detiene, junto con el último minuto, y la reanuda", async () => {
  const p = await abrir("index.html"), boton = p.uno("#pausa");
  p.avanzar(3000);
  assert.equal(boton.getAttribute("aria-pressed"), "false");
  p.clic(boton);
  assert.equal(boton.getAttribute("aria-pressed"), "true");
  p.avanzar(50);
  assert.equal(estado(p), "pausa");
  const quietas = barras(p);
  p.avanzar(5000);
  assert.deepEqual(barras(p), quietas);
  p.clic(boton);
  p.avanzar(5000);
  assert.equal(boton.getAttribute("aria-pressed"), "false");
  assert.equal(estado(p), "corre");
  assert.notDeepEqual(barras(p), quietas);
  assert.equal(p.contextos.length, 0, "la demostración no toca el sonido");
});

test("a quien pide menos movimiento, la demostración lo espera en pausa y con el cuadro ya pintado", async () => {
  const p = await abrir("index.html", { reducido: true }); p.avanzar(500);
  assert.equal(p.uno("#pausa").getAttribute("aria-pressed"), "true");
  assert.equal(estado(p), "pausa");
  assert.ok(p.uno("#juego canvas").lienzo.pintado.length > 20);
  p.clic("#pausa");
  p.avanzar(100);
  assert.equal(estado(p), "corre");
  p.clic("#guarda");
  await p.respira();
  assert.ok(p.uno("#aviso").classList.contains("abierto"));
  assert.equal(p.todos("*").flatMap(n => n.animaciones).length, 0);
});

test("el último minuto son 60 barras: cada segundo entra una por la derecha y sale la más vieja", async () => {
  const p = await abrir("index.html"), antes = barras(p);
  assert.equal(antes.length, 60);
  assert.ok(p.uno("#barras").children.every((b, n) => b.style["--n"] === n), "se prenden en orden");
  for (const h of antes) assert.ok(h >= 20 && h <= 100, h);
  p.avanzar(1008);
  assert.deepEqual(barras(p).slice(0, 59), antes.slice(1));
  p.avanzar(59000);
  const nuevas = barras(p);
  for (const h of nuevas) assert.ok(h >= 20 && h <= 100, h);
  assert.ok(Math.max(...nuevas) > Math.min(...nuevas) + 20, "las barras suben cuando pasa algo en el juego");
  assert.equal(Math.min(...nuevas.slice(-20)), 24, "y vuelven a bajar cuando no pasa nada");
});

test("«Guardar replay» avisa en el idioma de la página, enseña el cuadro que guardó y se va solo", async () => {
  for (const [navegador, dice] of [["es-MX", "Replay guardado (60 s)"], ["en-US", "Replay saved (60 s)"]]){
    const p = await abrir("index.html", { navegador }), aviso = p.uno("#aviso"),
      abierto = () => aviso.classList.contains("abierto");
    p.avanzar(1000);
    assert.ok(!abierto());
    assert.equal(p.uno("#voz").textContent, "");
    p.clic("#guarda");
    assert.ok(abierto() && p.uno("#ventana").classList.contains("guardando"));
    assert.equal(p.uno("#voz").textContent, dice);
    assert.equal(p.uno("#voz").getAttribute("role"), "status");
    assert.equal(p.texto(aviso).trim(), dice);
    const [foto] = p.uno("#avisoFoto").lienzo.pintado;
    assert.ok(foto.imagen === p.uno("#juego canvas"), "la foto es de lo que se está viendo");
    assert.ok(foto.de[2] / foto.de[3] > 1.76 && foto.de[2] / foto.de[3] < 1.79,
      "el cuadro se recorta, no se aplasta");
    await p.respira();
    assert.equal(p.todos(".vuela").length, 0);
    assert.equal(p.uno("#avisoFoto").style.visibility, "");
    assert.ok(p.uno("#benny").children.every(n => n.animaciones.length === 1), "Benny brinca completo");
    p.avanzar(2000);
    p.clic("#guarda");
    p.avanzar(2000);
    assert.ok(abierto(), "el segundo clic vuelve a contar el tiempo");
    p.avanzar(1500);
    assert.ok(!abierto());
    assert.equal(p.uno("#voz").textContent, "");
  }
});

test("al guardar, el cuadro vuela hasta quedar justo en la foto del aviso, y el destello se apaga", async () => {
  for (const [ancho, alto] of [[1200, 675], [350, 440], [1200, 300]]){
    const p = await abrir("index.html", { ancho, alto }), foto = p.uno("#avisoFoto");
    Object.assign(p.uno(".pantalla"), { clientWidth: ancho, clientHeight: alto });
    // el aviso está centrado: su orilla izquierda queda a la mitad de su ancho
    Object.assign(p.uno("#aviso"), { offsetLeft: ancho / 2, offsetTop: 20, offsetWidth: 300 });
    Object.assign(foto, { offsetLeft: 9, offsetTop: 11, offsetWidth: 112, offsetHeight: 63 });
    p.avanzar(500);
    p.clic("#guarda");
    const vuela = p.uno(".vuela"), [{ cuadros }] = vuela.animaciones, lienzo = p.uno("#juego canvas");
    assert.equal(foto.style.visibility, "hidden", "la foto aparece cuando llega");
    assert.equal(cuadros[0].transform, "none");
    const [x, y, escala] = cuadros[1].transform.match(/-?[\d.]+(?=px|\))/g).map(Number);
    const casi = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} y ${b}`);
    casi(x + ancho * escala / 2, ancho / 2 - 150 + 9 + 56);
    casi(y + alto * escala / 2, 20 + 11 + 31.5);
    casi(Math.min(ancho * escala / 112, alto * escala / 63), 1);   // la tapa completa, sin pasarse
    casi(parseFloat(cuadros[1].borderRadius) * escala, 14);
    for (const n of [vuela, foto]){
      const [d] = n.lienzo.pintado, [dx, dy, dw, dh] = d.de;
      assert.ok(dx >= 0 && dx + dw <= lienzo.width + .01, "dentro del juego, a lo ancho");
      assert.ok(dy >= 0 && dy + dh <= lienzo.height + .01, "dentro del juego, a lo alto");
      assert.deepEqual([d.x, d.y, d.ancho, d.alto], [0, 0, n.width, n.height], "llena la foto");
      casi(dw / dh, n.width / n.height);
      casi(Math.max(dw / lienzo.width, dh / lienzo.height), 1);   // lo más que se puede del cuadro
    }
    assert.equal(p.uno("#destello").animaciones[0].cuadros.at(-1).opacity, 0);
  }
});

test("«Estilo retro»: la raya sigue al control", async () => {
  const p = await abrir("index.html"), retro = p.uno("#retro");
  assert.equal(retro.style["--corte"], "56%");
  p.uno("#corte").value = "20";
  p.uno("#corte").dispara("input");
  assert.equal(retro.style["--corte"], "20%");
});

test("«Siempre visible»: la chinche pasa la ventana adelante o atrás", async () => {
  const p = await abrir("index.html"), fijo = p.uno("#fijo"),
    atras = () => p.uno("#encimadas").classList.contains("atras");
  assert.ok(!atras());
  fijo.checked = false;
  fijo.dispara("change");
  assert.ok(atras());
  fijo.checked = true;
  fijo.dispara("change");
  assert.ok(!atras());
  // Firefox recuerda cómo la dejaste al recargar la página
  const otra = await abrir("index.html", { cambiar: html => html.replace(/(<input[^>]*id="fijo"[^>]*) checked/, "$1") });
  assert.equal(otra.uno("#fijo").checked, false);
  assert.ok(otra.uno("#encimadas").classList.contains("atras"));
});

test("arrastrar no selecciona el texto de la página: en Firefox, además, la página se iba sola", async () => {
  const p = await abrir("index.html"), seArrastran = p.todos("*").filter(n => n.oyentes.pointerdown);
  assert.ok(seArrastran.includes(p.id("flota")) && seArrastran.includes(p.id("juego")));
  for (const n of seArrastran) for (const prop of ["user-select", "-webkit-user-select"])
    assert.equal(p.estilo(n, prop), "none", `${prop} en #${n.id}`);
});

test("«Ventana mini»: sigue al dedo y se acomoda en la esquina más cercana; un empujoncito la manda al otro lado", async () => {
  const p = await abrir("index.html"), flota = p.uno("#flota"), mesa = flota.padre, texto = mesa.querySelector("p");
  Object.assign(mesa, { clientWidth: 400 });
  Object.assign(flota, { offsetWidth: 220, offsetTop: 300 });
  Object.assign(texto, { offsetTop: 80, offsetHeight: 50 });
  let reloj = 0;
  const dedo = (tipo, x, y, dt = 400, buttons = tipo === "pointerup" ? 0 : 1) => flota.dispara(tipo,
    { pointerId: 1, clientX: x, clientY: y, buttons, timeStamp: reloj += dt }), lugar = () => flota.style.translate;
  dedo("pointermove", 90, 90);
  dedo("pointerup", 90, 90);
  assert.equal(lugar(), undefined, "sin tocarla no se mueve");
  dedo("pointerdown", 300, 300);
  dedo("pointermove", 280, 290);
  assert.equal(lugar(), "-20px -10px");
  assert.equal(flota.dedo, 1, "aunque el dedo se salga de ella");
  assert.ok(flota.classList.contains("agarrada"));
  dedo("pointerup", 280, 290);
  assert.equal(lugar(), "0px 0px");
  assert.ok(!flota.classList.contains("agarrada"));
  dedo("pointermove", 200, 200);
  assert.equal(lugar(), "0px 0px", "ya suelta, no sigue a nadie");
  dedo("pointerdown", 300, 300);
  dedo("pointermove", 190, 200);
  dedo("pointermove", 190, 200, 0);   // hay celulares que mandan dos en el mismo instante
  dedo("pointerup", 190, 200);
  assert.equal(lugar(), "-140px -152px", "arriba a la izquierda, debajo del texto");
  p.ventana("resize");
  assert.equal(lugar(), "0px 0px", "si cambia la pantalla, vuelve a su esquina");
  dedo("pointerdown", 300, 300);
  dedo("pointermove", 190, 200);
  dedo("pointerup", 190, 200);
  dedo("pointerdown", 100, 100);
  dedo("pointermove", 140, 102, 40);
  assert.equal(lugar(), "-100px -150px", "al agarrarla otra vez no brinca");
  dedo("pointercancel", 140, 102);
  assert.equal(lugar(), "0px -152px", "con impulso a la derecha");
  dedo("pointerdown", 100, 100);
  dedo("pointermove", 100, 130, 40);
  dedo("pointerup", 100, 130);
  assert.equal(lugar(), "0px 0px", "con impulso hacia abajo");
  texto.offsetTop = 230;
  dedo("pointerdown", 100, 100);
  dedo("pointermove", 90, 100);
  dedo("pointermove", 10, 10, 400, 0);
  assert.equal(lugar(), "0px 0px", "si la soltaron fuera del navegador, no se queda pegada al mouse");
  dedo("pointerdown", 300, 300);
  dedo("pointermove", 300, 100);
  dedo("pointerup", 300, 100);
  assert.equal(lugar(), "0px 0px", "si no cabe arriba del texto, se queda abajo");
});
