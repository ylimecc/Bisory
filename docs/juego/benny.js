/* Benny: qué dibujo suyo toca, su paliacate, su sombra y la luz que le da cada mundo. */
import { BENNY } from "./hojas.js";
import { METRO } from "./reglas.js";
import { MUNDOS } from "./mundos.js";
import { cuadro, modulo } from "./cuentas.js";
import { Paliacate } from "./paliacate.js";

/* Al chocar brinca hacia atrás y luego se queda sentado, mareado: segundos, y pixeles de brinco y de retroceso. */
const GOLPE = { dura: .5, brinco: 17, atras: 19 };
const ESTELA = ["#33b5d9", "#f2503f"];   // con turbo deja siluetas de los colores de Bisory
const SOMBRA = { parado: [-7, 33], sentado: [5, 21] };   // su centro y su mitad, en pixeles

/* Qué dibujo toca y cuánto se corre y sube, en pixeles. */
function choque(g, golpe, t) {
  const u = Math.min(1, golpe / GOLPE.dura);
  return { dibujo: u < 1 ? "golpe0" : "sentado" + cuadro(t * 6, 4), dx: -GOLPE.atras * u,
    sube: g.y * METRO * (1 - u * u) + GOLPE.brinco * Math.sin(u * Math.PI) };
}
const parado = t => {   // de vez en cuando parpadea dos veces
  const c = modulo(t, 3.4);
  return c < .14 || c > .3 && c < .4 ? "parpadea0" : "quieto" + cuadro(t * 9, 6);
};
const enAire = vy => vy > 5.1 ? "salta0" : vy > 0 ? "salta1" : vy > -6.2 ? "cae0" : "cae1";
const enPiso = (g, aterriza) => aterriza > 0 ? "aterriza0" : "corre" + cuadro(g.zancada, 8);
function pose(g, estado, { golpe, aterriza, tiempo }) {
  if (!g.vivo) return choque(g, golpe, tiempo);
  const dibujo = estado === "lista" ? parado(tiempo) : g.piso ? enPiso(g, aterriza) : enAire(g.vy);
  return { dibujo, dx: 0, sube: g.y * METRO };
}

/* Una copia de la hoja, teñida. */
function cubre(hoja, color, fuerza) {
  const l = document.createElement("canvas"), c = l.getContext("2d");
  Object.assign(l, { width: hoja.width, height: hoja.height });
  c.drawImage(hoja, 0, 0);
  c.globalCompositeOperation = "source-atop";
  c.globalAlpha = fuerza;
  c.fillStyle = color;
  c.fillRect(0, 0, l.width, l.height);
  return l;
}
/* La hoja con la luz de un mundo y una orilla clara de un pixel, para que Benny se distinga de lo de atrás. */
function ilumina(hoja, { tinte, fuerza, orilla }) {
  const l = document.createElement("canvas"), c = l.getContext("2d"), clara = cubre(hoja, orilla, 1);
  Object.assign(l, { width: hoja.width, height: hoja.height });
  for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.drawImage(clara, x, y);
  c.drawImage(cubre(hoja, tinte, fuerza), 0, 0);
  return l;
}

export class Benny {
  #luces = [];
  #paliacate = new Paliacate();

  constructor(hoja) { Object.assign(this, { hoja, siluetas: ESTELA.map(color => cubre(hoja, color, 1)) }); }

  paso(dt, g, estado, efectos) {
    const { dibujo, dx, sube } = this.pose = pose(g, estado, efectos), [, , , , , , nudoX, nudoY] = BENNY[dibujo];
    const viento = !g.vivo ? 26 : estado === "lista" ? 190 : 190 + g.v * METRO / 2;
    // si se quedara atrás, el paliacate se pararía como antena: al caer un poco, y del todo cuando el tiempo regresa
    this.#paliacate.paso(dt, dx + nudoX, nudoY - Math.round(sube), viento, estado === "regresa" ? 1 : .55);
  }
  #dibuja(c, hoja, X, Y) {   // con un pixel de más por lado, para la orilla
    const [x, y, w, h, izq, arriba] = BENNY[this.pose.dibujo];
    c.drawImage(hoja, x - 1, y - 1, w + 2, h + 2, X + izq - 1, Y + arriba - 1, w + 2, h + 2);
  }
  #sombra(c, X, piso, [centro, mitad]) {   // se encoge cuando sube
    const medio = Math.round(Math.max(13, mitad - this.pose.sube * .17));
    c.fillStyle = "rgba(20,8,28,.3)";
    for (const [quita, y, alto] of [[3, 1, 1], [0, 2, 2], [4, 4, 1]])
      c.fillRect(X + centro - medio + quita, piso + y, (medio - quita) * 2, alto);
  }
  /* X, piso: dónde pisa, en la pantalla. */
  pinta(c, X, piso, { mundo, turbo, alfa }) {
    const { dibujo, dx, sube } = this.pose, x = X + Math.round(dx), y = piso - Math.round(sube);
    const sentado = dibujo.startsWith("sentado");
    this.#sombra(c, x, piso, sentado ? SOMBRA.sentado : SOMBRA.parado);
    if (turbo) for (let i = 3; i; i--) {
      c.globalAlpha = .6 - i * .15;
      this.#dibuja(c, this.siluetas[i % 2], x - i * 10, y);
    }
    c.globalAlpha = alfa;
    const { luz } = MUNDOS[mundo];
    // sentado mira de frente: el paliacate le queda atrás
    if (!sentado) this.#paliacate.pinta(c, X, piso, luz.orilla);
    this.#dibuja(c, this.#luces[mundo] ??= ilumina(this.hoja, luz), x, y);
    c.globalAlpha = 1;
  }
}
