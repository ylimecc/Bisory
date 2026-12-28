/* Las dos puntas del paliacate de Benny: cuerdas que el viento empuja hacia atrás.
   Sus puntos van en pixeles, contados desde donde pisa Benny. */
const PUNTOS = 8, LARGO = 5.6;   // de cada cuerda; y los pixeles entre uno y otro
const PASO = 1 / 60;             // segundos
const SALTO = 40;                // si el nudo se mueve más que esto de golpe, la cuerda va con él
const COLORES = [["#c23030", "#e0443a"], ["#f2503f", "#ff8d73"]], BORDE = "#5a1420";
const grueso = f => f < .1 || f > .93 ? 3 : f < .5 ? 4 : 5;   // f: qué tan cerca de la punta, de 0 a 1
/* Pinta muchas cajas de un solo trazo. */
function llena(c, color, cajas) {
  c.fillStyle = color;
  c.beginPath();
  for (const q of cajas) c.rect(...q);
  c.fill();
}

class Punta {
  puntos = Array.from({ length: PUNTOS }, (_, i) => ({ x: -i * LARGO, y: i, ax: -i * LARGO, ay: i }));
  constructor(fase) { this.fase = fase; }

  ata(x, y, junto) {
    const [nudo] = this.puntos, brinca = Math.hypot(x - nudo.x, y - nudo.y) > SALTO;
    const [dx, dy] = [x - nudo.x, y - nudo.y].map(d => brinca ? d : d * junto);
    for (const q of this.puntos) { q.x += dx; q.y += dy; q.ax += dx; q.ay += dy; }
    Object.assign(nudo, { x, y });
    this.#descansa();
  }
  paso(viento, t) {
    this.puntos.forEach((q, i) => { if (i) this.#vuela(q, i, viento, t); });
    for (let vuelta = 0; vuelta < 6; vuelta++) this.#estira();
    this.#descansa();
  }
  #descansa() {   // sobre el lomo: nunca asoma por la panza
    const [nudo] = this.puntos;
    this.puntos.forEach((q, i) => { q.y = Math.min(q.y, nudo.y + 2 + i * .5); });
  }
  #vuela(q, i, viento, t) {
    const sube = 330 - viento * 2.1 + Math.sin(t * 10 - i * .9 + this.fase) * (240 + viento * 4.2);
    const x = q.x + (q.x - q.ax) * .88 - viento * 7 * PASO ** 2, y = q.y + (q.y - q.ay) * .88 + sube * PASO ** 2;
    Object.assign(q, { ax: q.x, ay: q.y, x, y });
  }
  /* Deja cada punto a su distancia del anterior. El primero no se mueve: es el nudo. */
  #estira() {
    for (let i = 1; i < PUNTOS; i++) {
      const a = this.puntos[i - 1], q = this.puntos[i], dx = q.x - a.x, dy = q.y - a.y, d = Math.hypot(dx, dy) || 1;
      const sobra = (d - LARGO) / d, parte = i > 1 ? .5 : 0;
      a.x += dx * sobra * parte;
      a.y += dy * sobra * parte;
      q.x -= dx * sobra * (1 - parte);
      q.y -= dy * sobra * (1 - parte);
    }
  }
  /* La cuerda como cuadritos encimados: x, y, lado y qué tan cerca de la punta van. */
  get cuadritos() {
    return this.puntos.slice(1).flatMap((q, i) => Array.from({ length: 9 }, (_, u) => {
      const a = this.puntos[i], f = (i + u / 9) / (PUNTOS - 1);
      return [a.x + (q.x - a.x) * u / 9, a.y + (q.y - a.y) * u / 9, grueso(f), f];
    }));
  }
}

export class Paliacate {
  #puntas = [new Punta(0), new Punta(1.9)];
  #reloj = 0;
  #falta = 0;

  /* x, y: dónde va el nudo. viento: pixeles por segundo. junto: qué tanto se mueve toda la cuerda con él. */
  paso(dt, x, y, viento, junto) {
    this.#puntas.forEach((p, i) => p.ata(x, y + i, junto));
    for (this.#falta += dt; this.#falta >= PASO; this.#falta -= PASO) {
      this.#reloj += PASO;
      for (const p of this.#puntas) p.paso(viento, this.#reloj);
    }
  }
  /* X, Y: dónde pisa Benny, en la pantalla. luz: el color de su orilla en ese mundo. */
  pinta(c, X, Y, luz) {
    const puntas = this.#puntas.map(p => p.cuadritos), caja = ([x, y, k], mas) =>
      [X + Math.round(x - k / 2) - mas, Y + Math.round(y - k / 2) - mas, k + mas * 2, k + mas * 2];
    llena(c, luz, puntas.flat().flatMap(q => {   // con las esquinas recortadas
      const [x, y, k] = caja(q, 2);
      return [[x + 1, y, k - 2, k], [x, y + 1, k, k - 2]];
    }));
    puntas.forEach((L, i) => {
      const [lleno, claro] = COLORES[i];
      llena(c, BORDE, L.map(q => caja(q, 1)));
      llena(c, lleno, L.map(q => caja(q, 0)));
      llena(c, claro, L.filter(([, , , f]) => f > .12 && f < .94).map(q => [...caja(q, 0).slice(0, 2), 1, 1]));
    });
  }
}
