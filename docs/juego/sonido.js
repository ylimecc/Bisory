/* El sonido de Benny Runner. Se hace en vivo, con notas y soplidos: no hay archivos de audio.
   La canción y los efectos comparten tono, para que siempre suenen bien juntos. */
const hz = nota => 440 * 2 ** ((nota - 69) / 12);

/* La canción: 8 compases de 16 pasos. En la melodía, «.» deja sonar la nota de antes. */
const PASO = 60 / 108 / 4;
// bajo y tres voces
const ACORDES = [[48, 64, 67, 74], [43, 62, 67, 71], [45, 60, 64, 67], [41, 60, 65, 69], [48, 64, 67, 72],
  [43, 62, 67, 74], [41, 60, 65, 69], [43, 62, 65, 71]];
const MELODIA = `
  76 . . 79 . . 76 . 74 . 72 . . . 67 .   74 . . 79 . . 74 . 71 . . . 67 . 69 71
  72 . . 76 . . 72 . 69 . 71 . 72 . . .   69 . . 72 . . 77 . 76 . 74 . 72 . . .
  76 . . 79 . . 84 . 83 . 79 . . . 76 .   74 . . 79 . . 83 . 81 . 79 . 74 . . .
  72 . . 77 . . 81 . 79 . 77 . . . 72 .   74 . 79 . 83 . 81 . 79 . 74 . 71 . . .
`.trim().split(/\s+/).map(n => n === "." ? 0 : +n);
const MUSICA = .4;                                 // la canción va de fondo: los efectos mandan
const TONOS = [0, 5, 2, -3];                       // cuánto sube o baja la canción en cada mundo
const ESCALA = [72, 74, 76, 79, 81, 84, 86, 88];   // los huesos seguidos van subiendo por aquí

export class Sonido {
  #ac = null;
  #reloj = 0;
  #paso = 0;
  #prox = 0;
  #seguidos = 0;
  #ultimo = 0;

  mundo = 0;

  constructor(prendido) { this.prendido = prendido; }

  /* Los navegadores solo dejan sonar después de un clic o una tecla: se llama desde ahí.
     En iPhone, una llamada también lo detiene. Si el navegador no trae sonido, se juega sin él. */
  despierta() {
    if (!window.AudioContext) return;
    if (!this.#ac) this.#arma();
    if (this.#ac.state !== "running") this.#ac.resume().catch(() => {});
  }
  #arma() {
    const ac = this.#ac = new AudioContext(), pieza = (tipo, ajustes = {}) => {
      const n = ac[`create${tipo}`]();
      for (const [k, v] of Object.entries(ajustes)) n[k].value = v;
      return n;
    };
    this.salida = pieza("Gain", { gain: this.prendido ? 1 : 0 });
    this.musica = pieza("Gain", { gain: 0 });
    this.tapa = pieza("BiquadFilter", { frequency: 7000 });
    this.efectos = pieza("Gain", { gain: 1.4 });
    const eco = ac.createDelay(1), cuanto = pieza("Gain", { gain: .2 }), limite = ac.createDynamicsCompressor();
    eco.delayTime.value = PASO * 3;
    this.musica.connect(this.tapa).connect(this.salida);
    this.efectos.connect(this.salida);
    for (const n of [this.tapa, this.efectos]) n.connect(eco);
    eco.connect(cuanto).connect(this.salida);
    this.salida.connect(limite).connect(ac.destination);
    this.soplo = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = this.soplo.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  cambia() {
    this.prendido = !this.prendido;
    if (this.#ac) this.salida.gain.setTargetAtTime(this.prendido ? 1 : 0, this.#ac.currentTime, .03);
    return this.prendido;
  }

  /* ---------- instrumentos ---------- */
  /* Un tono que baja solo. `f` es la frecuencia, o [inicio, fin] si se desliza. */
  tono(t, f, dura, fuerza, { onda = "sine", ataque = .005, a = this.efectos } = {}) {
    const o = this.#ac.createOscillator(), g = this.#ac.createGain(), [f0, f1 = f0] = [f].flat();
    o.type = onda;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dura);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(fuerza, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0001, t + dura);
    o.connect(g).connect(a);
    o.start(t);
    o.stop(t + dura + .02);
  }
  /* Una tecla de marimba: el golpe trae un tono agudo que se apaga primero. */
  marimba(t, nota, fuerza, { dura = .5, a = this.efectos } = {}) {
    const f = hz(nota + TONOS[this.mundo]);
    this.tono(t, f, dura, fuerza, { a });
    this.tono(t, f * 4, dura * .16, fuerza * .32, { a });
    this.tono(t, f * 2, dura * .4, fuerza * .12, { onda: "triangle", a });
  }
  aire(t, dura, fuerza, f, { tipo = "lowpass", a = this.efectos } = {}) {
    const s = this.#ac.createBufferSource(), q = this.#ac.createBiquadFilter(), g = this.#ac.createGain(),
      [f0, f1 = f0] = [f].flat();
    s.buffer = this.soplo;
    q.type = tipo;
    q.frequency.setValueAtTime(f0, t);
    q.frequency.exponentialRampToValueAtTime(f1, t + dura);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(fuerza, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dura);
    s.connect(q).connect(g).connect(a);
    s.start(t, Math.random() * .3, dura + .02);
  }

  /* ---------- la canción ---------- */
  #compas(t, i) {
    const a = this.musica, [bajo, ...voces] = ACORDES[i >> 4], k = i % 16, nota = MELODIA[i];
    const tono = TONOS[this.mundo];
    if (nota) this.marimba(t, nota, .15, { a });
    if (k % 4 === 2) this.marimba(t, voces[(k >> 2) % 3], .045, { dura: .3, a });
    if ([0, 6, 8, 14].includes(k))
      this.tono(t, hz(bajo + tono + (k === 14 ? 12 : 0)), k ? .24 : .5, .2, { onda: "triangle", ataque: .012, a });
    this.#bateria(t, k, a);
  }
  #bateria(t, k, a) {
    if (k % 8 === 0) this.tono(t, [120, 46], .16, .26, { a });
    if (k % 8 === 4) this.aire(t, .09, .05, 1900, { tipo: "bandpass", a });
    if (k % 2 === 0) this.aire(t, .04, k % 4 ? .022 : .01, 7000, { tipo: "highpass", a });
  }
  agenda(hasta) {
    for (; this.#prox < hasta; this.#prox += PASO) {
      this.#compas(this.#prox, this.#paso);
      this.#paso = (this.#paso + 1) % MELODIA.length;
    }
  }
  toca(desdeCero) {
    const ac = this.#ac;
    if (desdeCero) this.#paso = 0;
    this.calla(.01);
    this.musica.gain.setTargetAtTime(MUSICA, ac.currentTime + .02, .06);
    this.tapa.frequency.setTargetAtTime(7000, ac.currentTime, .12);
    this.#prox = ac.currentTime + .06;
    const sigue = () => this.agenda(ac.currentTime + .2);
    sigue();
    this.#reloj = setInterval(sigue, 60);
  }
  calla(lento = .15) {
    clearInterval(this.#reloj);
    this.musica.gain.cancelScheduledValues(this.#ac.currentTime);
    this.musica.gain.setTargetAtTime(0, this.#ac.currentTime, lento);
  }

  /* ---------- un sonido para cada aviso ---------- */
  static AVISOS = {
    empieza: (s, t) => { s.toca(true); s.#arpegio(t, [67, 72, 76, 79], .05, .14); },
    salto: (s, t) => { s.tono(t, [250, 590], .19, .26); s.aire(t, .14, .06, [900, 3200], { tipo: "bandpass" }); },
    cae: (s, t) => { s.tono(t, [130, 58], .11, .34); s.aire(t, .06, .09, 900); },
    hueso: (s, t) => {
      s.#seguidos = t - s.#ultimo < .8 ? s.#seguidos + 1 : 0;
      s.#ultimo = t;
      s.marimba(t, ESCALA[Math.min(s.#seguidos, ESCALA.length - 1)] + 12, .2, { dura: .36 });
    },
    pelota: (s, t) => {
      s.#arpegio(t, [72, 76, 79, 84, 88], .055, .15);
      s.aire(t, .5, .05, [700, 5200], { tipo: "bandpass" });
    },
    "turbo-fin": (s, t) => s.#arpegio(t, [79, 74, 72], .08, .1),
    empuja: (s, t) => {
      s.tono(t, [210, 60], .2, .4);
      s.aire(t, .12, .16, 1500);
      s.marimba(t + .03, 84, .16, { dura: .25 });
    },
    rebote: (s, t) => { s.tono(t, [300, 880], .22, .24); s.marimba(t + .05, 88, .18, { dura: .3 }); },
    cien: (s, t) => s.#arpegio(t, [84, 91], .09, .1),
    carga: (s, t) => s.#arpegio(t, [76, 79, 84, 91], .08, .15),
    mundo: (s, t) => {
      s.#arpegio(t, [60, 67, 72, 76, 79, 86], .06, .13);
      s.aire(t, .7, .05, [500, 4200], { tipo: "bandpass" });
    },
    record: (s, t) => s.#arpegio(t, [79, 79, 84, 88], .11, .15),
    golpe: (s, t) => {
      s.tapa.frequency.setTargetAtTime(320, t, .05);
      s.tono(t, [170, 42], .36, .5);
      s.aire(t, .2, .3, 700);
    },
    regresa: (s, t) => {
      for (let i = 0; i < 7; i++) s.tono(t + i * .11, [420 + i * 70, 980 + i * 90], .1, .1, { onda: "triangle" });
      s.aire(t, .85, .14, [3600, 700], { tipo: "bandpass" });
    },
    sigue: (s, t) => { s.tapa.frequency.setTargetAtTime(7000, t, .3); s.#arpegio(t, [72, 79], .08, .13); },
    fin: (s, t) => { s.calla(.3); s.#arpegio(t + .1, [79, 76, 72, 67], .15, .14); },
    pausa: s => s.calla(.05),
    reanuda: s => s.toca(false),
  };
  #arpegio(t, notas, cada, fuerza) { notas.forEach((n, i) => this.marimba(t + i * cada, n, fuerza)); }
  avisa(aviso, partida) {
    if (!this.#ac) return;
    this.mundo = partida.vista.mundo;
    Sonido.AVISOS[aviso]?.(this, this.#ac.currentTime + .01);
  }
}
