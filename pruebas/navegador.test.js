/* El navegador de mentira también se prueba: si una comparación falla, lo que se lee es lo que él diga de sus nodos. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { abrir, Nodo } = require("./navegador.js");

test("si una comparación falla con un nodo en la mano, el error lo nombra y no copia la página entera", async () => {
  const p = await abrir("index.html"), boton = p.uno("#juega"), juego = p.uno("#juego");
  p.clic(boton);
  p.avanzar(500);   // con el lienzo ya lleno de dibujos
  for (const compara of [assert.equal, assert.deepEqual])
    assert.throws(() => compara(boton, juego), e => /"?juega"?/.test(e.message) && e.message.length < 1500, compara.name);
});

test("dos nodos que se escriben igual no son el mismo", () => {
  const [uno, otro] = [0, 1].map(() => new Nodo("p", { class: "nota" }));
  assert.deepEqual(uno, uno);
  assert.notDeepEqual(uno, otro);
  otro.append("otra cosa");
  assert.notDeepEqual(uno, otro);
});
