/* Pruebas de lo que comparten las cuatro páginas: idiomas, enlaces, textos, colores y créditos.
   Abren las páginas reales de docs/ en un navegador de mentira. Se corren con node --test desde la raíz del repo. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { DOCS, PAGINAS, leer, abrir } = require("./navegador.js");

const README = fs.readFileSync(path.join(DOCS, "../README.md"), "utf8");
// GitHub distingue mayúsculas; Windows no
const publicados = fs.readdirSync(DOCS, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f =>
  path.relative(DOCS, path.join(f.parentPath, f.name)).replaceAll("\\", "/")).filter(f => !f.endsWith(".DS_Store"));

/* ---------- idiomas ---------- */
test("el idioma es el que elegiste; si no, el del navegador, aunque bloquee el almacenamiento", async () => {
  const FRASES = {   // una frase de cada página en cada idioma
    "index.html": { es: "Tu consola", en: "Your console" },
    "privacidad.html": { es: "Política de privacidad", en: "Privacy policy" },
    "terminos.html": { es: "Términos de uso", en: "Terms of use" },
    "404.html": { es: "Esta página se fue", en: "This page ran off" },
  };
  const elegir = async navegador => {
    const almacen = new Map();
    (await abrir("index.html", { navegador, almacen })).clic("#idioma");
    return almacen;
  };
  for (const [caso, idioma, visita] of [
    ["eligió inglés en la portada", "en", { navegador: "es-MX", almacen: await elegir("es-MX") }],
    ["eligió español en la portada", "es", { navegador: "en-US", almacen: await elegir("en-US") }],
    ["no eligió, navegador en inglés", "en", { navegador: "en-US" }],
    ["no eligió, navegador en español", "es", { navegador: "es-MX" }],
    ["no eligió, navegador en francés", "es", { navegador: "fr-FR" }],
    ["almacenamiento bloqueado, navegador en inglés", "en", { navegador: "en-US", almacen: null }],
    ["almacenamiento bloqueado, navegador en español", "es", { navegador: "es-MX", almacen: null }],
  ]) for (const pagina of PAGINAS){
    const p = await abrir(pagina, visita), texto = p.texto(),
      seLee = ["es", "en"].filter(i => texto.includes(FRASES[pagina][i]));
    assert.deepEqual([p.idioma, ...seLee], [idioma, idioma], pagina + ": " + caso);
  }
});

test("el botón de idioma dice a cuál cambia, cambia el título y se acuerda de lo elegido", async () => {
  const TITULOS = { "index.html": [/tu consola/, /your console/], "privacidad.html": [/^Privacidad/, /privacy$/],
    "terminos.html": [/^Términos/, /terms of use$/], "404.html": [/corre/, /play/] };
  for (const pagina of PAGINAS){
    const revisa = (p, idioma) => {
      const en = +(idioma === "en");
      assert.equal(p.idioma, idioma, pagina);
      assert.match(p.titulo, TITULOS[pagina][en], pagina);
      assert.match(p.texto(p.uno("#idioma")), [/^EN, cambiar a inglés/, /^ES, switch to Spanish/][en], pagina);
    };
    const almacen = new Map();
    // cada vuelta es otra visita: empieza en lo que se eligió en la anterior
    for (const [idioma, otro] of [["es", "en"], ["en", "es"], ["es", "en"]]){
      const p = await abrir(pagina, { almacen });
      revisa(p, idioma);
      p.clic("#idioma");
      revisa(p, otro);
    }
    const p = await abrir(pagina, { almacen: null });
    p.clic("#idioma");
    revisa(p, "en");   // si el navegador no deja guardar, cambia de todos modos
  }
});

test("cada texto en español tiene al lado el suyo en inglés, con las mismas piezas", async () => {
  for (const pagina of PAGINAS){
    const p = await abrir(pagina), piezas = n => n.todos.map(h => h.tag).join(" ");
    let pares = 0;
    for (const es of p.todos("[lang=es]").filter(n => n.tag !== "html")){
      const hermanos = es.padre.children, en = hermanos[hermanos.indexOf(es) + 1];
      assert.ok(en?.lang === "en" && en.tag === es.tag && en.textContent.trim() && es.textContent.trim(),
        `${pagina}: sin inglés «${es.textContent.slice(0, 60)}»`);
      assert.equal(piezas(en), piezas(es), `${pagina}: «${es.textContent.slice(0, 60)}»`); pares++;
    }
    assert.equal(p.todos("[lang=en]").length, pares, pagina + ": hay inglés sin español");
    assert.ok(pares > 1, pagina);
  }
});

test("en inglés no queda nada en español, tampoco para un lector de pantalla", async () => {
  for (const pagina of PAGINAS){
    // entre comillas van los botones de la app, que está en español
    const p = await abrir(pagina, { navegador: "en-US" }), propio = p.texto().replace(/“[^”]*”/g, "");
    assert.doesNotMatch(propio, /[áéíóúñ¿¡«»]|\b(con|de|la|el|los|un|una|para|tu)\b/i, pagina);
    for (const n of p.todos("*"))
      for (const a of ["aria-label", "title", "alt", "placeholder"])
        assert.ok(["", "Bisory"].includes(n.atributos[a] ?? ""),
          `${pagina}: ${a}="${n.atributos[a]}" no cambia de idioma`);
  }
});

test("cada atajo que enseña la portada está en el aviso de privacidad, en los dos idiomas", async () => {
  for (const navegador of ["es-MX", "en-US"]){
    const teclas = async pagina => (await abrir(pagina, { navegador })).texto().replace(/\s/g,
      "").match(/((Ctrl|Shift)\+)?F\d+/g);
    const avisa = await teclas("privacidad.html"), ensena = [...new Set(await teclas("index.html"))];
    assert.ok(ensena.length >= 5, ensena.join());
    assert.deepEqual(ensena.filter(t => !avisa.includes(t)), [], navegador);
  }
});

/* ---------- se lee bien ---------- */
test("todo texto tiene contraste de 4.5 o más contra su fondo", async () => {
  const { reglas } = await abrir("index.html"),
    regla = s => Object.assign({}, ...reglas.filter(r => !r.medio && r.sel.includes(s)).map(r => r.d)),
    raiz = regla(":root");
  const colores = v => [...v.replace(/var\((--[\w-]+)\)/g,
    (_, n) => raiz[n]).matchAll(/#([\da-f]{6})/gi)].map(([, h]) =>
    [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
  const luz = c => c.map(x => x <= .04045 ? x / 12.92
    : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], .05);
  for (const [texto, fondo, minimo = 4.5] of [
    ["body", "body"], ["body", ".p"], ["body", ".marco"], ["h1", "body", 7], ["h1 em", "body"], ["a", "body"],
    ["kbd", "kbd"], ["code", "code"], [".cta", ".cta"], [".invita .cta", ".invita .cta"],
    [".invita .s", ".invita .cta"], [".invita h2", ".cierre"],
    [".guarda", ".guarda"], [".etiqueta", ".etiqueta"], [".escena>.etiqueta", ".escena>.etiqueta", 3],
    [".chat>span:last-child", ".chat>span:last-child"], [".teclas .r", ".teclas .r"], [".teclas .g", ".teclas .g"],
    [".teclas .f", ".teclas .f"], [".teclas .v", ".teclas kbd"],
  ]) for (const f of colores(regla(fondo).background)){
    const [t] = colores(regla(texto).color), [a, b] = [luz(t), luz(f)].sort((x, y) => y - x);
    assert.ok(a / b >= minimo, `${texto} sobre ${fondo}: ${(a / b).toFixed(2)}`);
  }
});

/* ---------- lo que no debe romperse al editar ---------- */
test("cada enlace, ancla, letra, imagen y módulo existe, y nada de lo publicado sobra", async () => {
  const SITIO = "https://ylimecc.github.io/Bisory/", vistos = new Set(["404.html"]), porVer = [...PAGINAS];
  const revisar = (url, base, donde) => {
    if (/^(https?|data):/.test(url)) return;
    const u = new URL(url, base), archivo = u.href.startsWith(SITIO)
      && (u.pathname.slice("/Bisory/".length) || "index.html");
    assert.ok(publicados.includes(archivo), `${donde}: no existe ${url}`);
    if (u.hash) assert.ok(leer(archivo).includes(`id="${u.hash.slice(1)}"`), `${donde}: no existe el ancla ${url}`);
    if (!vistos.has(archivo)){ vistos.add(archivo); if (/\.(css|js)$/.test(archivo)) porVer.push(archivo); }
  };
  for (const f of porVer){
    if (f.endsWith(".html")){
      const p = await abrir(f, { navegador: "en-US" });
      p.avanzar(20000);
      await p.respira();   // el juego pide sus mundos ya que empezó
      const urls = [...p.servicios, ...p.abiertas,
        ...p.todos("*").filter(n => n.tag !== "base").flatMap(n => [n.href, n.src])].filter(Boolean);
      // la 404 sale en cualquier ruta: sus enlaces cuelgan de <base>, la fija del HTML (sin JS)
      // y la que calcula el guion
      const fija = leer(f).match(/<base href="([^"]+)"/)?.[1],
        bases = fija ? [fija, p.uno("base").href].map(b => new URL(b, SITIO + "una/ruta/rota")) : [SITIO + f];
      for (const base of bases) for (const url of urls) revisar(url, base, f);
      for (const n of p.todos("meta"))
        if (n.atributos.content?.startsWith(SITIO))
          revisar(n.atributos.content.slice(SITIO.length) || "./", SITIO, f);
    }
    for (const [, url] of leer(f).matchAll(f.endsWith(".js") ? /^import .* from "([^"]+)"/gm : /url\("?([^")]+)/g))
      revisar(url, SITIO + f, f);
  }
  assert.deepEqual(publicados.filter(f => !vistos.has(f)
    && !/^fonts\/OFL-(big-shoulders-display|geist)\.txt$/.test(f)), [], "nadie lo usa");
});

test("ninguna página carga nada de otro servidor", () => {
  // un enlace no carga nada hasta el clic
  const PROPIO = /<a\s[^>]*>|<meta[^>]*content="https:\/\/ylimecc\.github\.io\/Bisory\/[^>]*>|<link rel="canonical"[^>]*>|http:\/\/www\.w3\.org\/2000\/svg/g;
  for (const f of publicados.filter(f => /\.(html|css|js)$/.test(f)))
    assert.deepEqual(leer(f).replace(PROPIO, "").match(/(https?:|["'(=]\/\/\w).{0,60}/g), null, f);
});

test("ningún texto público lleva guiones largos", () => {
  for (const [f, t] of [["README.md", README],
    ...publicados.filter(f => /\.(html|css|js)$/.test(f)).map(f => [f, leer(f)])])
    assert.deepEqual(t.match(/.{0,40}[\u2012-\u2015].{0,20}/g), null, f);
});

test("los créditos dicen «© 2026 Ylimec» en cada página y en el README", async () => {
  const textos = { "README.md": README };
  for (const pagina of PAGINAS) textos[pagina] = (await abrir(pagina)).texto();
  for (const [donde, t] of Object.entries(textos)) assert.deepEqual(t.match(/©.{0,12}/g), ["© 2026 Ylimec"], donde);
});

test("privacidad: el sitio dice todo lo que guarda en tu navegador", async () => {
  const almacen = new Map(), p = await abrir("404.html", { almacen });
  p.avanzar(50);
  p.clic("#idioma");
  p.clic("[data-j=suena]");
  p.clic("[data-j=jugar]");
  p.avanzar(20000);
  assert.deepEqual([...almacen.keys()].sort(), ["benny_sonido", "perrito_runner_best", "vs-lang"],
    "si guardas algo más, dilo en privacidad.html");
  assert.match((await abrir("privacidad.html")).texto(),
    /guarda únicamente el idioma que eliges, tu récord en el juego de Benny, si dejaste prendido su sonido y una copia del juego/);
});
