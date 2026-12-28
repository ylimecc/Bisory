/* La portada: el juego que corre en la ventana, «Guardar replay» y las tres funciones que se prueban con la mano. */
import { Juego } from "./juego/juego.js";

const id = n => document.getElementById(n), ventana = id("ventana");
const CALMA = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- la ventana: Benny Runner juega solo hasta que alguien pide jugar ---------- */
// cuánto sube la barra de ese segundo
const EMOCION = { salto: 14, hueso: 5, rebote: 30, empuja: 26, pelota: 34, carga: 30, mundo: 42, golpe: 60 };
const pausa = id("pausa"), juega = id("juega"), caja = id("juego"), mando = ventana.querySelector(".mando");
let emocion = 0;
const juego = new Juego(caja, {
  auto: true, teclado: caja,
  tapa: () => mando.offsetHeight && caja.offsetHeight - mando.offsetTop,   // al jugar no hay barra
  alAvisar: aviso => { emocion += EMOCION[aviso] ?? 0; },
  alSalir: () => { marca(); juega.focus({ preventScroll: true }); },
});
const marca = () => pausa.setAttribute("aria-pressed", String(juego.partida.pausada));
const centra = () => ventana.scrollIntoView({ block: "center" });
pausa.addEventListener("click", () => { juego.para(); marca(); });
juega.addEventListener("click", () => { juego.jugar(); centra(); });
// giraron el celular a media partida
matchMedia("(orientation:portrait)").addEventListener("change", () => { if (!juego.partida.auto) centra(); });
marca();
juego.abre();

/* ---------- el último minuto: una barra por segundo ---------- */
const barras = id("barras");
const ola = n => 26 + 20 * Math.abs(Math.sin(n * 1.7)) + 34 * Math.abs(Math.sin(n * .43)) ** 3;
const alturas = Array.from({ length: 60 }, (_, n) => ola(n));
barras.append(...alturas.map((_, n) => {
  const i = document.createElement("i");
  i.style.setProperty("--n", n);
  return i;
}));
const pintaBarras = () => alturas.forEach((h, n) => barras.children[n].style.setProperty("--h", Math.round(h)));
pintaBarras();
setInterval(() => {
  if (juego.partida.pausada) return;
  alturas.shift();
  alturas.push(Math.min(100, 24 + emocion));
  emocion = 0;
  pintaBarras();
}, 1000);

/* ---------- «Guardar replay»: se prende el minuto, el cuadro pasa al aviso y Benny brinca de gusto ---------- */
const aviso = id("aviso"), foto = id("avisoFoto"), voz = id("voz"), pantalla = ventana.querySelector(".pantalla");
let cierra;
/* Lo que se ve en este momento, recortado a la forma de `destino`. */
function copia(destino) {
  const { lienzo } = juego.pintor, { width, height } = destino;
  const w = Math.min(lienzo.width, lienzo.height * width / height), h = w * height / width;
  const x = (lienzo.width - w) * .2, y = (lienzo.height - h) * .7, ctx = destino.getContext("2d");
  ctx.imageSmoothingEnabled = width < w;   // al agrandarlo, cada pixel sigue siendo un cuadrito
  ctx.drawImage(lienzo, x, y, w, h, 0, 0, width, height);
}
/* El cuadro se encoge hasta quedar justo donde va la foto del aviso. */
function vuela() {
  const ancho = pantalla.clientWidth, alto = pantalla.clientHeight, cuadro = document.createElement("canvas");
  cuadro.className = "vuela";
  cuadro.width = ancho;
  cuadro.height = alto;
  copia(cuadro);
  const escala = Math.max(foto.offsetWidth / ancho, foto.offsetHeight / alto);
  const x = aviso.offsetLeft - aviso.offsetWidth / 2 + foto.offsetLeft + (foto.offsetWidth - ancho * escala) / 2;
  const y = aviso.offsetTop + foto.offsetTop + (foto.offsetHeight - alto * escala) / 2;
  pantalla.append(cuadro);
  foto.style.visibility = "hidden";
  const viaje = cuadro.animate([
    { transform: "none", borderRadius: "42px" },
    { transform: `translate(${x}px,${y}px) scale(${escala})`, borderRadius: 14 / escala + "px" },
  ], { duration: 560, easing: "cubic-bezier(.5,.02,.14,1)", fill: "forwards" });
  viaje.finished.then(() => { foto.style.visibility = ""; cuadro.remove(); });
}
/* Cuerpo y patas brincan por separado: uno va detrás del marco y las otras, encima. */
function celebra() {
  for (const parte of id("benny").children) parte.animate([
    { translate: "0 0", rotate: "0deg" },
    { translate: "0 -26px", rotate: "-2.5deg", offset: .28, easing: "cubic-bezier(.4,0,.9,.6)" },
    { translate: "0 5px", rotate: ".6deg", offset: .62 },
    { translate: "0 0", rotate: "0deg" },
  ], { duration: 620, delay: 140, easing: "cubic-bezier(.2,.7,.4,1)" });
}
function abierto(si) {
  aviso.classList.toggle("abierto", si);
  ventana.classList.toggle("guardando", si);
  voz.textContent = si ? aviso.querySelector(`[lang=${document.documentElement.lang}]`).textContent : "";
}
id("guarda").addEventListener("click", () => {
  copia(foto);
  abierto(true);
  clearTimeout(cierra);
  cierra = setTimeout(() => abierto(false), 3200);
  if (CALMA) return;
  id("destello").animate([{ opacity: .8 }, { opacity: 0 }], { duration: 420, easing: "ease-out" });
  celebra();
  vuela();
});

/* ---------- «Estilo retro»: la raya compara la imagen con y sin el efecto ---------- */
const retro = id("retro"), corte = id("corte");
const corre = () => retro.style.setProperty("--corte", corte.value + "%");
corte.addEventListener("input", corre);
corre();

/* ---------- «Siempre visible»: la chinche pasa la ventana adelante o atrás ---------- */
const fijo = id("fijo"), encima = () => id("encimadas").classList.toggle("atras", !fijo.checked);
fijo.addEventListener("change", encima);
encima();

/* ---------- «Ventana mini»: se arrastra y se acomoda en la esquina más cercana ---------- */
const flota = id("flota"), mesa = flota.parentElement, texto = mesa.querySelector("p"), lugar = { x: 0, y: 0 };
let toma = null;
const mueve = (x, y) => { Object.assign(lugar, { x, y }); flota.style.translate = `${x}px ${y}px`; };
flota.addEventListener("pointerdown", e => {
  toma = { x: e.clientX - lugar.x, y: e.clientY - lugar.y, vx: 0, vy: 0, antes: e };
  flota.setPointerCapture(e.pointerId);
  flota.classList.add("agarrada");
});
/* La velocidad cuenta: un empujoncito basta para mandarla al otro lado. */
const suelta = () => {
  if (!toma) return;
  const izquierda = -(mesa.clientWidth - flota.offsetWidth - 40);
  const arriba = Math.min(0, texto.offsetTop + texto.offsetHeight + 18 - flota.offsetTop);
  const x = lugar.x + toma.vx * 160, y = lugar.y + toma.vy * 160;
  toma = null;
  flota.classList.remove("agarrada");
  mueve(x < izquierda / 2 ? izquierda : 0, arriba < -40 && y < arriba / 2 ? arriba : 0);
};
flota.addEventListener("pointermove", e => {
  if (!toma) return;
  if (!e.buttons) return suelta();   // la soltaron fuera del navegador
  const { antes } = toma, dt = Math.max(1, e.timeStamp - antes.timeStamp);
  Object.assign(toma, { vx: (e.clientX - antes.clientX) / dt, vy: (e.clientY - antes.clientY) / dt, antes: e });
  mueve(e.clientX - toma.x, e.clientY - toma.y);
});
for (const tipo of ["pointerup", "pointercancel"]) flota.addEventListener(tipo, suelta);
addEventListener("resize", () => mueve(0, 0));
