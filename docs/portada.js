/* La portada: el juego que corre en la ventana, «Guardar replay» y las tres funciones que se prueban con la mano. */
import { Juego } from "./juego/juego.js";

const id = n => document.getElementById(n), ventana = id("ventana"), CALMA = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- la ventana: Benny Runner juega solo hasta que alguien pide jugar ---------- */
const EMOCION = { salto: 14, hueso: 5, rebote: 30, empuja: 26, pelota: 34, carga: 30, mundo: 42, golpe: 60 };   // cuánto sube la barra de ese segundo
const pausa = id("pausa"), juega = id("juega"); let emocion = 0;
const juego = new Juego(id("juego"), { auto: true, numero: "60", teclado: id("juego"), alAvisar: aviso => { emocion += EMOCION[aviso] ?? 0; }, alSalir: () => { marca(); juega.focus({ preventScroll: true }); } });
const marca = () => pausa.setAttribute("aria-pressed", String(juego.partida.pausada));
pausa.addEventListener("click", () => { juego.para(); marca(); });
const centra = () => ventana.scrollIntoView({ block: "center" });
juega.addEventListener("click", () => { juego.jugar(); centra(); });
matchMedia("(orientation:portrait)").addEventListener("change", () => { if (!juego.partida.auto) centra(); });   // giraron el celular a media partida
marca(); juego.abre();

/* ---------- el último minuto: una barra por segundo ---------- */
const alturas = Array.from({ length: 60 }, (_, n) => 26 + 20 * Math.abs(Math.sin(n * 1.7)) + 34 * Math.abs(Math.sin(n * .43)) ** 3), barras = id("barras");
barras.append(...alturas.map((_, n) => { const i = document.createElement("i"); i.style.setProperty("--n", n); return i; }));
const pintaBarras = () => alturas.forEach((h, n) => barras.children[n].style.setProperty("--h", Math.round(h)));
pintaBarras();
setInterval(() => { if (juego.partida.pausada) return; alturas.shift(); alturas.push(Math.min(100, 24 + emocion)); emocion = 0; pintaBarras(); }, 1000);

/* ---------- «Guardar replay»: se prende el minuto, el cuadro pasa al aviso y Benny brinca de gusto ---------- */
const aviso = id("aviso"), foto = id("avisoFoto"), voz = id("voz"), pantalla = ventana.querySelector(".pantalla"); let cierra;
function copia(destino) {   // lo que se ve en este momento, recortado a la forma de `destino`
  const de = juego.pintor.lienzo, r = destino.width / destino.height, w = Math.min(de.width, de.height * r), h = w / r;
  destino.getContext("2d").drawImage(de, (de.width - w) * .2, (de.height - h) * .7, w, h, 0, 0, destino.width, destino.height);
}
function vuela() {   // termina justo donde queda la foto del aviso
  const W = pantalla.clientWidth, H = pantalla.clientHeight, v = document.createElement("canvas"); v.className = "vuela"; v.width = W; v.height = H; copia(v);
  const x = aviso.offsetLeft - aviso.offsetWidth / 2 + foto.offsetLeft, y = aviso.offsetTop + foto.offsetTop, e = Math.max(foto.offsetWidth / W, foto.offsetHeight / H);
  const llega = `translate(${x + (foto.offsetWidth - W * e) / 2}px,${y + (foto.offsetHeight - H * e) / 2}px) scale(${e})`; pantalla.append(v); foto.style.visibility = "hidden";
  v.animate([{ transform: "none", borderRadius: "42px" }, { transform: llega, borderRadius: 14 / e + "px" }], { duration: 560, easing: "cubic-bezier(.5,.02,.14,1)", fill: "forwards" }).finished.then(() => { foto.style.visibility = ""; v.remove(); });
}
/* cuerpo y patas brincan por separado: uno va detrás del marco y las otras, encima */
const celebra = () => [...id("benny").children].forEach(parte => parte.animate([{ translate: "0 0", rotate: "0deg" }, { translate: "0 -26px", rotate: "-2.5deg", offset: .28, easing: "cubic-bezier(.4,0,.9,.6)" }, { translate: "0 5px", rotate: ".6deg", offset: .62 }, { translate: "0 0", rotate: "0deg" }], { duration: 620, delay: 140, easing: "cubic-bezier(.2,.7,.4,1)" }));
function abierto(si) { aviso.classList.toggle("abierto", si); ventana.classList.toggle("guardando", si); voz.textContent = si ? aviso.querySelector(`[lang=${document.documentElement.lang}]`).textContent : ""; }
id("guarda").addEventListener("click", () => {
  copia(foto); abierto(true); clearTimeout(cierra); cierra = setTimeout(() => abierto(false), 3200); if (CALMA) return;
  id("destello").animate([{ opacity: .8 }, { opacity: 0 }], { duration: 420, easing: "ease-out" }); celebra(); vuela();
});

/* ---------- «Estilo retro»: la raya compara la imagen con y sin el efecto ---------- */
const retro = id("retro"), corte = id("corte"), corre = () => retro.style.setProperty("--corte", corte.value + "%"); corte.addEventListener("input", corre); corre();

/* ---------- «Siempre visible»: la chinche pasa la ventana adelante o atrás ---------- */
const fijo = id("fijo"), encima = () => id("encimadas").classList.toggle("atras", !fijo.checked); fijo.addEventListener("change", encima); encima();

/* ---------- «Ventana mini»: se arrastra y se acomoda en la esquina más cercana ---------- */
const flota = id("flota"), mesa = flota.parentElement, texto = mesa.querySelector("p"), lugar = { x: 0, y: 0 }; let toma = null;
const mueve = (x, y) => { Object.assign(lugar, { x, y }); flota.style.translate = `${x}px ${y}px`; };
flota.addEventListener("pointerdown", e => { toma = { x: e.clientX - lugar.x, y: e.clientY - lugar.y, vx: 0, vy: 0, antes: e }; flota.setPointerCapture(e.pointerId); flota.classList.add("agarrada"); });
flota.addEventListener("pointermove", e => {
  if (!toma) return; const { antes } = toma, dt = Math.max(1, e.timeStamp - antes.timeStamp); Object.assign(toma, { vx: (e.clientX - antes.clientX) / dt, vy: (e.clientY - antes.clientY) / dt, antes: e }); mueve(e.clientX - toma.x, e.clientY - toma.y);
});
const suelta = () => {   // la velocidad cuenta: un empujoncito basta para mandarla al otro lado
  if (!toma) return; const izquierda = -(mesa.clientWidth - flota.offsetWidth - 40), arriba = Math.min(0, texto.offsetTop + texto.offsetHeight + 18 - flota.offsetTop), x = lugar.x + toma.vx * 160, y = lugar.y + toma.vy * 160;
  toma = null; flota.classList.remove("agarrada"); mueve(x < izquierda / 2 ? izquierda : 0, arriba < -40 && y < arriba / 2 ? arriba : 0);
};
for (const tipo of ["pointerup", "pointercancel"]) flota.addEventListener(tipo, suelta);
addEventListener("resize", () => mueve(0, 0));

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
