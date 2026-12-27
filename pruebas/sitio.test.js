/* Pruebas del sitio: corren los guiones reales de docs/ en un navegador de mentira muy chico y revisan
   lo que vería una persona. Sin dependencias: node --test desde la raíz del repo.
   GitHub Pages solo publica docs/, así que esta carpeta no llega al sitio. */
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const DOCS = path.join(__dirname, "..", "docs");
const PAGINAS = ["index.html", "privacidad.html", "terminos.html", "404.html"];
const leer = archivo => fs.readFileSync(path.join(DOCS, archivo), "utf8").replaceAll("\r", "");   // git en Windows puede dejar CRLF

/* ---------- el HTML como árbol: solo lo que usan estas páginas ---------- */
const SIN_CIERRE = /^(meta|link|base|br)$/;
const EN_LINEA = /^(a|b|br|button|code|em|i|kbd|span|strong)$/;
const ENTIDADES = { amp: "&", middot: "·", iexcl: "¡", larr: "←" };
const decodificar = t => t.replace(/&(?:#(\d+)|(\w+));/g, (todo, n, nombre) =>
  n ? String.fromCodePoint(n) : ENTIDADES[nombre] ?? assert.fail("entidad que la prueba no conoce: " + todo));

class Nodo {
  constructor(tag, atributos = {}){ Object.assign(this, { tag, atributos, hijos: [], oyentes: {} }); }   // hijos: nodos y textos
  getAttribute(n){ return this.atributos[n] ?? null; }
  setAttribute(n, v){ this.atributos[n] = v; }
  addEventListener(tipo, f){ this.oyentes[tipo] = f; }
  appendChild(h){ h.padre = this; this.hijos.push(h); }
  remove(){ this.padre.hijos.splice(this.padre.hijos.indexOf(this), 1); }
  get children(){ return this.hijos.filter(h => h.tag); }
  get todos(){ return this.children.flatMap(h => [h, ...h.todos]); }
  get textContent(){ return this.hijos.map(h => h.tag ? h.textContent : decodificar(h)).join(""); }
  set textContent(t){ this.hijos = [t]; }
  get outerHTML(){
    const atributos = Object.entries(this.atributos).map(([n, v]) => ` ${n}="${v}"`).join("");
    return `<${this.tag}${atributos}>` + (SIN_CIERRE.test(this.tag) ? "" : `${this.innerHTML}</${this.tag}>`);
  }
  get innerHTML(){ return this.hijos.map(h => h.tag ? h.outerHTML : h).join(""); }
  set innerHTML(html){
    this.hijos = [];
    const abiertos = [this]; let leido = 0;
    // comentario o doctype | script o style entero | cierre | apertura | texto
    const PIEZA = /<!--[^]*?-->|<!DOCTYPE[^>]*>|<(script|style)([^>]*)>([^]*?)<\/\1>|<\/([\w-]+)>|<([\w-]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*(\/?)>|[^<]+/g;
    for (const [todo, crudo, atrCrudo, codigo, cierre, tag, atr, sola] of html.matchAll(PIEZA)){
      leido += todo.length;
      if (cierre) assert.equal(cierre, abiertos.pop().tag, "etiqueta mal cerrada");
      else if (crudo || tag){
        const atributos = [...(atrCrudo ?? atr).matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, a, v = ""]) => [a, v]);
        const n = new Nodo(crudo || tag, Object.fromEntries(atributos));
        abiertos.at(-1).appendChild(n);
        if (crudo) n.hijos.push(codigo); else if (!sola && !SIN_CIERRE.test(tag)) abiertos.push(n);
      }
      else if (todo[0] !== "<") abiertos.at(-1).hijos.push(todo);
    }
    assert.ok(leido === html.length && abiertos.length === 1, "HTML que la prueba no entiende");
  }
  get classList(){
    const c = new Set((this.className || "").split(" ")), guardar = () => { this.className = [...c].join(" "); };
    const toggle = (x, si) => { si ? c.add(x) : c.delete(x); guardar(); };
    return { toggle, add: x => toggle(x, true), remove: x => toggle(x, false) };
  }
}
for (const [prop, atr] of Object.entries({ lang: "lang", href: "href", src: "src", className: "class" }))
  Object.defineProperty(Nodo.prototype, prop, { get(){ return this.atributos[atr]; }, set(v){ this.atributos[atr] = v; } });

/* ---------- la hoja de estilo como lista de reglas ---------- */
function leerCss(css, medio = ""){
  return [...css.replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{}]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g)].flatMap(([, sel, cuerpo]) => {
    sel = sel.trim();
    if (sel.startsWith("@media")) return leerCss(cuerpo, sel);
    const d = Object.fromEntries([...cuerpo.matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)].map(([, prop, v]) => [prop, v.trim()]));
    return { medio, sel: sel.split(/\s*,\s*/), cuerpo, d };
  });
}

/* ---------- abrir una página y correr sus guiones ---------- */
const CUADRO = 16;   // ms entre cuadros; entero, para que todos los pasos del juego midan exactamente lo mismo
const azar = s => () => {   // Math.random con semilla (mulberry32): cada prueba repite siempre las mismas partidas
  s = s + 0x6D2B79F5 | 0;
  let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

// almacen es el localStorage de la visita; null = el navegador lo bloquea. cambiar edita el HTML antes de abrirlo
function abrir(pagina, { navegador = "es-MX", almacen = new Map(), reducido = false, tactil = false, semilla = 1, cambiar = h => h } = {}){
  const raiz = new Nodo("documento"); raiz.innerHTML = cambiar(leer(pagina));
  const etiqueta = t => raiz.todos.find(n => n.tag === t), id = i => raiz.todos.find(n => n.atributos.id === i) ?? null;
  const pantalla = [], sonidos = [], servicios = [], ventana = {}, relojes = new Map();
  let ahora = 0, cuadros = [], turno = 0;
  const lienzo = { setTransform(){}, fillRect(){}, clearRect(){ pantalla.length = 0; }, fillText(t){ pantalla.push(t); } };
  for (const c of raiz.todos.filter(n => n.tag === "canvas"))
    Object.assign(c, { clientWidth: 760, getContext: () => lienzo, toDataURL: () => "data:," });
  const g = {
    document: {
      documentElement: etiqueta("html"), getElementById: id, querySelector: etiqueta, createElement: t => new Nodo(t), addEventListener(){},
      querySelectorAll: sel => raiz.todos.filter(n => sel.split(",").some(s => s.slice(1, -1) in n.atributos)),   // solo se piden atributos
      get title(){ return etiqueta("title").textContent; }, set title(t){ etiqueta("title").textContent = t; },
    },
    get localStorage(){
      if (!almacen) throw new Error("SecurityError");
      return { getItem: k => almacen.get(k) ?? null, setItem: (k, v) => almacen.set(k, String(v)) };
    },
    navigator: { language: navegador, serviceWorker: { register: f => servicios.push(f) } },
    location: { hostname: "ylimecc.github.io", pathname: "/Bisory/" + pagina },
    matchMedia: q => ({ matches: q.includes("reduced-motion") ? reducido : tactil }),
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    addEventListener: (tipo, f) => { ventana[tipo] = f; },
    performance: { now: () => ahora },
    requestAnimationFrame: f => cuadros.push(f),
    setTimeout: (f, ms) => { relojes.set(++turno, { f, cuando: ahora + ms }); return turno; },
    clearTimeout: n => { relojes.delete(n); },
    Math: Object.create(Math, { random: { value: azar(semilla) } }),
    Image: function(){ return new Nodo("img"); },
    IntersectionObserver: class { observe(){} },
    AudioContext: class {
      createOscillator(){ return { frequency: { set value(f){ sonidos.push(f); } }, connect(){}, start(){}, stop(){} }; }
      createGain(){ return { gain: { exponentialRampToValueAtTime(){} }, connect(){} }; }
    },
  };
  g.window = g;
  vm.createContext(g);
  for (const s of raiz.todos.filter(n => n.tag === "script"))
    vm.runInContext(s.src ? leer(s.src) : s.hijos[0], g, { filename: s.src || pagina });

  const reglas = raiz.todos.flatMap(n =>
    n.tag === "style" ? leerCss(n.hijos[0]) : n.atributos.rel === "stylesheet" ? leerCss(leer(n.href)) : []);
  const p = {
    g, raiz, id, reglas, servicios,
    pantalla, sonidos,   // lo que el juego tiene escrito en el lienzo y los tonos que ha tocado
    get idioma(){ return etiqueta("html").lang; },
    clic: i => id(i).oyentes.click(),
    tecla: (code, repeat = false) => ventana.keydown({ code, repeat, preventDefault(){} }),
    avanzar(ms){
      for (const fin = ahora + ms; ahora < fin;){
        ahora += CUADRO;
        for (const [n, r] of relojes) if (r.cuando <= ahora){ relojes.delete(n); r.f(); }
        for (const f of cuadros.splice(0)) f(ahora);
      }
    },
    /* lo que se lee, un renglón por bloque: sin lo oculto y sin el idioma que la hoja de estilo esconde */
    texto(n = etiqueta("body")){
      if (!n.tag) return decodificar(n).replace(/\s+/g, " ");
      const otroIdioma = `html[lang="${p.idioma}"] [lang="${n.lang}"]`;
      if (n.tag === "script" || "hidden" in n.atributos || reglas.some(r => r.sel.includes(otroIdioma) && r.d.display === "none")) return "";
      return n.hijos.map(h => p.texto(h)).join("") + (EN_LINEA.test(n.tag) ? "" : "\n");
    },
  };
  return p;
}

/* ---------- idiomas ---------- */
test("el idioma es el que elegiste; si no, el del navegador, aunque bloquee el almacenamiento", () => {
  const FRASES = {   // una frase de cada página en cada idioma
    "index.html": { es: "Tu consola", en: "Your console" },
    "privacidad.html": { es: "Política de privacidad", en: "Privacy policy" },
    "terminos.html": { es: "Términos de uso", en: "Terms of use" },
    "404.html": { es: "Esta página se fue", en: "This page ran off" },
  };
  const elegir = navegador => { const almacen = new Map(); abrir("index.html", { navegador, almacen }).clic("langBtn"); return almacen; };
  for (const [caso, idioma, visita] of [
    ["eligió inglés en la portada", "en", { navegador: "es-MX", almacen: elegir("es-MX") }],
    ["eligió español en la portada", "es", { navegador: "en-US", almacen: elegir("en-US") }],
    ["no eligió, navegador en inglés", "en", { navegador: "en-US" }],
    ["no eligió, navegador en español", "es", { navegador: "es-MX" }],
    ["no eligió, navegador en francés", "es", { navegador: "fr-FR" }],
    ["almacenamiento bloqueado, navegador en inglés", "en", { navegador: "en-US", almacen: null }],
    ["almacenamiento bloqueado, navegador en español", "es", { navegador: "es-MX", almacen: null }],
  ]) for (const pagina of PAGINAS){
    const p = abrir(pagina, visita), texto = p.texto(), seLee = ["es", "en"].filter(i => texto.includes(FRASES[pagina][i]));
    assert.deepEqual([p.idioma, ...seLee], [idioma, idioma], pagina + ": " + caso);
  }
});

test("404: el juego habla el idioma de la página", () => {
  for (const [navegador, jugar, reiniciar] of [["es-MX", /Puntos: 0   Récord: 0\n.*jugar/, /¡Nuevo récord! · .*reiniciar/], ["en-US", /Score: 0   Best: 0\n.*to play/, /New record! · .*to restart/]])
    for (const tactil of [false, true]){
      const p = abrir("404.html", { navegador, tactil });
      p.avanzar(50);
      assert.match(p.pantalla.join("\n"), jugar);
      p.tecla("Space"); p.avanzar(5000);   // un solo salto: pierde con el primer hidrante
      assert.match(p.pantalla.join("\n"), reiniciar);
    }
});

test("portada: el español que se ve es el escrito en el HTML, y el botón va al inglés y vuelve sin perderlo", () => {
  const corregido = leer("index.html").replace("Guardar replay</span>", "Guardar lo último</span>");   // una corrección hecha solo en el HTML
  const p = abrir("index.html", { cambiar: () => corregido }), html = new Nodo("documento");
  html.innerHTML = corregido;
  const seLee = n => p.texto(n).split("\n").filter(r => r.trim()), escrito = seLee(html.todos.find(n => n.tag === "body"));
  assert.ok(escrito.join().includes("Guardar lo último"));
  assert.deepEqual(seLee(), escrito);
  p.clic("langBtn");
  assert.ok(seLee().join().includes("Save replay"));
  p.clic("langBtn");
  assert.deepEqual(seLee(), escrito);
});

test("cada texto existe en los dos idiomas", () => {
  const { es, en } = vm.runInContext("STRINGS", abrir("index.html").g);
  assert.deepEqual(Object.keys(es).sort(), Object.keys(en).sort());
  for (const pagina of PAGINAS.slice(1)){   // las demás llevan los dos idiomas en el HTML
    const bloques = idioma => abrir(pagina).raiz.todos.filter(n => n.lang === idioma && n.tag !== "html")
      .map(n => [n.tag, ...n.todos.map(h => h.tag).filter(t => /^(h\d|p|li|a)$/.test(t))].join(" "));
    assert.ok(bloques("es").length, pagina);
    assert.deepEqual(bloques("en"), bloques("es"), pagina);
  }
});

test("el botón de idioma se anuncia con lo que muestra, y en inglés ninguna descripción queda en español", () => {
  for (const pagina of PAGINAS) for (const navegador of ["es-MX", "en-US"]){
    const almacen = new Map(), p = abrir(pagina, { navegador, almacen }), boton = p.id("langBtn"), demo = p.raiz.todos.find(n => n.className === "demo");
    const nombre = n => n.atributos["aria-labelledby"] ? p.id(n.atributos["aria-labelledby"]).textContent : n.atributos["aria-label"];
    if (boton) for (const idioma of navegador === "es-MX" ? ["es", "en"] : ["en", "es"]){   // al abrir y tras un clic; el segundo clic la deja como estaba
      assert.equal(p.idioma, idioma, pagina);
      assert.match(p.g.document.title, idioma === "es" ? /tu consola|Privacidad|Términos/ : /your console|Privacy|Terms/, pagina);
      assert.match(nombre(boton), idioma === "es" ? /^EN, .*inglés/ : /^ES, .*Spanish/, pagina);
      p.clic("langBtn");
      assert.equal(abrir(pagina, { navegador, almacen }).idioma, p.idioma, pagina + ": no recuerda lo elegido");
    }
    if (demo) assert.match(nombre(demo), navegador === "es-MX" ? /^Demostración: / : /^Demo: /);
    if (navegador === "en-US") for (const n of p.raiz.todos) for (const t of [nombre(n), n.atributos.title])
      assert.doesNotMatch(t ?? "", /[áéíóúñ¿¡«]|\b(con|de|la|el|los|un|una)\b/i, pagina);
  }
});

test("cada atajo que enseña la portada está en el aviso de privacidad, en los dos idiomas", () => {
  for (const navegador of ["es-MX", "en-US"]){
    const teclas = pagina => abrir(pagina, { navegador }).texto().replaceAll(" ", "").match(/((Ctrl|Shift)\+)?F\d+/g);
    const avisa = teclas("privacidad.html");
    assert.deepEqual([...new Set(teclas("index.html"))].filter(t => !avisa.includes(t)), [], navegador);
  }
});

/* ---------- portada ---------- */
test("«Guardar replay» no deja en blanco la pantalla de la demostración, tampoco con «reducir movimiento»", () => {
  for (const reducido of [false, true]){
    const p = abrir("index.html", { reducido });
    p.clic("demoSave");
    assert.equal(p.id("demoToast").textContent, "Replay guardado (60 s)");
    p.avanzar(3000);
    // la capa blanca es el ::before de la pantalla: se junta lo que la hoja le da, en orden y con sus !important
    const clases = p.id("demoScreen").className.split(" "), capa = {};
    const leToca = s => s.endsWith("::before") && s.slice(0, -8).split(".").every(c => !c || c === "*" || clases.includes(c));
    for (const r of p.reglas) if (r.sel.some(leToca) && (!r.medio || (reducido && r.medio.includes("reduced-motion"))))
      for (const [prop, v] of Object.entries(r.d)) if (!/!important/.test(capa[prop])) capa[prop] = v;
    assert.equal(capa.background, "#fff", "la prueba no encontró la capa blanca");
    const cuadros = p.reglas.find(r => r.sel[0] === "@keyframes " + capa.animation.split(" ")[0]);
    const alFinal = /forwards/.test(capa.animation) ? cuadros.cuerpo.match(/to\{opacity:([\d.]+)/)[1] : capa.opacity ?? 1;
    assert.equal(+alFinal, 0, "la capa blanca se queda encima" + (reducido ? " con «reducir movimiento»" : ""));
  }
});

test("el texto chico del botón principal tiene contraste de 4.5 o más", () => {
  const { reglas } = abrir("index.html");
  const regla = s => Object.assign({}, ...reglas.filter(r => !r.medio && r.sel.includes(s)).map(r => r.d));
  const rgb = v => { const hex = v.replace(/^var\((.+)\)$/, (_, n) => regla(":root")[n]); return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); };
  const luz = c => c.map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], .05);
  const tinta = rgb(regla(".cta").color), opacidad = regla(".cta .s").opacity ?? 1;
  for (const boton of [".cta", ".cta:hover"]){
    const fondo = rgb(regla(boton).background), contraste = luz(fondo) / luz(tinta.map((x, i) => x * opacidad + fondo[i] * (1 - opacidad)));
    assert.ok(contraste >= 4.5, boton + ": contraste de " + contraste.toFixed(2));
  }
});

/* ---------- el juego de la 404 ---------- */
test("404: si pierdes con la tecla de salto sostenida, el GAME OVER se queda hasta que vuelvas a presionarla", () => {
  for (let semilla = 1; semilla <= 5; semilla++){
    const p = abrir("404.html", { semilla }), perdio = () => p.pantalla.includes("GAME OVER");
    const sostener = ms => { for (let t = 0; t < ms; t += 32){ p.tecla("Space", true); p.avanzar(32); } };   // el sistema repite la tecla sostenida
    p.tecla("Space"); p.avanzar(500);
    while (!perdio()) sostener(32);
    assert.ok(p.sonidos.filter(f => f === 740).length > 1, "sostener la tecla debe seguir encadenando saltos");   // 740 Hz: el ladrido al saltar
    sostener(5000);
    assert.ok(perdio(), "la partida se reinició sola");
    p.tecla("Space"); p.avanzar(32);
    assert.ok(!perdio(), "una pulsación nueva debe empezar otra partida");
  }
});

test("404: siempre hay manera de librar los obstáculos, también a la velocidad máxima", () => {
  // el juego vive en una función cerrada: se saca lo necesario para buscar
  const FIN = "requestAnimationFrame(frame);\n})();", dt = CUADRO / 1000, CUADROS = 90 / dt;
  const PIEZAS = "globalThis.J = { step, press, get game(){ return game; }, get state(){ return state; }, set state(s){ state = s; } };\n";
  const cargar = semilla => abrir("404.html", { semilla, cambiar: h => h.replace(FIN, PIEZAS + FIN) }).g.J;
  const alturas = [0];   // dónde va Benny en cada cuadro de un salto; el 0 es el piso
  const medir = cargar(1); medir.press();
  for (medir.step(dt); medir.game.dogY < 0; medir.step(dt)) alturas.push(medir.game.dogY);

  /* los obstáculos no dependen de los saltos: basta llevar, cuadro por cuadro, en qué puntos de un salto
     puede ir Benny sin haber chocado. Si no queda ninguno, nadie podía salvarse */
  function buscarSaltos(semilla){
    const J = cargar(semilla), poner = y => { J.state = "run"; J.game.dogY = y; J.game.vy = 0; };
    const choca = i => { poner(alturas[i]); J.step(0); return J.state === "over"; };
    const camino = [new Map([[0, null]])];   // por cuadro: punto del salto -> de cuál venía
    while (camino.length <= CUADROS){
      poner(-5000); J.step(dt);   // avanza el mundo con Benny fuera de su alcance
      const cerca = J.game.obstacles.some(o => o.x < 200), vivos = new Map();
      for (const i of camino.at(-1).keys()){
        const sigue = i ? [(i + 1) % alturas.length] : camino.length === 1 ? [1] : [0, 1];   // la partida empieza saltando
        for (const s of sigue) if (!vivos.has(s) && !(cerca && choca(s))) vivos.set(s, i);
      }
      assert.ok(vivos.size, `partida ${semilla}: a los ${J.game.score} puntos ya no hay salto que sirva`);
      camino.push(vivos);
    }
    const saltos = new Set();
    for (let n = CUADROS, i = camino[n].keys().next().value; n; i = camino[n--].get(i)) if (i === 1) saltos.add(n);
    return saltos;
  }
  const [saltos] = Array.from({ length: 30 }, (_, i) => buscarSaltos(i + 1));

  // y los de la primera partida, con el teclado y los cuadros de verdad, llegan al final sin perder
  const p = abrir("404.html", { semilla: 1 });
  p.avanzar(CUADRO);
  for (let n = 1; n <= CUADROS; n++){ if (saltos.has(n)) p.tecla("Space"); p.avanzar(CUADRO); }
  assert.ok(!p.pantalla.includes("GAME OVER") && p.pantalla[0].match(/\d+/)[0] > 1000, p.pantalla.join());
});

/* ---------- lo que no debe romperse al editar ---------- */
test("cada enlace, ancla, letra e imagen local existe", () => {
  const SITIO = "https://ylimecc.github.io/Bisory/", vistos = new Set();
  const publicados = fs.readdirSync(DOCS, { recursive: true }).map(f => f.replaceAll("\\", "/"));   // GitHub distingue mayúsculas; Windows no
  const revisar = (url, base, donde) => {
    if (/^https?:/.test(url)) return;
    const u = new URL(url, base), archivo = u.href.startsWith(SITIO) && (u.pathname.slice("/Bisory/".length) || "index.html");
    assert.ok(publicados.includes(archivo), `${donde}: no existe ${url}`);
    if (u.hash) assert.ok(abrir(archivo).id(u.hash.slice(1)), `${donde}: no existe el ancla ${url}`);
    vistos.add(archivo);
  };
  for (const pagina of PAGINAS){
    const p = abrir(pagina), urls = [...p.servicios, ...p.raiz.todos.filter(n => n.tag !== "base").flatMap(n => [n.href, n.src])].filter(Boolean);
    // la 404 sale en cualquier ruta: sus enlaces cuelgan de <base>, la fija del HTML (sin JS) y la que calcula el guion
    const fija = leer(pagina).match(/<base href="([^"]+)"/)?.[1];
    const bases = fija ? [fija, p.raiz.todos.find(n => n.tag === "base").href].map(b => new URL(b, SITIO + "una/ruta/rota")) : [SITIO + pagina];
    for (const base of bases) for (const url of urls) revisar(url, base, pagina);
  }
  for (const hoja of publicados.filter(f => f.endsWith(".css")))
    for (const [, url] of leer(hoja).matchAll(/url\(([^)]+)\)/g)) revisar(url, SITIO + hoja, hoja);
  for (const f of ["index.html", "terminos.html", "legal.css", "demo.js", "sw.js", "icon.ico", "fonts/geist.woff2"]) assert.ok(vistos.has(f), "la prueba no llegó a " + f);
});

test("ninguna página carga nada de otro servidor", () => {
  for (const f of fs.readdirSync(DOCS, { recursive: true }).filter(f => /\.(html|css|js)$/.test(f)))
    assert.deepEqual(leer(f).replace(/<a\s[^>]*>/g, "").match(/(https?:|["'(=]\/\/\w).{0,60}/g), null, f);   // un enlace no carga nada hasta el clic
});

test("ningún texto público lleva guiones largos", () => {
  const textos = [fs.readFileSync(path.join(DOCS, "../README.md"), "utf8")];
  for (const pagina of PAGINAS) for (const navegador of ["es-MX", "en-US"]) for (const tactil of [false, true]){
    const p = abrir(pagina, { navegador, tactil });
    if (pagina === "404.html"){ p.avanzar(50); textos.push(...p.pantalla); p.tecla("Space"); p.avanzar(5000); textos.push(...p.pantalla); }   // el juego escribe al empezar y al perder
    for (const n of p.raiz.todos.filter(n => n.tag !== "script" && n.tag !== "style"))
      textos.push(...n.hijos.filter(h => !h.tag).map(decodificar), ...["title", "content", "aria-label", "alt"].map(a => n.atributos[a] ?? ""));
  }
  assert.ok(textos.includes("GAME OVER") && textos.includes("Download"));
  assert.deepEqual(textos.filter(t => /[\u2012-\u2015]/.test(t)), []);
});

test("los créditos dicen «© 2026 Ylimec» en cada página y en el README", () => {
  const textos = { "README.md": fs.readFileSync(path.join(DOCS, "../README.md"), "utf8") };
  for (const pagina of PAGINAS) textos[pagina] = abrir(pagina).texto();
  for (const [donde, t] of Object.entries(textos)) assert.deepEqual(t.match(/©.{0,12}/g), ["© 2026 Ylimec"], donde);
});
