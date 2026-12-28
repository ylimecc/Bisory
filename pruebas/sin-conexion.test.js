/* Pruebas de docs/sw.js: sin conexión, cualquier página enseña la 404 con el juego completo; con conexión, no estorba. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { DOCS, leer, abrir } = require("./navegador.js");

const SITIO = "https://ylimecc.github.io/Bisory/";
function instala({ cajones = new Map(), red = async () => "de la red" } = {}){
  const oyentes = {}, self = { location: SITIO + "sw.js", addEventListener: (t, f) => { oyentes[t] = f; }, skipWaiting: async () => { self.listo = true; }, clients: { claim: async () => { self.manda = true; } } };
  const abre = n => { if (!cajones.has(n)) cajones.set(n, new Map()); const c = cajones.get(n); return { addAll: async L => { for (const r of L) c.set(r.url, { copia: r.url, cache: r.cache }); } }; };
  const caches = { open: async n => abre(n), keys: async () => [...cajones.keys()], delete: async n => cajones.delete(n), match: async r => [...cajones.values()].map(c => c.get(r.url ?? r)).find(Boolean) };
  const pedido = class { constructor(url, o){ Object.assign(this, { url, ...o }); } };
  vm.runInNewContext(leer("sw.js"), { self, caches, fetch: red, Request: pedido, URL, Set, Promise });
  const manda = async tipo => { let espera; oyentes[tipo]({ waitUntil: p => { espera = p; } }); await espera; };
  const pide = async (url, { mode = "no-cors", method = "GET" } = {}) => { let r = "sin tocar"; oyentes.fetch({ request: { url: new URL(url, SITIO).href, mode, method }, respondWith: p => { r = p; } }); return r; };
  return { self, cajones, manda, pide };
}
const guardados = s => [...[...s.cajones.values()][0].keys()].map(u => u.slice(SITIO.length));

test("guarda la 404 y todo lo que usa: cada estilo, letra, módulo e imagen del juego", async () => {
  const s = instala(); await s.manda("install"); assert.ok(s.self.listo); const hay = guardados(s), usa = new Set(["404.html"]);
  const p = await abrir("404.html"); p.avanzar(50); await p.respira(); for (const u of [...p.abiertas, ...p.todos("*").filter(n => n.tag !== "a" && n.tag !== "base").flatMap(n => [n.href, n.src]).filter(Boolean)]) usa.add(u);
  for (const f of usa) if (/\.(css|js)$/.test(f)) for (const [, u] of leer(f).matchAll(f.endsWith("js") ? /^import .* from "([^"]+)"/gm : /url\("?([^")]+)/g)) usa.add(new URL(u, SITIO + f).href.slice(SITIO.length));
  assert.deepEqual(hay.toSorted(), [...usa].toSorted());
});

test("la versión cambia si cambia cualquiera de los archivos guardados", async () => {
  const s = instala(); await s.manda("install"); const huella = createHash("sha256");
  for (const f of guardados(s).toSorted()) huella.update(f + "\n").update(/\.(html|css|js)$/.test(f) ? leer(f) : fs.readFileSync(path.join(DOCS, f)));
  assert.equal([...s.cajones.keys()][0], "benny-" + huella.digest("hex").slice(0, 10), "cambió algo del juego: pon esta VERSION en docs/sw.js");
});

test("sin conexión, cualquier página enseña la 404 y sus archivos salen de la copia", async () => {
  const s = instala({ red: async () => { throw new TypeError("sin red"); } }); await s.manda("install");
  for (const url of ["./", "privacidad.html", "no/existe"]) assert.equal((await s.pide(url, { mode: "navigate" })).copia, SITIO + "404.html", url);
  assert.equal((await s.pide("juego/img/hoja.webp")).copia, SITIO + "juego/img/hoja.webp"); assert.equal(await s.pide("img/tira.webp"), "sin tocar", "lo que no se guardó, ni se toca");
});

test("con conexión todo llega de la red, y no se mete con lo que no es suyo", async () => {
  const s = instala(); await s.manda("install"); assert.equal(await s.pide("./", { mode: "navigate" }), "de la red"); assert.equal(await s.pide("base.css"), "de la red"); assert.equal(await s.pide("base.css", { method: "POST" }), "sin tocar"); assert.equal(await s.pide("https://otro.sitio/base.css"), "sin tocar");
});

test("al actualizarse borra solo las copias viejas de Benny: el origen lo comparten otras páginas", async () => {
  const cajones = new Map([["benny-offline", new Map()], ["benny-0000000000", new Map()], ["otro-proyecto", new Map()]]), s = instala({ cajones }); await s.manda("install"); await s.manda("activate");
  assert.equal(cajones.size, 2); assert.ok(cajones.has("otro-proyecto")); assert.ok(s.self.manda);
});
