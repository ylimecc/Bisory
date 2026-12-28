/* Un navegador de mentira, muy chico: lo justo para correr las páginas reales de docs/ sin instalar nada.
   Entiende el HTML, las hojas de estilo (qué se ve y qué no), los guiones, los módulos, el lienzo, el sonido y el reloj.
   Lo usan todas las pruebas del sitio. GitHub Pages solo publica docs/, así que esta carpeta no llega al sitio. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { pathToFileURL } = require("node:url");

const DOCS = path.join(__dirname, "..", "docs");
const PAGINAS = ["index.html", "privacidad.html", "terminos.html", "404.html"];
// git en Windows puede dejar CRLF
const leer = archivo => fs.readFileSync(path.join(DOCS, archivo), "utf8").replaceAll("\r", "");

/* ---------- el HTML como árbol: solo lo que usan estas páginas ---------- */
const SIN_CIERRE = /^(meta|link|base|br|img|input)$/;
const EN_LINEA = /^(a|b|br|button|canvas|circle|code|em|g|i|img|kbd|path|rect|span|strong|svg)$/;
const ENTIDADES = { amp: "&" };
const decodificar = t => t.replace(/&(?:#(\d+)|(\w+));/g, (todo, n, nombre) =>
  n ? String.fromCodePoint(n) : ENTIDADES[nombre] ?? assert.fail("entidad que la prueba no conoce: " + todo));

class Nodo {
  // hijos: nodos y textos
  constructor(tag, atributos = {}){
    Object.assign(this, { tag, atributos, hijos: [], oyentes: {}, style: new Estilo(), animaciones: [] });
  }
  getAttribute(n){ return this.atributos[n] ?? null; }
  setAttribute(n, v){ this.atributos[n] = String(v); }
  hasAttribute(n){ return n in this.atributos; }
  addEventListener(tipo, f){ (this.oyentes[tipo] ??= []).push(f); }
  append(...nuevos){ for (const h of nuevos){ if (h.tag) h.padre = this; this.hijos.push(h); } }
  prepend(...nuevos){
    const viejos = this.hijos;
    this.hijos = [];
    this.append(...nuevos);
    this.hijos.push(...viejos);
  }
  remove(){ this.padre.hijos.splice(this.padre.hijos.indexOf(this), 1); }
  get parentElement(){ return this.padre; }
  get children(){ return this.hijos.filter(h => h.tag); }
  get todos(){ return this.children.flatMap(h => [h, ...h.todos]); }
  get ancestros(){ return this.padre ? [this.padre, ...this.padre.ancestros] : []; }
  get textContent(){ return this.hijos.map(h => h.tag ? h.textContent : decodificar(h)).join(""); }
  set textContent(t){ this.hijos = [String(t)]; }
  get innerHTML(){ return this.hijos.map(h => h.tag ? h.outerHTML : h).join(""); }
  get outerHTML(){
    const atributos = Object.entries(this.atributos).map(([n, v]) => ` ${n}="${v}"`).join("");
    return `<${this.tag}${atributos}>` + (SIN_CIERRE.test(this.tag) ? "" : `${this.innerHTML}</${this.tag}>`);
  }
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
        abiertos.at(-1).append(n);
        if (crudo) n.hijos.push(codigo); else if (!sola && !SIN_CIERRE.test(tag)) abiertos.push(n);
      }
      else if (todo[0] !== "<") abiertos.at(-1).hijos.push(todo);
    }
    assert.ok(leido === html.length && abiertos.length === 1, "HTML que la prueba no entiende");
  }
  get classList(){
    const c = new Set((this.className ?? "").split(" ").filter(Boolean)), guardar = () => {
      this.className = [...c].join(" ");
    };
    const toggle = (x, si = !c.has(x)) => { si ? c.add(x) : c.delete(x); guardar(); return si; };
    return { toggle, add: x => { toggle(x, true); }, remove: x => { toggle(x, false); }, contains: x => c.has(x) };
  }
  get dataset(){
    return new Proxy({}, { get: (_, k) => this.atributos["data-" + k], set: (_, k, v) => {
      this.setAttribute("data-" + k, v); return true;
    } });
  }
  querySelectorAll(sel){ return this.todos.filter(n => lista(sel).some(s => coincide(n, s))); }
  querySelector(sel){ return this.querySelectorAll(sel)[0] ?? null; }
  closest(sel){ return [this, ...this.ancestros].find(n => n.tag && lista(sel).some(s => coincide(n, s))) ?? null; }
  animate(cuadros, opciones){
    this.animaciones.push({ cuadros, ...opciones }); return { finished: Promise.resolve() };
  }
  // sin preventScroll, el navegador mueve la página hasta aquí
  focus({ preventScroll = false } = {}){ this.raiz.activo = this; if (!preventScroll) this.raiz.brincos++; }
  scrollIntoView(como){ this.raiz.aLaVista = { nodo: this, ...como }; }
  setPointerCapture(){}
  get raiz(){ return this.ancestros.at(-1) ?? this; }
  /* Manda un evento, que sube por los padres hasta la ventana. */
  dispara(tipo, datos = {}){
    const e = { type: tipo, target: this, preventDefault(){ this.detenido = true; }, ...datos };
    for (const n of [this, ...this.ancestros]) for (const f of n.oyentes[tipo] ?? []) f(e);
    return e;
  }
}
Object.assign(Nodo.prototype, { clientWidth: 100, clientHeight: 100, offsetWidth: 100, offsetHeight: 100,
  offsetLeft: 0, offsetTop: 0 });
for (const [prop, atr] of Object.entries({ lang: "lang", href: "href", src: "src", className: "class", value: "value",
  id: "id" }))
  Object.defineProperty(Nodo.prototype, prop, { get(){
    return this.atributos[atr];
  }, set(v){
    this.atributos[atr] = v;
  } });
Object.defineProperty(Nodo.prototype, "checked", { get(){
  return "checked" in this.atributos;
}, set(v){
  if (v) this.atributos.checked = ""; else delete this.atributos.checked;
} });
for (const lado of ["width", "height"])
  Object.defineProperty(Nodo.prototype, lado, { get(){
    return Number(this.atributos[lado]);
  }, set(v){
    this.atributos[lado] = v;
  } });
class Estilo { setProperty(n, v){ this[n] = v; } }

/* ---------- la hoja de estilo como lista de reglas ---------- */
const lista = sel => sel.split(/,(?![^(]*\))/).map(s => s.trim());
function leerCss(css, medio = ""){
  return [...css.replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{}]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g)].flatMap(([, sel,
    cuerpo]) => {
    sel = sel.trim();
    if (/^@(media|container|supports)/.test(sel)) return leerCss(cuerpo, sel);
    const d = Object.fromEntries([...cuerpo.matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)].map(([, prop, v]) =>
      [prop, v.trim()]));
    return { medio, sel: lista(sel), cuerpo, d };
  });
}
const PARTES = /:(not|is|has)\(((?:[^()]|\([^()]*\))*)\)|(::?[\w-]+)|([#.][\w-]+)|\[([\w-]+)(?:="?([^\]"]*)"?)?\]|([\w-]+)/g;
/* ¿Este nodo es lo que pide el selector? Descendientes, hijos (>) y hermanos (+ y ~). */
function coincide(n, selector){
  const pasos = selector.match(/(?:[^\s>+~()]|\((?:[^()]|\([^()]*\))*\))+|[>+~]/g), ultimo = pasos.pop(),
    une = /^[>+~]$/.test(pasos.at(-1) ?? "") ? pasos.pop() : " ";
  const es = [...ultimo.matchAll(PARTES)].every(([, funcion, dentro, pseudo, nombre, atr, valor, tag]) => {
    if (funcion)
      return funcion === "has" ? n.todos.some(h => lista(dentro).some(s => coincide(h, s)))
        : (funcion === "is") === lista(dentro).some(s => coincide(n, s));
    if (pseudo) return pseudo === ":root" && n.tag === "html";
    if (nombre) return nombre[0] === "#" ? n.id === nombre.slice(1) : n.classList.contains(nombre.slice(1));
    return atr ? atr in n.atributos && (valor === undefined || n.atributos[atr] === valor) : n.tag === tag;
  });
  if (!es || !pasos.length) return es;
  const hermanos = n.padre?.children ?? [], i = hermanos.indexOf(n),
    arriba = n.ancestros.filter(a => a.tag !== "documento");
  return { " ": arriba, ">": arriba.slice(0, 1), "+": hermanos.slice(Math.max(0, i - 1), i),
    "~": hermanos.slice(0, i) }[une].some(a => coincide(a, pasos.join(" ")));
}
const peso = sel => [...sel.matchAll(PARTES)].reduce((s, [, funcion, dentro, pseudo, nombre, atr]) =>
  s + (funcion ? Math.max(...lista(dentro).map(peso)) : nombre?.[0] === "#" ? 100 : pseudo?.startsWith("::") ? 1
    : pseudo || nombre || atr ? 10 : 1), 0);

/* ---------- el lienzo: apunta qué se dibuja, dónde, qué tan girado y qué tan transparente, y revienta con un número imposible ---------- */
function lienzo(){
  const finitos = (que, args) => {
    for (const a of args.flat()) if (typeof a === "number") assert.ok(Number.isFinite(a), `${que} con ${a}`);
  };
  const pintado = [], textos = [], guardados = [];
  let m = [1, 0, 0, 1, 0, 0];   // m: cómo está puesto el lienzo (a, b, c, d, x, y)
  const por = ([a, b, c, d, x, y]) => {
    const [A, B, C, D, X, Y] = m;
    m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * x + C * y + X, B * x + D * y + Y];
  };
  const degradado = (...args) => {
    finitos("degradado", args);
    return { addColorStop(donde, color){
      assert.ok(donde >= 0 && donde <= 1);
      assert.match(color, /^(#[\da-f]{6}|rgba\((\d+,){3}[\d.e-]+\))$/);
    } };
  };
  const propio = {
    pintado, textos, rellenos: 0, globalAlpha: 1, createLinearGradient: degradado, createRadialGradient: (...a) => {
      assert.ok(a[2] >= 0 && a[5] >= 0, "radio negativo"); return degradado(...a);
    },
    drawImage(imagen, ...a){   // x, y, ancho y alto en la pantalla; de: el pedazo de la imagen
      finitos("drawImage", a);
      assert.ok(imagen.width > 0 && imagen.height > 0, "imagen vacía");
      const de = a.length === 8 ? a.splice(0, 4) : null, [x, y, w = imagen.width, h = imagen.height] = a,
        [A, B, C, D, X, Y] = m;
      pintado.push({ imagen, de, x: A * x + C * y + X, y: B * x + D * y + Y, ancho: Math.hypot(A, B) * w,
        alto: Math.hypot(C, D) * h, giro: Math.atan2(B, A), alfa: propio.globalAlpha });
    },
    fillRect(...a){ finitos("fillRect", a); propio.rellenos++; }, fill(){ propio.rellenos++; },
    fillText(t, ...a){ finitos("fillText", a); textos.push(t); }, get abiertos(){ return guardados.length; },
    save(){ guardados.push([m, propio.globalAlpha]); }, restore(){
      [m, propio.globalAlpha] = guardados.pop() ?? assert.fail("restore de más");
    },
    setTransform(...a){
      finitos("setTransform", a); m = a;
    }, translate(x, y){
      finitos("translate", [x, y]); por([1, 0, 0, 1, x, y]);
    }, scale(x, y){
      finitos("scale", [x, y]); por([x, 0, 0, y, 0, 0]);
    }, rotate(r){
      finitos("rotate", [r]); por([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]);
    },
  };
  return new Proxy(propio, { get: (o, k) => k in o ? o[k] : (...a) => finitos(String(k), a), set: (o, k, v) => {
    finitos(String(k), [v]); o[k] = v; return true;
  } });
}

/* ---------- el sonido: apunta cada nota y revienta con lo que un navegador rechazaría ---------- */
class Parametro { constructor(value = 0){ this.value = value; } cancelScheduledValues(){} }
for (const orden of ["setValueAtTime", "linearRampToValueAtTime", "exponentialRampToValueAtTime", "setTargetAtTime"])
  Parametro.prototype[orden] = function(v, t){
    assert.ok(Number.isFinite(v) && t >= 0 && (v > 0 || !orden.startsWith("exp")), `${orden}(${v}, ${t})`);
    this.value = v;
  };
const sonido = (ahora, notas, contextos) => class {
  state = "suspended"; destination = {}; sampleRate = 800;
  constructor(){
    contextos.push(this);
    const nodo = tipo => ({ gain: new Parametro(1), frequency: new Parametro(440), delayTime: new Parametro(), connect: a => a, start(t){
      assert.ok(t >= 0); notas.push({ tipo, f: this.frequency.value, t, nodo: this });
    }, stop(){
    } });
    for (const tipo of ["Gain", "BiquadFilter", "Delay", "DynamicsCompressor", "Oscillator", "BufferSource"])
      this["create" + tipo] = () => nodo(tipo);
  }
  get currentTime(){ return ahora() / 1000; }
  resume(){ this.state = "running"; return Promise.resolve(); }
  createBuffer(_, largo){ const datos = new Float32Array(largo); return { getChannelData: () => datos }; }
};

/* ---------- abrir una página y correr sus guiones ---------- */
// ms entre cuadros; entero, para que todos los pasos del juego midan exactamente lo mismo
const CUADRO = 16;
const azar = s => () => {   // Math.random con semilla (mulberry32): cada prueba repite siempre las mismas partidas
  s = s + 0x6D2B79F5 | 0;
  let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
// deja que terminen las promesas pendientes
const respira = () => new Promise(r => setImmediate(r));
let visitas = 0;

// almacen es el localStorage de la visita; null = el navegador lo bloquea. cambiar edita el HTML antes de abrirlo. red contesta lo que la página pida con fetch. ruta es la dirección con la que se llegó
async function abrir(pagina, { navegador = "es-MX", almacen = new Map(), reducido = false, conexion = true, red = async () => {
  throw new TypeError("sin red");
}, semilla = 1, ancho = 1000, alto = 560, sinImagen = /^$/, sinSonido = false, sinCopia = "", ruta = "/Bisory/" + pagina, cambiar = h => h } = {}){
  const raiz = Object.assign(new Nodo("documento"), { brincos: 0 });
  raiz.innerHTML = cambiar(leer(pagina));
  const etiqueta = t => raiz.todos.find(n => n.tag === t), id = i => raiz.todos.find(n => n.id === i) ?? null;
  const notas = [], contextos = [], pedidos = [], servicios = [], abiertas = [], relojes = new Map(),
    observadores = [], lienzos = new Map();
  let ahora = 0, cuadros = new Map(), turno = 0;
  Object.assign(Nodo.prototype, { getContext(){
    if (!lienzos.has(this)) lienzos.set(this, lienzo()); return lienzos.get(this);
  } });
  for (const n of raiz.todos.filter(n => n.classList.contains("juego")))
    Object.assign(n, { clientWidth: ancho, clientHeight: alto });
  class Observador {
    constructor(avisa){
      this.avisa = avisa;
    } observe(n){
      observadores.push({ tipo: this.constructor.name, n, avisa: this.avisa });
    }
  }
  const g = {
    document: {
      documentElement: etiqueta("html"), createElement: t => {
        const n = new Nodo(t); n.padre = null; return n;
      }, addEventListener: (t, f) => raiz.addEventListener(t, f), hidden: false,
      getElementById: id, querySelector: s => raiz.querySelector(s), querySelectorAll: s => raiz.querySelectorAll(s), get title(){
        return etiqueta("title").textContent;
      },
    },
    navigator: { language: navegador, onLine: conexion, serviceWorker: sinCopia === "no existe" ? undefined : { register: async f => {
      servicios.push(f);
      if (sinCopia) throw new Error(sinCopia);
    } } },
    location: { hostname: "ylimecc.github.io", pathname: ruta, href: "https://ylimecc.github.io" + ruta },
    matchMedia: q => ({ matches: q.includes("reduced-motion") && reducido,
    addEventListener: (_, f) => raiz.addEventListener(q, f) }),
    addEventListener: (tipo, f) => raiz.addEventListener(tipo, f),
    devicePixelRatio: 2,
    requestAnimationFrame: f => {
      cuadros.set(++turno, f); return turno;
    }, cancelAnimationFrame: n => {
      cuadros.delete(n);
    },
    setTimeout: (f, ms) => {
      relojes.set(++turno, { f, cuando: ahora + ms }); return turno;
    }, setInterval: (f, cada) => {
      relojes.set(++turno, { f, cuando: ahora + cada, cada }); return turno;
    },
    clearTimeout: n => { relojes.delete(n); }, clearInterval: n => { relojes.delete(n); },
    Image: class { decode(){
      abiertas.push(this.src);
      if (sinImagen.test(this.src)) return Promise.reject(new Error("no llegó"));
      assert.ok(fs.existsSync(path.join(DOCS, this.src)), "no existe " + this.src);
      Object.assign(this, { width: 1400, height: 1250 });
      return Promise.resolve();
    } },
    ResizeObserver: class ResizeObserver extends Observador {
    }, IntersectionObserver: class IntersectionObserver extends Observador {
    },
    AudioContext: sinSonido ? undefined : sonido(() => ahora, notas, contextos),
    fetch: async (url, opciones) => { pedidos.push({ url: String(url), ...opciones }); return red(); },
  };
  g.window = g;
  for (const [k, value] of Object.entries(g))
    Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get(){
    if (!almacen) throw new Error("SecurityError");
    return { getItem: k => almacen.get(k) ?? null, setItem: (k, v) => almacen.set(k, String(v)) };
  } });
  Math.random = azar(semilla);

  const reglas = raiz.todos.filter(n => n.atributos.rel === "stylesheet").flatMap(n => leerCss(leer(n.href))),
    conDisplay = reglas.filter(r => r.d.display && !r.medio);
  const guiones = raiz.todos.filter(n => n.tag === "script");
  for (const s of guiones.filter(s => s.atributos.type !== "module"))
    vm.runInThisContext(s.src ? leer(s.src) : s.hijos[0],
      { filename: s.src ? pathToFileURL(path.join(DOCS, s.src)).href : pagina });
  raiz.dispara("DOMContentLoaded");
  for (const s of guiones.filter(s => s.atributos.type === "module"))
    await import(`${pathToFileURL(path.join(DOCS, s.src))}?visita=${++visitas}`);
  await respira(); raiz.dispara("load");

  const p = {
    raiz, id, reglas, servicios, notas, contextos, pedidos, abiertas, almacen, respira,
    uno: sel => raiz.querySelector(sel) ?? assert.fail("no hay " + sel), todos: sel => raiz.querySelectorAll(sel),
    get idioma(){
      return etiqueta("html").lang;
    }, get titulo(){
      return g.document.title;
    }, get activo(){
      return raiz.activo;
    }, get brincos(){
      return raiz.brincos;
    },
    lienzo: n => lienzos.get(n),
    /* qué se ve: la regla de display que gana, en el nodo y en todos los que lo contienen */
    seVe(n){
      if (!n.tag || n.tag === "documento") return true;
      if ("hidden" in n.atributos || /^(script|style|head)$/.test(n.tag)) return false;
      const manda = conDisplay.flatMap(r => r.sel.filter(s => coincide(n, s)).map(s =>
        ({ d: r.d.display, p: peso(s) }))).reduce((a, b) => b.p >= a.p ? b : a, { d: "", p: -1 });
      return manda.d !== "none" && p.seVe(n.padre ?? raiz);
    },
    /* lo que se lee, un renglón por bloque: sin lo que está escondido */
    texto(n = etiqueta("body")){
      if (!n.tag) return decodificar(n).replace(/\s+/g, " ");
      return p.seVe(n) ? n.hijos.map(h => p.texto(h)).join("") + (EN_LINEA.test(n.tag) ? "" : "\n") : "";
    },
    /* veces: cuántos clics cuenta el mouse. Con Enter o espacio sobre el botón, el navegador manda 0 */
    clic(n, veces = 1){
      if (typeof n === "string") n = p.uno(n);
      assert.ok(p.seVe(n), "nadie puede tocar lo que no se ve");
      raiz.activo = n;
      return n.dispara("click", { detail: veces });
    },
    tecla(code, datos = {}){ return (raiz.activo ?? etiqueta("body")).dispara("keydown", { code, ...datos }); },
    suelta(code){ return (raiz.activo ?? etiqueta("body")).dispara("keyup", { code }); },
    avanzar(ms){
      for (const fin = ahora + ms; ahora < fin;){
        ahora += CUADRO;
        for (const [n, r] of relojes)
          if (r.cuando <= ahora){ if (r.cada) r.cuando += r.cada; else relojes.delete(n); r.f(); }
        const estos = cuadros;
        cuadros = new Map();
        for (const f of estos.values()) f(ahora);
      }
    },
    /* lo que cambia alrededor de la página */
    mide(n, w, h){
      Object.assign(n, { clientWidth: w, clientHeight: h });
      for (const o of observadores) if (o.tipo === "ResizeObserver") o.avisa([]);
    },
    asoma(si){
      for (const o of observadores) if (o.tipo === "IntersectionObserver") o.avisa([{ isIntersecting: si }]);
    },
    esconde(si){ g.document.hidden = si; raiz.dispara("visibilitychange"); },
    ventana: tipo => raiz.dispara(tipo),
  };
  return p;
}

module.exports = { DOCS, PAGINAS, Nodo, leer, abrir, respira, lienzo };
