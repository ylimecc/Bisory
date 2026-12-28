/* Cuentas que usan varios módulos del juego. */
export const entre = (min, v, max) => Math.max(min, Math.min(max, v));
// lo que sobra al dividir, siempre positivo: así el tiempo también puede ir hacia atrás
export const modulo = (a, n) => (a % n + n) % n;
// de n dibujos que se repiten, cuál toca cuando ya van v
export const cuadro = (v, n) => Math.floor(modulo(v, n));
// un número de 0 a 1 que parece al azar, siempre el mismo para el mismo n
export const dado = n => modulo(Math.sin(n * 12.9898) * 43758.5453, 1);
