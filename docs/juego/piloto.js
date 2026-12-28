/* El piloto automático: juega la demostración de la portada y, en las pruebas, comprueba que siempre se puede pasar. */
import { CAJAS, COCHE, SALTO, salta, suelta } from "./reglas.js";

// segundos entre que decide brincar y llega a lo más alto; despega en el cuadro siguiente
const ANTES = SALTO.impulso / SALTO.sube + .015;

export function piloto(g) {
  if (!g.piso) return;   // en el aire no suelta: salto completo
  suelta(g);
  const estorba = o => !o.roto && o.y < 2 && o.x + CAJAS[o.tipo][0] / 2 > g.x + COCHE[0];
  const L = g.cosas.filter(estorba).sort((p, q) => p.x - q.x);
  if (!L.length) return;
  const juntas = L.filter(o => o.x - L[0].x < 3), centro = (L[0].x + juntas.at(-1).x) / 2;
  if ((centro - g.x) / (g.v + L[0].vx) <= ANTES) salta(g);
}
