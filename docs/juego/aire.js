/* Lo que flota en cada mundo: hojas, luciérnagas, nieve o lluvia.
   Dónde va cada cosa depende solo del tiempo y de la cámara: así se pueden ver dos mundos a la vez y, cuando el
   tiempo regresa, todo vuela al revés. */
import { cuadro, dado, modulo } from "./cuentas.js";

const MARGEN = 6;   // pixeles afuera de la pantalla: ahí aparecen y desaparecen
const quieto = () => [0, 0];

/* cuantas: en 480 pixeles de ancho. arrastre: qué tanto las deja atrás la cámara. viento y cae: pixeles por segundo.
   mece: cuánto se apartan de su camino. z, de .5 a 1.5: qué tan cerca está. f: para que no vayan todas iguales. */
const CLASES = {
  hojas: {
    cuantas: 26, arrastre: .9, viento: 18, cae: z => 14 + 16 * z,
    mece: (t, f) => [10 * Math.cos(t * 1.6 + f), 5 * Math.cos(t * 2.3 + f)],
    pinta(c, x, y, { z, f, t }) {   // da vueltas: acostada, abierta, de canto y abierta
      const cara = cuadro(t * 5 + f, 4), lado = z > 1.1 ? 3 : 2;
      if (cara === 0) return c.fillRect(x, y, lado, 1);
      if (cara === 2) return c.fillRect(x, y, 1, lado);
      c.fillRect(x, y, lado, lado - 1);
      c.fillRect(x + 1, y - 1, lado - 1, 1);
    },
  },
  nieve: {
    cuantas: 64, arrastre: .7, viento: 14, cae: z => 20 + 26 * z, mece: quieto,
    pinta(c, x, y, { z }) {
      const lado = z > 1.15 ? 2 : 1;
      c.fillRect(x, y, lado, lado);
    },
  },
  lluvia: {
    cuantas: 70, arrastre: .8, viento: 60, cae: z => 300 + 130 * z, mece: quieto,
    pinta(c, x, y, { z, piso }) {
      c.globalAlpha = .28 + z * .16;
      for (let i = 0; i < 4; i++) c.fillRect(x - i, y + i * 2, 1, 2);
      if (z > 1 && y > piso + 2 && y < piso + 12) c.fillRect(x - 1, piso + 1, 3, 1);   // salpica
    },
  },
  luciernagas: {
    cuantas: 24, arrastre: .5, viento: 0, cae: () => 0,
    mece: (t, f) => [20 * Math.cos(t * .7 + f), 10 * Math.sin(t * .9 + f * 2)],
    pinta(c, x, y, { f, t }) {
      const brilla = Math.sin(t * 1.8 + f);
      if (brilla < .05) return;
      c.globalAlpha = brilla * .3;
      c.fillRect(x - 1, y - 2, 3, 5);
      c.fillRect(x - 2, y - 1, 5, 3);
      c.globalAlpha = brilla;
      c.fillRect(x, y - 1, 1, 3);
      c.fillRect(x - 1, y, 3, 1);
    },
  },
};

export function pintaAire(c, { tipo, colores }, { ancho, alto, piso, camara, tiempo: t, calma }) {
  const { cuantas, arrastre, viento, cae, mece, pinta } = CLASES[tipo];
  const largo = ancho + MARGEN * 2, hondo = alto + MARGEN * 2, n = Math.round(cuantas * ancho / 480 * (calma ? .3 : 1));
  for (let i = 0; i < n; i++) {
    const [x, y, z, f] = [dado(i * 4) * largo, dado(i * 4 + 1) * hondo, .5 + dado(i * 4 + 2), dado(i * 4 + 3) * 9];
    const [dx, dy] = mece(t, f);
    c.fillStyle = colores[i % colores.length];
    pinta(c, Math.round(modulo(x + dx - camara * arrastre * z - viento * t, largo)) - MARGEN,
      Math.round(modulo(y + dy + cae(z) * t, hondo)) - MARGEN, { z, f, t, piso });
  }
  c.globalAlpha = 1;
}
