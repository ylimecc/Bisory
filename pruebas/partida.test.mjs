/* Pruebas de la sesión de juego de Benny Runner: qué pasa al pulsar, al chocar, al regresar el tiempo y al terminar. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { Partida } from "../docs/juego/partida.js";
import { Cinta } from "../docs/juego/cinta.js";
import { piloto } from "../docs/juego/piloto.js";
import { suelta, tope } from "../docs/juego/reglas.js";

const DT = 1 / 60;
function nueva(opciones = {}) {
  const avisos = [], p = new Partida({ ancho: 14, record: 0, auto: false, semilla: () => 5,
    avisa: a => avisos.push(a), ...opciones });
  return { p, avisos };
}
/* Deja pasar el tiempo; juega: si Benny brinca lo que haga falta o se deja chocar. */
function pasa(p, seg, { juega = false, hasta = () => false } = {}) {
  for (let i = 0; i < seg / DT; i++) {
    if (hasta(p)) return i * DT;
    if (p.estado === "corre") (juega ? piloto : suelta)(p.g);
    p.paso(DT);
  }
  return seg;
}
const es = estado => p => p.estado === estado;

test("espera quieta hasta que alguien pulsa; al pulsar, arranca y brinca", () => {
  const { p, avisos } = nueva();
  pasa(p, 3);
  assert.equal(p.estado, "lista");
  assert.equal(p.vista.x, 0);
  p.pulsa();
  pasa(p, .1);
  assert.equal(p.estado, "corre");
  assert.ok(p.vista.y > .5);
  assert.deepEqual(avisos.slice(0, 2), ["empieza", "salto"]);
});
test("al chocar con un replay guardado, el tiempo regresa y se sigue jugando con uno menos", () => {
  const { p, avisos } = nueva();
  p.pulsa();
  pasa(p, 30, { hasta: es("golpe") });
  const golpe = p.vista.t, x = p.vista.x;
  assert.equal(p.g.replays, 1);
  assert.ok(pasa(p, 2, { hasta: es("regresa") }) > .3, "se alcanza a ver el golpe");
  let antes = golpe;
  const dura = pasa(p, 5, { hasta: p => {
    assert.ok(p.vista.t <= antes); antes = p.vista.t; return p.estado === "corre";
  } });
  assert.ok(dura > .6 && dura < Cinta.SEGUNDOS / 2, `regresar tarda ${dura.toFixed(2)} s`);
  assert.ok(p.vista.t < golpe && p.vista.x < x);
  assert.equal(p.g.replays, 0);
  assert.equal(p.g.vivo, true);
  pasa(p, 40, { juega: true });
  assert.equal(p.estado, "corre");
  for (const a of ["golpe", "regresa", "sigue"]) assert.equal(avisos.filter(b => b === a).length, 1, a);
  assert.ok(!avisos.includes("fin"));
});
test("tras un primer brinco largo, chocar con lo primero que sale regresa hasta la salida", () => {
  const { p } = nueva();
  const espera = estado => { for (let i = 0; i < 5 / DT && p.estado !== estado; i++) p.paso(DT); };
  p.pulsa();   // y no suelta: el brinco más largo
  espera("regresa");
  assert.ok(p.g.t < 4, "ese primer golpe llega pronto");
  espera("corre");
  assert.equal(p.g.t, 0);
  assert.equal(p.g.x, 0);
});
test("al retomar, el juego arranca lento y toma su paso", () => {
  const { p } = nueva();
  p.pulsa();
  pasa(p, 60, { hasta: es("regresa") });
  pasa(p, 5, { hasta: es("corre") });
  const avance = () => { const t = p.g.t; p.paso(DT); return (p.g.t - t) / DT; };
  assert.ok(avance() < .6);
  pasa(p, 1.2, { juega: true });
  assert.ok(avance() > .99);
});
test("sin replays, el golpe termina la partida y guarda el récord solo si se supera", () => {
  const { p, avisos } = nueva({ record: 30 });
  p.pulsa();
  p.g.replays = 0;
  pasa(p, 30, { hasta: es("fin") });
  assert.equal(p.estado, "fin");
  assert.equal(avisos.filter(a => a === "fin").length, 1);
  const puntos = p.g.puntos;
  assert.ok(puntos < 30);
  assert.equal(p.record, 30);
  assert.equal(p.nuevoRecord, false);
  pasa(p, 1);
  p.pulsa();
  assert.equal(p.estado, "corre");
  p.g.replays = 0;
  p.g.extra = 90;
  pasa(p, 30, { hasta: es("fin") });
  assert.equal(p.record, p.g.puntos);
  assert.ok(p.record > 90);
  assert.equal(p.nuevoRecord, true);
});
test("la tecla que venías apretando no reinicia el juego al perder", () => {
  const { p } = nueva();
  p.pulsa();
  p.g.replays = 0;
  pasa(p, 30, { hasta: es("fin") });
  p.pulsa();
  assert.equal(p.estado, "fin");
  pasa(p, .6);
  p.pulsa();
  assert.equal(p.estado, "corre");
  assert.ok(p.g.t < .1);
  assert.equal(p.g.replays, 1);
});
test("al terminar, el golpe se queda un momento a la vista y la repetición empieza por el principio", () => {
  const { p } = nueva();
  p.pulsa();
  pasa(p, 14, { juega: true });
  p.g.replays = 0;
  pasa(p, 30, { hasta: es("fin") });
  const quieta = pasa(p, 9, { hasta: p => p.vista !== p.g }), t0 = p.vista.t;
  assert.ok(quieta > 1.5 && quieta < 1.7, `${quieta} s`);
  assert.ok(p.g.t - t0 > Cinta.SEGUNDOS - .1, `empieza ${(p.g.t - t0).toFixed(2)} s antes del golpe`);
  pasa(p, 2);
  assert.ok(Math.abs(p.vista.t - t0 - 1.4) < .1, "se repite un poco más lento");
  const falta = pasa(p, 9, { hasta: p => p.vista === p.g });
  assert.ok(falta > 3 && falta < 4, `${falta} s`);
  const otra = pasa(p, 9, { hasta: p => p.vista !== p.g });
  assert.ok(otra > 1.5 && otra < 1.7, "descansa entre una y otra");
});
test("al terminar se repite la última jugada, del principio al golpe, una y otra vez", () => {
  const { p } = nueva();
  p.pulsa();
  pasa(p, 14, { juega: true });
  p.g.replays = 0;
  pasa(p, 30, { hasta: es("fin") });
  const golpe = p.g.t;
  let vueltas = 0, antes = 0;
  pasa(p, 24, { hasta: p => {
    const t = p.vista.t;
    assert.ok(t <= golpe && t >= golpe - Cinta.SEGUNDOS - .1);
    if (t < antes - 1) vueltas++;
    antes = t;
  } });
  assert.ok(vueltas >= 2, `${vueltas} vueltas`);
});
test("la pausa detiene todo, también a medio regreso; pulsar la quita y no hace brincar", () => {
  const { p, avisos } = nueva();
  p.pausa();
  assert.equal(p.pausada, false, "sin empezar no hay qué pausar");
  p.pulsa();
  pasa(p, 1, { juega: true });
  p.pausa();
  assert.equal(p.pausada, true);
  const t = p.vista.t;
  pasa(p, 5);
  assert.equal(p.vista.t, t);
  p.pulsa();
  assert.equal(p.pausada, false);
  pasa(p, .1);
  assert.equal(p.vista.y, 0);
  assert.deepEqual(avisos.filter(a => /pausa|reanuda/.test(a)), ["pausa", "reanuda"]);
  pasa(p, 60, { hasta: es("regresa") });
  pasa(p, .1);
  p.pausa();
  const r = p.vista.t;
  pasa(p, 5);
  assert.equal(p.vista.t, r);
  p.pausa();
  assert.equal(p.pausada, false);
  pasa(p, 5, { hasta: es("corre") });
  assert.equal(p.estado, "corre");
});
test("pausar a medio salto no lo corta: al seguir, Benny llega igual de alto", () => {
  const cima = pausa => {
    const { p } = nueva();
    let alto = 0;
    p.pulsa();
    for (let i = 0; i < 80; i++) {
      if (pausa && i === 8) { p.pausa(); p.suelta(); p.pausa(); }   // soltó la tecla durante la pausa
      p.paso(DT);
      alto = Math.max(alto, p.vista.y);
    }
    return alto;
  };
  assert.equal(cima(true), cima(false));
});
test("pulsar mientras choca o regresa no guarda un brinco para después", () => {
  const { p } = nueva();
  p.pulsa();
  pasa(p, 30, { hasta: es("golpe") });
  p.pulsa();
  pasa(p, 5, { hasta: es("regresa") });
  p.pulsa();
  pasa(p, 5, { hasta: es("corre") });
  pasa(p, .2);
  assert.equal(p.vista.y, 0);
});
test("en automático juega solo, sin ayuda ni golpes, y no obedece a nadie", () => {
  const { p, avisos } = nueva({ auto: true });
  for (let i = 0; i < 120 / DT; i++) {
    if (i % 50 === 0) p.pulsa();
    if (i % 70 === 0) p.suelta();
    p.paso(DT);
  }
  assert.ok(!avisos.includes("golpe"));
  assert.equal(p.estado, "corre");
  assert.ok(p.g.t > 110);
});
test("al cambiar de tamaño, la partida se ajusta y un golpe después todavía se puede regresar", () => {
  const { p } = nueva({ ancho: 17 });
  p.pulsa();
  pasa(p, 20, { juega: true });
  p.mide(9);
  assert.equal(p.vista.ancho, 9);
  pasa(p, 30, { hasta: es("golpe") });
  pasa(p, 5, { hasta: es("corre") });
  assert.equal(p.estado, "corre");
  assert.equal(p.g.ancho, 9);
  pasa(p, 30, { juega: true });
  assert.equal(p.estado, "corre");
});
test("si la pantalla cambia justo al chocar, el tiempo regresa igual y la jugada se repite", () => {
  for (const [replays, sigue] of [[1, "corre"], [0, "fin"]]) {
    const { p } = nueva({ ancho: 17 });
    p.pulsa();
    pasa(p, 5, { juega: true });
    p.mide(16.9);
    Object.assign(p.g, { replays, piso: true, y: 0, cosas: [{ tipo: "hidrante", x: p.g.x + 1, y: 0, vx: 0 }] });
    p.paso(DT);
    assert.equal(p.estado, "golpe");
    pasa(p, 5, { hasta: es(sigue) });
    assert.equal(p.estado, sigue);
    pasa(p, 3, { juega: true });
    assert.equal(p.estado, sigue);
  }
});
test("si giras el celular mientras choca o regresa, la partida se retoma a la velocidad de la pantalla nueva", () => {
  for (const cuando of ["golpe", "regresa"]) {
    const { p } = nueva({ ancho: 17 });
    p.pulsa();
    pasa(p, 40, { juega: true });
    pasa(p, 30, { hasta: es(cuando) });
    const { t } = p.g;
    p.mide(9);
    pasa(p, 5, { hasta: es("corre") });
    assert.ok(p.g.t < t, "sí regresó");
    assert.equal(p.g.ancho, 9);
    pasa(p, 30, { juega: true });
    assert.equal(p.estado, "corre");
    assert.ok(p.g.v <= tope(9), `${p.g.v} m/s`);
  }
});
test("un empate no es récord nuevo, y cada partida es distinta", () => {
  const juega = opciones => {
    const { p } = nueva(opciones);
    p.pulsa();
    p.g.replays = 0;
    pasa(p, 40, { hasta: es("fin") });
    return p;
  }, { puntos } = juega().g;
  assert.equal(juega({ record: puntos }).nuevoRecord, false);
  assert.equal(juega({ record: puntos - 1 }).nuevoRecord, true);
  const camino = () => {
    const { p } = nueva({ semilla: undefined });
    p.pulsa();
    pasa(p, 3);
    return JSON.stringify(p.g.cosas);
  };
  // dos pueden empezar igual por casualidad; doce seguidas, no
  assert.ok(new Set(Array.from({ length: 12 }, camino)).size > 1);
});
