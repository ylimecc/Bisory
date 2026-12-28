/* La cinta del replay: guarda los últimos segundos de la partida y sabe hasta dónde regresar después de un golpe. */
import { copia } from "./reglas.js";

/* Nada que brincar en los próximos segundos: da tiempo de reaccionar. Lo que pasa por arriba y lo que ya quedó atrás
   no cuentan. */
const despejado = g => g.cosas.every(o => o.roto || o.y > 2 || o.x < g.x - 2
  || (o.x - g.x) / (g.v + o.vx) >= Cinta.AIRE);

export class Cinta {
  static SEGUNDOS = 4;   // cuánto guarda
  static AIRE = .9;      // segundos libres al regresar
  static ATRAS = 1.6;    // regresa por lo menos esto, para que se note
  cuadros = [];

  graba(g) {
    this.cuadros.push(copia(g));
    while (g.t - this.cuadros[0].t > Cinta.SEGUNDOS) this.cuadros.shift();
  }

  /* Los cuadros del golpe hacia atrás y la partida donde se retoma, con un replay menos.
     Si no hay un momento despejado, regresa lo mismo y da unos segundos de gracia. */
  regresa(g) {
    const busca = sirve => this.cuadros.findLastIndex(c => c.piso && g.t - c.t >= Cinta.ATRAS && sirve(c));
    const libre = busca(despejado);
    const cuadros = this.cuadros.splice(libre < 0 ? Math.max(0, busca(() => true)) : libre).reverse();
    const llega = copia(cuadros.at(-1));
    llega.replays = g.replays - 1;
    llega.tecla = false;
    if (libre < 0) llega.gracia = 2;
    return { cuadros, llega };
  }
}
