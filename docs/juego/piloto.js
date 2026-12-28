/* El piloto automático: juega la demostración de la portada y, en las pruebas, comprueba que siempre se puede pasar. */
import { SALTO, salta, suelta } from "./reglas.js";

// segundos entre que decide brincar y llega a lo más alto; despega en el cuadro siguiente
const ANTES = SALTO.impulso / SALTO.sube + .015;

export function piloto(g) {
  if (!g.piso) return;   // en el aire no suelta: salto completo
  suelta(g);
  const L = g.cosas.filter(o => !o.roto && o.y < 2 && o.x > g.x);   // lo que sigue, en orden
  if (!L.length) return;
  const juntas = L.filter(o => o.x - L[0].x < 3), centro = (L[0].x + juntas.at(-1).x) / 2;
  if ((centro - g.x) / (g.v + L[0].vx) <= ANTES) salta(g);
}
