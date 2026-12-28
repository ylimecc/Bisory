/* Un mundo listo para pintarse: el cielo, las capas que pasan cada una a su ritmo, el camino y lo que va enfrente.
   Todo va en pixeles enteros, para que nada tiemble. `v` es lo que se ve: ancho, alto, piso, camara y tiempo. */
import { PAISAJES } from "./hojas.js";
import { modulo } from "./cuentas.js";
import { pintaAire } from "./aire.js";

const RAYO = 520;   // pixeles que mide un rayo de sol

export class Paisaje {
  constructor(mundo, hoja) { Object.assign(this, { mundo, hoja, piezas: PAISAJES[mundo.clave] }); }

  /* Repite una pieza a todo lo ancho. */
  #tira(c, { de, ritmo, deriva = 0 }, y, { ancho, camara, tiempo }) {
    const [, , w, h] = de;
    for (let x = -Math.floor(modulo(camara * ritmo + deriva * tiempo, w)); x < ancho; x += w)
      c.drawImage(this.hoja, ...de, x, y, w, h);
  }

  fondo(c, v) {
    const { cielo, sol, capas, suelo } = this.piezas, [, , w, h] = sol.de;
    this.#tira(c, cielo, v.piso + cielo.y, v);
    c.drawImage(this.hoja, ...sol.de, Math.round(v.ancho * sol.x - w / 2), v.piso + sol.y - h / 2, w, h);
    for (const capa of capas) {
      if (capa.agua) this.#agua(c, v);
      this.#tira(c, capa, v.piso + capa.y, v);
    }
    if (this.mundo.rayos) this.#rayos(c, v);
    this.#tira(c, suelo, v.piso + suelo.y, v);
    pintaAire(c, this.mundo.aire, v);   // por detrás de lo que se esquiva: nada lo tapa
  }
  frente(c, v) {
    const { frente } = this.piezas;
    if (frente) this.#tira(c, frente, v.alto - frente.de[3] + 2, v);
  }

  /* El lago, con el reflejo del sol y olitas. */
  #agua(c, { ancho, piso, camara, tiempo: t }) {
    const { y, alto, claro, hondo, brillo, olas } = this.mundo.agua, arriba = piso + y, sol = ancho * this.piezas.sol.x;
    const raya = (color, x, j, largo, grueso = 1) => {
      c.fillStyle = color;
      c.fillRect(Math.round(x), arriba + j, Math.round(largo), grueso);
    };
    raya(claro, 0, 0, ancho, alto);
    raya(hondo, 0, 12, ancho, alto - 12);
    raya(brillo, 0, 0, ancho);
    for (let j = 1; j < alto; j++) {
      const medio = 7 + j * 1.25 + Math.sin(j * 1.7 + t * 2.4) * 5;
      if (modulo(j * 3 + Math.floor(t * 5), 4) < 3)
        raya(j % 3 ? olas : brillo, sol - medio + Math.sin(t * 1.6 + j * .9) * 3, j,
          medio * 2 * (.55 + .45 * Math.sin(j * 2.3 + t * 3) ** 2));
      if (j % 3 === 1) for (let i = 0; i < 7; i++)
        raya(olas, modulo(i * 97 + j * 53 - camara * .16 + Math.sin(t + j) * 6, ancho + 40) - 20, j, 5 + i * j % 9);
    }
  }
  /* Cinco rayos de sol a cada lado, que se mecen despacio. */
  #rayos(c, { ancho, piso, tiempo }) {
    const { sol } = this.piezas, x = ancho * sol.x, y = piso + sol.y;
    c.fillStyle = this.mundo.rayos;
    for (let i = 0; i < 10; i++) {
      const n = i % 5, largo = i < 5 ? RAYO : -RAYO, giro = .5 + n * .42 + Math.sin(tiempo * .13 + n) * .05,
        abre = .05 + n % 3 * .025;
      c.beginPath();
      c.moveTo(x, y);
      for (const a of [giro - abre, giro + abre]) c.lineTo(x + Math.cos(a) * largo, y + Math.sin(a) * RAYO);
      c.fill();
    }
  }
}
