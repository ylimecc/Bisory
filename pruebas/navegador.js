/* Un navegador de mentira, muy chico: lo justo para correr las páginas reales de docs/ sin instalar nada.
   Entiende el HTML, las hojas de estilo (qué se ve y qué no), los guiones, el lienzo, el sonido y el reloj.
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
const PIEZAS = new RegExp([
  "<!--[^]*?-->|<!DOCTYPE[^>]*>",                                     // comentario o doctype
  "<(script|style)([^>]*)>([^]*?)</\\1>",                             // script o style entero
  "</([\\w-]+)>",                                                     // cierre
  '<([\\w-]+)((?:\\s+[\\w-]+(?:="[^"]*")?)*)\\s*(/?)>',               // apertura
  "[^<]+",                                                            // texto
].join("|"), "g");
const decodificar = t => t.replace(/&(?:#(\d+)|(\w+));/g, (todo, n, nombre) =>
  n ? String.fromCodePoint(n) : ENTIDADES[nombre] ?? assert.fail("entidad que la prueba no conoce: " + todo));

/* Cuánto mide un .webp sin pérdida: el ancho y el alto van en 14 bits cada uno, después de la firma. */
function medidas(archivo){
  const b = fs.readFileSync(archivo);
  assert.equal(b.toString("latin1", 8, 16) + b[20], "WEBPVP8L47", archivo + " no es un .webp sin pérdida");
  const n = b.readUInt32LE(21);
  return { width: (n & 0x3fff) + 1, height: (n >> 14 & 0x3fff) + 1 };
}

let nodos = 0;
class Nodo {
  constructor(tag, atributos = {}){
    // al fallar una comparación, Node copia todo lo que alcanza desde el nodo: por sus hijos y su padre era la página
    // entera, y compararla con otra llegó a pedir 371 GB. Lo que cuelga de él no se enumera; su turno lo distingue
    const cuelga = { padre: undefined, hijos: [], oyentes: {}, style: new Estilo(), animaciones: [], lienzo: undefined };
    for (const [k, value] of Object.entries(cuelga)) Object.defineProperty(this, k, { value, writable: true });
    Object.assign(this, { tag, atributos, turno: ++nodos });
  }
  getAttribute(n){ return this.atributos[n] ?? null; }
  setAttribute(n, v){ this.atributos[n] = String(v); }
  hasAttribute(n){ return n in this.atributos; }
  addEventListener(tipo, f){ (this.oyentes[tipo] ??= []).push(f); }
  append(...nuevos){
    for (const h of nuevos) if (h.tag) h.padre = this;
    this.hijos.push(...nuevos);
  }
  prepend(...nuevos){
    const viejos = this.hijos;
    this.hijos = [];
    this.append(...nuevos);
    this.hijos.push(...viejos);
  }
  remove(){ this.padre.hijos.splice(this.padre.hijos.indexOf(this), 1); }
  get parentElement(){ return this.padre; }
  get children(){ return this.hijos.filter(h => h.tag); }
  get todos(){
    const L = [], junta = n => { for (const h of n.hijos) if (h.tag){ L.push(h); junta(h); } };
    junta(this);
    return L;
  }
  get ancestros(){
    const L = [];
    for (let n = this.padre; n; n = n.padre) L.push(n);
    return L;
  }
  get textContent(){ return this.hijos.map(h => h.tag ? h.textContent : decodificar(h)).join(""); }
  set textContent(t){ this.hijos = [String(t)]; }
  get innerHTML(){ return this.hijos.map(h => h.tag ? h.outerHTML : h).join(""); }
  get outerHTML(){
    const atributos = Object.entries(this.atributos).map(([n, v]) => ` ${n}="${v}"`).join("");
    return `<${this.tag}${atributos}>` + (SIN_CIERRE.test(this.tag) ? "" : `${this.innerHTML}</${this.tag}>`);
  }
  set innerHTML(html){
    this.hijos = [];
    const abiertos = [this];
    let leido = 0;
    for (const [todo, crudo, atrCrudo, codigo, cierre, tag, atr, sola] of html.matchAll(PIEZAS)){
      leido += todo.length;
      if (cierre) assert.equal(cierre, abiertos.pop().tag, "etiqueta mal cerrada");
      else if (crudo || tag){
        const atributos = [...(atrCrudo ?? atr).matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, a, v = ""]) => [a, v]);
        const n = new Nodo(crudo || tag, Object.fromEntries(atributos));
        abiertos.at(-1).append(n);
        if (crudo) n.hijos.push(codigo);
        else if (!sola && !SIN_CIERRE.test(tag)) abiertos.push(n);
      } else if (todo[0] !== "<") abiertos.at(-1).hijos.push(todo);
    }
    assert.ok(leido === html.length && abiertos.length === 1, "HTML que la prueba no entiende");
  }
  get classList(){
    const c = new Set((this.className ?? "").split(" ").filter(Boolean));
    const toggle = (x, si = !c.has(x)) => {
      if (si) c.add(x); else c.delete(x);
      this.className = [...c].join(" ");
      return si;
    };
    return { toggle, add: x => { toggle(x, true); }, remove: x => { toggle(x, false); }, contains: x => c.has(x) };
  }
  get dataset(){
    return new Proxy({}, {
      get: (_, k) => this.atributos["data-" + k],
      set: (_, k, v) => { this.setAttribute("data-" + k, v); return true; },
    });
  }
  querySelectorAll(sel){ return this.todos.filter(n => lista(sel).some(s => coincide(n, s))); }
  querySelector(sel){ return this.querySelectorAll(sel)[0] ?? null; }
  closest(sel){ return [this, ...this.ancestros].find(n => n.tag && lista(sel).some(s => coincide(n, s))) ?? null; }
  animate(cuadros, opciones){
    this.animaciones.push({ cuadros, ...opciones });
    return { finished: Promise.resolve() };
  }
  // sin preventScroll, el navegador mueve la página hasta aquí
  focus({ preventScroll = false } = {}){
    this.raiz.activo = this;
    this.raiz.brincos += !preventScroll;
  }
  scrollIntoView(como){ this.raiz.aLaVista = { nodo: this, ...como }; }
  setPointerCapture(dedo){ this.dedo = dedo; }
  getContext(){ return this.lienzo ??= lienzo(); }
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
/* Propiedades que en realidad son atributos. */
const refleja = (prop, atr = prop, lee = v => v) => Object.defineProperty(Nodo.prototype, prop, {
  get(){ return lee(this.atributos[atr]); },
  set(v){ this.atributos[atr] = v; },
});
for (const prop of ["lang", "href", "src", "value", "id"]) refleja(prop);
refleja("className", "class");
for (const lado of ["width", "height"]) refleja(lado, lado, Number);
Object.defineProperty(Nodo.prototype, "checked", {
  get(){ return "checked" in this.atributos; },
  set(v){ if (v) this.atributos.checked = ""; else delete this.atributos.checked; },
});
class Estilo { setProperty(n, v){ this[n] = v; } }

/* ---------- la hoja de estilo como lista de reglas ---------- */
// los selectores se repiten miles de veces: cada uno se lee una sola
const unaVez = lee => {
  const leidos = new Map();
  return sel => {
    if (!leidos.has(sel)) leidos.set(sel, lee(sel));
    return leidos.get(sel);
  };
};
const lista = unaVez(sel => sel.split(/,(?![^(]*\))/).map(s => s.trim()));
function leerCss(css, medio = ""){
  const reglas = css.replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{}]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g);
  return [...reglas].flatMap(([, crudo, cuerpo]) => {
    const sel = crudo.trim();
    if (/^@(media|container|supports)/.test(sel)) return leerCss(cuerpo, sel);
    const pares = [...cuerpo.matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)].map(([, prop, v]) => [prop, v.trim()]);
    return { medio, sel: lista(sel), cuerpo, d: Object.fromEntries(pares) };
  });
}
const PARTES = new RegExp([
  "\\:(not|is|has)\\(((?:[^()]|\\([^()]*\\))*)\\)",
  "(::?[\\w-]+)",                             // :hover, ::before
  "([#.][\\w-]+)",                            // #id, .clase
  '\\[([\\w-]+)(?:="?([^\\]"]*)"?)?\\]',      // [atributo], [atributo=valor]
  "([\\w-]+)",                                // etiqueta
].join("|"), "g");
/* Lo que pide el último paso de un selector, qué lo une al anterior y los pasos de antes. */
const pide = unaVez(selector => {
  const pasos = selector.match(/(?:[^\s>+~()]|\((?:[^()]|\([^()]*\))*\))+|[>+~]/g), ultimo = pasos.pop(),
    une = /^[>+~]$/.test(pasos.at(-1) ?? "") ? pasos.pop() : " ";
  return { partes: [...ultimo.matchAll(PARTES)], une, antes: pasos.join(" ") };
});
/* ¿Este nodo es lo que pide el selector? Descendientes, hijos (>) y hermanos (+ y ~). */
function coincide(n, selector){
  const { partes, une, antes } = pide(selector);
  const es = partes.every(([, funcion, dentro, pseudo, nombre, atr, valor, tag]) => {
    if (funcion)
      return funcion === "has" ? n.todos.some(h => lista(dentro).some(s => coincide(h, s)))
        : (funcion === "is") === lista(dentro).some(s => coincide(n, s));
    if (pseudo) return pseudo === ":root" && n.tag === "html";
    if (nombre) return nombre[0] === "#" ? n.id === nombre.slice(1) : ` ${n.className} `.includes(` ${nombre.slice(1)} `);
    return atr ? atr in n.atributos && (valor === undefined || n.atributos[atr] === valor) : n.tag === tag;
  });
  if (!es || !antes) return es;
  const hermanos = n.padre?.children ?? [], i = hermanos.indexOf(n),
    arriba = n.ancestros.filter(a => a.tag !== "documento");
  return { " ": arriba, ">": arriba.slice(0, 1), "+": hermanos.slice(Math.max(0, i - 1), i),
    "~": hermanos.slice(0, i) }[une].some(a => coincide(a, antes));
}
const peso = sel => [...sel.matchAll(PARTES)].reduce((s, [, funcion, dentro, pseudo, nombre, atr]) =>
  s + (funcion ? Math.max(...lista(dentro).map(peso)) : nombre?.[0] === "#" ? 100 : pseudo?.startsWith("::") ? 1
    : pseudo || nombre || atr ? 10 : 1), 0);

/* ---------- el lienzo ---------- */
/* Apunta todo lo que se dibuja y revienta con un número imposible. Las medidas van en pixeles de la pantalla.
   pintado: imágenes. trazos: figuras rellenas, con la caja que las encierra. textos: letreros.
   turno: en qué orden se dibujó. recorte: la caja fuera de la cual no se ve, y sus puntos. */
function lienzo(){
  const finitos = (que, args) => {
    for (const a of args)
      if (Array.isArray(a)) finitos(que, a);
      else if (typeof a === "number" && !Number.isFinite(a)) assert.fail(`${que} con ${a}`);
  };
  const pintado = [], trazos = [], textos = [], guardados = [];
  let m = [1, 0, 0, 1, 0, 0],   // cómo está puesto el lienzo (a, b, c, d, x, y)
    recorte = null, puntos = [], turno = 0;
  const por = ([a, b, c, d, x, y]) => {
    const [A, B, C, D, X, Y] = m;
    m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * x + C * y + X, B * x + D * y + Y];
  };
  const lleva = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]],
    esquinas = (x, y, w, h) => [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(q => lleva(...q));
  const caja = L => {
    let [[x, y]] = L, [[x1, y1]] = L;
    for (const [a, b] of L){
      x = Math.min(x, a);
      y = Math.min(y, b);
      x1 = Math.max(x1, a);
      y1 = Math.max(y1, b);
    }
    return { x, y, ancho: x1 - x, alto: y1 - y };
  };
  const apunta = (lista, datos) => {
    lista.push({ ...datos, alfa: propio.globalAlpha, mezcla: propio.globalCompositeOperation, recorte, turno: turno++ });
  };
  const degradado = (...args) => {
    finitos("degradado", args);
    return { args, colores: [], lugares: [], addColorStop(donde, color){
      assert.ok(donde >= (this.lugares.at(-1) ?? 0) && donde <= 1);
      assert.match(color, /^(#[\da-f]{6}|rgba\((\d+,){3}[\d.e-]+\))$/);
      this.colores.push(color);
      this.lugares.push(donde);
    } };
  };
  const rellena = caja => {
    const color = propio.fillStyle;
    if (color.colores){
      assert.deepEqual([color.lugares[0], color.lugares.at(-1)], [0, 1], "un degradado a medias deja una orilla dura");
      assert.ok(!color.colores.every(c => c.endsWith(",0)")), "un degradado invisible");
    }
    apunta(trazos, { color, ...caja });
  };
  const propio = {
    pintado, trazos, textos, globalAlpha: 1, fillStyle: "#000000", globalCompositeOperation: "source-over",
    createLinearGradient: degradado,
    createRadialGradient(...a){
      assert.ok(a[2] >= 0 && a[5] >= 0, "radio negativo");
      return degradado(...a);
    },
    drawImage(imagen, ...a){   // de: el pedazo de la imagen
      finitos("drawImage", a);
      assert.ok(imagen.width > 0 && imagen.height > 0, "imagen vacía");
      const de = a.length === 8 ? a.splice(0, 4) : null, [x, y, w = imagen.width, h = imagen.height] = a,
        [dx, dy, dw, dh] = de ?? [0, 0, 1, 1];
      assert.ok(dx >= 0 && dy >= 0 && dw > 0 && dh > 0 && dx + dw <= imagen.width + 1e-6 && dy + dh <= imagen.height + 1e-6,
        `pide ${de}, fuera de la imagen de ${imagen.width} x ${imagen.height}`);
      const [X, Y] = lleva(x, y), [A, B, C, D] = m;
      apunta(pintado, { imagen, de, x: X, y: Y, ancho: Math.hypot(A, B) * w, alto: Math.hypot(C, D) * h,
        giro: Math.atan2(B, A) });
    },
    beginPath(){ puntos = []; },
    fill(){ rellena(caja(puntos)); },
    fillRect(...a){
      finitos("fillRect", a);
      rellena(caja(esquinas(...a)));
    },
    fillText(t, x, y){
      finitos("fillText", [x, y]);
      const [X, Y] = lleva(x, y);
      apunta(textos, { t, x: X, y: Y, color: propio.fillStyle, centrado: [propio.textAlign, propio.textBaseline] });
    },
    clip(){ recorte = { ...caja(puntos), puntos }; },
    get abiertos(){ return guardados.length; },
    save(){
      guardados.push([m, recorte, propio.globalAlpha, propio.fillStyle, propio.globalCompositeOperation]);
    },
    restore(){
      [m, recorte, propio.globalAlpha, propio.fillStyle, propio.globalCompositeOperation] = guardados.pop()
        ?? assert.fail("restore de más");
    },
    setTransform(...a){ finitos("setTransform", a); m = a; },
    translate(x, y){ finitos("translate", [x, y]); por([1, 0, 0, 1, x, y]); },
    scale(x, y){ finitos("scale", [x, y]); por([x, 0, 0, y, 0, 0]); },
    rotate(r){ finitos("rotate", [r]); por([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]); },
  };
  // qué puntos agrega cada orden al trazo
  const orillas = {
    moveTo: (x, y) => [lleva(x, y)],
    lineTo: (x, y) => [lleva(x, y)],
    rect: esquinas,
    roundRect: esquinas,
    arc: (x, y, r) => esquinas(x - r, y - r, r * 2, r * 2),
    ellipse: (x, y, rx, ry) => esquinas(x - rx, y - ry, rx * 2, ry * 2),
  };
  for (const [orden, f] of Object.entries(orillas)) propio[orden] = (...a) => {
    finitos(orden, a);
    puntos.push(...f(...a));
  };
  return new Proxy(propio, {
    get: (o, k) => k in o ? o[k] : (...a) => finitos(String(k), a),
    set: (o, k, v) => { finitos(String(k), [v]); o[k] = v; return true; },
  });
}

/* ---------- el sonido ---------- */
/* Apunta cada nota y revienta con lo que un navegador rechazaría. */
class Parametro {
  pasos = [];   // [valor, cuándo]
  constructor(value = 0){ this.value = value; }
  cancelScheduledValues(desde){ this.pasos = this.pasos.filter(([, cuando]) => cuando < desde); }
}
for (const orden of ["setValueAtTime", "linearRampToValueAtTime", "exponentialRampToValueAtTime", "setTargetAtTime"])
  Parametro.prototype[orden] = function(v, t){
    assert.ok(Number.isFinite(v) && t >= 0 && (v > 0 || !orden.startsWith("exp")), `${orden}(${v}, ${t})`);
    this.value = v;
    this.pasos.push([v, t]);
  };
const sonido = (ahora, notas, contextos) => class {
  state = "suspended";
  destination = {};
  sampleRate = 800;
  constructor(){
    contextos.push(this);
    const nodo = tipo => ({
      tipo, gain: new Parametro(1), frequency: new Parametro(440), delayTime: new Parametro(),
      salidas: [],
      connect(a){ this.hacia = a; this.salidas.push(a); return a; },
      start(t, _, dura = Infinity){
        assert.ok(t >= 0);
        this.nota = { tipo, f: this.frequency.value, t, fin: t + dura, nodo: this, pedida: ahora() / 1000 };
        notas.push(this.nota);
      },
      stop(t){ this.nota.fin = t; },
    });
    for (const tipo of ["Gain", "BiquadFilter", "Delay", "DynamicsCompressor", "Oscillator", "BufferSource"])
      this["create" + tipo] = () => nodo(tipo);
  }
  get currentTime(){ return ahora() / 1000; }
  resume(){ this.state = "running"; return Promise.resolve(); }
  createBuffer(_, largo){
    const datos = new Float32Array(largo);
    return { getChannelData: () => datos };
  }
};

/* ---------- abrir una página y correr sus guiones ---------- */
// ms entre cuadros; entero, para que todos los pasos del juego midan exactamente lo mismo
const CUADRO = 16;
// Math.random con semilla (mulberry32): cada prueba repite siempre las mismas partidas
const azar = s => () => {
  s = s + 0x6D2B79F5 | 0;
  let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
// deja que terminen las promesas pendientes
const respira = () => new Promise(r => setImmediate(r));
let visitas = 0;

/* El reloj de la página: solo camina cuando la prueba lo pide. */
class Reloj {
  ahora = 0;
  #turno = 0;
  #cuadros = new Map();
  #plazos = new Map();
  cuadro = f => {
    this.#cuadros.set(++this.#turno, f);
    return this.#turno;
  };
  plazo = (f, ms, cada) => {
    this.#plazos.set(++this.#turno, { f, cuando: this.ahora + ms, cada });
    return this.#turno;
  };
  cancela = n => { this.#cuadros.delete(n); this.#plazos.delete(n); };
  avanza = ms => {
    for (const fin = this.ahora + ms; this.ahora < fin;){
      this.ahora += CUADRO;
      for (const [n, r] of this.#plazos) if (r.cuando <= this.ahora){
        if (r.cada) r.cuando += r.cada; else this.#plazos.delete(n);
        r.f();
      }
      // los que se pidan ahora son para el siguiente; el que se cancele ya no corre
      for (const n of [...this.#cuadros.keys()]){
        const f = this.#cuadros.get(n);
        this.#cuadros.delete(n);
        f?.(this.ahora);
      }
    }
  };
}

/* Lo que la página encuentra en window. `apunta` es donde queda escrito todo lo que pide. */
function ventana(raiz, reloj, apunta, { navegador, conexion, ruta, reducido, densidad, sinImagen, sinSonido, sinCopia, red }){
  const id = i => raiz.todos.find(n => n.id === i) ?? null, escucha = (tipo, f) => raiz.addEventListener(tipo, f);
  const observador = tipo => class {
    constructor(avisa){ this.avisa = avisa; }
    // el primer aviso llega solo, en el siguiente cuadro
    observe(){
      apunta.observadores.push({ tipo, avisa: this.avisa });
      reloj.cuadro(() => this.avisa([{ isIntersecting: true }]));
    }
  };
  const serviceWorker = sinCopia === "no existe" ? undefined : { async register(archivo){
    apunta.servicios.push(archivo);
    if (sinCopia) throw new Error(sinCopia);
  } };
  return {
    document: {
      hidden: false, documentElement: raiz.querySelector("html"), getElementById: id, addEventListener: escucha,
      createElement: tag => new Nodo(tag),
      querySelector: sel => raiz.querySelector(sel),
      querySelectorAll: sel => raiz.querySelectorAll(sel),
      get title(){ return raiz.querySelector("title").textContent; },
    },
    navigator: { language: navegador, onLine: conexion, serviceWorker },
    location: { hostname: "ylimecc.github.io", pathname: ruta, href: "https://ylimecc.github.io" + ruta },
    devicePixelRatio: densidad,
    addEventListener: escucha,
    matchMedia: q => ({
      matches: q.includes("reduced-motion") && reducido,
      addEventListener: (_, f) => escucha(q, f),
    }),
    requestAnimationFrame: reloj.cuadro,
    setTimeout: reloj.plazo,
    setInterval: (f, cada) => reloj.plazo(f, cada, cada),
    cancelAnimationFrame: reloj.cancela,
    clearTimeout: reloj.cancela,
    clearInterval: reloj.cancela,
    Image: class {
      async decode(){
        apunta.abiertas.push(this.src);
        if (sinImagen.test(this.src)) throw new Error("no llegó");
        Object.assign(this, medidas(path.join(DOCS, this.src)));
      }
    },
    ResizeObserver: observador("tamaño"),
    IntersectionObserver: observador("a la vista"),
    AudioContext: sinSonido ? undefined : sonido(() => reloj.ahora, apunta.notas, apunta.contextos),
    fetch: async (url, opciones) => {
      apunta.pedidos.push({ url: String(url), ...opciones });
      return red();
    },
  };
}

/* Los guiones de la página, en el orden en que los corre un navegador. */
async function corre(raiz, pagina){
  const guiones = raiz.querySelectorAll("script"), url = s => pathToFileURL(path.join(DOCS, s.src)).href,
    esModulo = s => s.atributos.type === "module";
  for (const s of guiones.filter(s => !esModulo(s)))
    vm.runInThisContext(s.src ? leer(s.src) : s.hijos[0], { filename: s.src ? url(s) : pagina });
  raiz.dispara("DOMContentLoaded");
  for (const s of guiones.filter(esModulo)) await import(`${url(s)}?visita=${++visitas}`);
  await respira();
  raiz.dispara("load");
}

/* Qué se ve y qué se lee, según las hojas de estilo de la página. */
function vista(raiz, reglas){
  const con = {};   // las reglas que declaran cada propiedad
  /* el valor que gana en este nodo, sin contar las reglas de @media */
  const estilo = (n, prop) => (con[prop] ??= reglas.filter(r => prop in r.d && !r.medio))
    .flatMap(r => r.sel.filter(s => coincide(n, s)).map(s => ({ v: r.d[prop], p: peso(s) })))
    .reduce((a, b) => b.p >= a.p ? b : a, { p: -1 }).v;
  /* que ni él ni lo que lo contiene esté escondido */
  const seVe = n => {
    if (!n.tag || n.tag === "documento") return true;
    if ("hidden" in n.atributos || /^(script|style|head)$/.test(n.tag)) return false;
    return estilo(n, "display") !== "none" && seVe(n.padre ?? raiz);
  };
  /* un renglón por bloque, sin lo que está escondido */
  const texto = (n = raiz.querySelector("body")) => {
    if (!n.tag) return decodificar(n).replace(/\s+/g, " ");
    return seVe(n) ? n.hijos.map(h => texto(h)).join("") + (EN_LINEA.test(n.tag) ? "" : "\n") : "";
  };
  return { estilo, seVe, texto };
}

/* Abre una página de docs/ y corre sus guiones. Cada prueba cambia solo lo que le importa de la visita. */
async function abrir(pagina, {
  navegador = "es-MX", conexion = true, reducido = false, semilla = 1,
  ancho = 1000, alto = 560,         // lo que mide el juego
  densidad = 2,                     // pixeles de la pantalla por cada uno de la página
  ruta = "/Bisory/" + pagina,       // la dirección con la que se llegó
  almacen = new Map(),              // el localStorage de la visita; null: el navegador lo bloquea
  cambiar = html => html,           // edita el HTML antes de abrirlo
  red = async () => { throw new TypeError("sin red"); },   // contesta lo que la página pida con fetch
  sinImagen = /^$/,                 // las imágenes que no llegan
  sinSonido = false,                // el navegador no trae AudioContext
  sinCopia = "",                    // "no existe": sin service worker; otro texto: por qué no se registró
} = {}){
  const raiz = Object.assign(new Nodo("documento"), { brincos: 0 });
  raiz.innerHTML = cambiar(leer(pagina));
  for (const n of raiz.querySelectorAll(".juego")) Object.assign(n, { clientWidth: ancho, clientHeight: alto });
  const reloj = new Reloj(),
    apunta = { notas: [], contextos: [], pedidos: [], servicios: [], abiertas: [], observadores: [] };
  const g = ventana(raiz, reloj, apunta, { navegador, conexion, ruta, reducido, densidad, sinImagen, sinSonido, sinCopia,
    red });
  g.window = g;
  for (const [k, value] of Object.entries(g))
    Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get(){
    if (!almacen) throw new Error("SecurityError");
    return { getItem: k => almacen.get(k) ?? null, setItem: (k, v) => almacen.set(k, String(v)) };
  } });
  Math.random = azar(semilla);
  const reglas = raiz.querySelectorAll("link").filter(n => n.atributos.rel === "stylesheet")
    .flatMap(n => leerCss(leer(n.href)));
  await corre(raiz, pagina);

  const ve = vista(raiz, reglas), tecleado = () => raiz.activo ?? raiz.querySelector("body");
  const cambia = (tipo, L) => { for (const o of apunta.observadores) if (o.tipo === tipo) o.avisa(L); };
  return {
    ...apunta, ...ve, raiz, reglas, almacen, respira, id: g.document.getElementById,
    todos: sel => raiz.querySelectorAll(sel),
    uno: sel => raiz.querySelector(sel) ?? assert.fail("no hay " + sel),
    get idioma(){ return raiz.querySelector("html").lang; },
    get titulo(){ return g.document.title; },
    get activo(){ return raiz.activo; },
    get brincos(){ return raiz.brincos; },
    avanzar: reloj.avanza,
    /* veces: cuántos clics cuenta el mouse. Con Enter o espacio sobre el botón, el navegador manda 0 */
    clic(n, veces = 1){
      if (typeof n === "string") n = this.uno(n);
      assert.ok(ve.seVe(n), "nadie puede tocar lo que no se ve");
      raiz.activo = n;
      return n.dispara("click", { detail: veces });
    },
    tecla: (code, datos = {}) => tecleado().dispara("keydown", { code, ...datos }),
    suelta: code => tecleado().dispara("keyup", { code }),
    /* lo que cambia alrededor de la página */
    mide(n, w, h){
      Object.assign(n, { clientWidth: w, clientHeight: h });
      cambia("tamaño", []);
    },
    asoma: si => cambia("a la vista", [{ isIntersecting: si }]),
    esconde(si){
      g.document.hidden = si;
      raiz.dispara("visibilitychange");
    },
    ventana: tipo => raiz.dispara(tipo),
  };
}

module.exports = { DOCS, PAGINAS, Nodo, leer, abrir, respira, lienzo };
