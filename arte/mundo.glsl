#version 300 es
// Los mundos de Benny Runner, vistos de lado. Cada imagen es una PIEZA de un MUNDO: una capa del paisaje, que se repite cada PER
// metros sin que se note la unión, o un objeto suelto. Donde no hay nada, queda transparente. pinta.py define PIEZA y MUNDO.
precision highp float;
uniform vec2 R, ESQ, CORRE; uniform float MPP, PER, GIRO; uniform int NS;   // ESQ: esquina de abajo a la izquierda, en metros. MPP: metros por pixel. GIRO: momento de la animación, de 0 a 1
out vec4 sale;
const float PI = 3.14159265, TAU = 6.2831853, PIC = .28;   // PIC: cuánto mira la cámara hacia abajo
const vec3 ARRIBA = vec3(0, cos(PIC), sin(PIC)), FRENTE = vec3(0, -sin(PIC), cos(PIC));
// piezas del paisaje, de atrás para adelante
#define MONTES 1
#define NUBE 2
#define LEJOS 3
#define MEDIO 4
#define PISTA 5
// objetos
#define COCHE 10
#define RUEDA 11
#define HIDRANTE 12
#define CONO 13
#define VALLA 14
#define PALOMA 15
#define HUESO 16
#define PELOTA 17
#define MARCO 18
// mundos
#define PARQUE 0
#define PLAYA 1
#define NIEVE 2
#define CIUDAD 3
// materiales
#define M_SUELO 1.
#define M_CAMINO 2.
#define M_RIEL_ROJO 3.
#define M_RIEL_AZUL 4.
#define M_PILAR 5.
#define M_HOJA 6.
#define M_TRONCO 7.
#define M_NUBE 8.
#define M_MATA 9.
#define M_TELA 10.
#define M_EDIFICIO 11.
#define M_FOCO 12.
#define M_AGUA 13.
#define M_FLOR 14.
#define M_ROJO 20.
#define M_CREMA 21.
#define M_CONO 22.
#define M_HUESO 23.
#define M_VALLA 24.
#define M_BLANCO 25.
#define M_TINTA 26.
#define M_PLUMA 27.
#define M_PICO 28.
#define M_PELOTA 29.
#define M_COCHE 30.
#define M_FARO 31.
#define M_LLANTA 32.
#define M_MARCO 33.
#define M_BRILLA 34.
#define M_NADA 36.

// ---------- formas ----------
float azar(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float suma(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float resta(float a, float b, float k) { return -suma(-a, b, k); }   // a menos b, con la orilla redondeada
mat2 gira(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float caja(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float caja3(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float capsula(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r; }
float cilindro(vec3 p, float r, float h, float e) { return caja(vec2(length(p.xz), p.y), vec2(r, h), e); }
float elipse(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / b; }
vec2 menor(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
float onda(float x, float k, float f) { return sin(TAU * k * x / PER + f); }   // k entero: así la capa se repite sin costura

// ---------- luz y colores de cada mundo ----------
vec3 pantalla(int h) { return vec3(h >> 16 & 255, h >> 8 & 255, h & 255) / 255.; }   // el color tal como se ve
vec3 rgb(int h) { return pow(pantalla(h), vec3(2.2)); }                              // el mismo, para calcular luz
#if MUNDO == PARQUE     // media mañana
  #define LUZ vec3(1.95, 1.78, 1.45)
  #define AIRE vec3(.50, .64, .95)
  #define PISO vec3(.40, .46, .34)
  #define NEBLINA pantalla(0xd6ebff)
  #define SUELO0 rgb(0x1f8f63)
  #define SUELO1 rgb(0x86cf6e)
  #define MONTE0 pantalla(0x8fc4ea)
  #define MONTE1 pantalla(0x9fb8f2)
  #define HOJAS(h) (h < .3 ? rgb(0x14857a) : h < .52 ? rgb(0x1f9a66) : h < .66 ? rgb(0xf59aa8) : h < .82 ? rgb(0xf7c95c) : rgb(0x5cb85f))
  #define CAMINO0 rgb(0xfdf4e8)
  #define CAMINO1 rgb(0xc7e3f2)
#elif MUNDO == PLAYA    // atardecer rosa
  #define LUZ vec3(2.10, 1.52, 1.22)
  #define AIRE vec3(.60, .56, .92)
  #define PISO vec3(.62, .46, .42)
  #define NEBLINA pantalla(0xffd9d2)
  #define SUELO0 rgb(0xe7b59a)
  #define SUELO1 rgb(0xfbe6cf)
  #define MONTE0 pantalla(0xf0a0b4)
  #define MONTE1 pantalla(0xb493d8)
  #define HOJAS(h) (h < .5 ? rgb(0x12907c) : rgb(0x2aa86a))
  #define CAMINO0 rgb(0xf6d9bd)
  #define CAMINO1 rgb(0xd9a98c)
#elif MUNDO == NIEVE    // tarde fría, con sol bajito
  #define LUZ vec3(1.85, 1.68, 1.55)
  #define AIRE vec3(.50, .66, 1.05)
  #define PISO vec3(.46, .56, .80)
  #define NEBLINA pantalla(0xe2edff)
  #define SUELO0 rgb(0xb9cff0)
  #define SUELO1 rgb(0xfafcff)
  #define MONTE0 pantalla(0x86aeea)
  #define MONTE1 pantalla(0x9db6f0)
  #define HOJAS(h) (h < .5 ? rgb(0x1b7d86) : rgb(0x2c9189))
  #define CAMINO0 rgb(0xeef5ff)
  #define CAMINO1 rgb(0xa9d3ee)
#else                   // ciudad, de noche
  #define LUZ vec3(.52, .66, .95)
  #define AIRE vec3(.20, .27, .44)
  #define PISO vec3(.10, .16, .26)
  #define NEBLINA pantalla(0x16294a)
  #define SUELO0 rgb(0x17324a)
  #define SUELO1 rgb(0x23506a)
  #define MONTE0 pantalla(0x14263f)
  #define MONTE1 pantalla(0x1d3352)
  #define HOJAS(h) (h < .5 ? rgb(0x1c7f8c) : rgb(0x2f9f8a))
  #define CAMINO0 rgb(0x2b3a58)
  #define CAMINO1 rgb(0x8fd8ee)
#endif
const vec3 SOL = normalize(vec3(-.52, .70, -.42)), CONTRA = normalize(vec3(.65, .35, .75));

// ---------- paisaje ----------
float paso; vec3 cual;   // paso: cuánto se puede avanzar sin saltarse nada. cual: casilla y azar del adorno más cercano
float suelo(vec2 q) {
#if PIEZA == PISTA
  return -.80 + .06 * onda(q.x, 3., 1.) + .04 * onda(q.x, 7., q.y * .8) - .10 * smoothstep(-2., -7., q.y);
#elif PIEZA == LEJOS
  #if MUNDO == PLAYA
  return -.55 + (.012 * onda(q.x, 40., q.y * 9.) + .010 * onda(q.x, 64., 3. - q.y * 14.)) * smoothstep(8., 3., q.y);
  #elif MUNDO == CIUDAD
  return -1.2;
  #else
  return -1. + .5 * onda(q.x, 2., 1.2) + .3 * onda(q.x, 5., q.y * .3) + smoothstep(0., 8., q.y) * (1.1 + .8 * onda(q.x, 1., .6) + .4 * onda(q.x, 3., 2.)) - smoothstep(9., 15., q.y) * 5.;
  #endif
#elif MUNDO == PLAYA
  return -.95 + .10 * onda(q.x, 3., q.y * .5) + smoothstep(1., 4., q.y) * (.22 + .22 * onda(q.x, 2., 1.) + .14 * onda(q.x, 3., 4.)) - smoothstep(4.2, 6.5, q.y) * 2.;
#elif MUNDO == CIUDAD
  return -.95 - smoothstep(6., 8., q.y);
#else
  return -.95 + .18 * onda(q.x, 3., q.y * .5) + .10 * onda(q.x, 5., 2. + q.y * .3) + smoothstep(1., 7., q.y) * (.30 + .42 * onda(q.x, 2., 1.) + .22 * onda(q.x, 3., 4.)) - smoothstep(7.5, 11., q.y) * 3.;
#endif
}
vec2 redondo(vec3 w) { float a = length(w - vec3(0, 1.45, 0)) - .78; a = suma(a, length(w - vec3(.42, 1.12, -.18)) - .52, .25); return menor(vec2(suma(a, length(w - vec3(-.4, 1.2, .22)) - .55, .25), M_HOJA), vec2(max(length(w.xz) - .11, w.y - 1.), M_TRONCO)); }
vec2 pino(vec3 w) {   // tres pisos; en la nieve, cada uno con su copete blanco
  float r = length(w.xz), e = 9., nieve = 9., on = .05 * sin(7. * atan(w.z, w.x));
  for (int k = 0; k < 3; k++) { float f = float(k), y = w.y - .55 - f * .60, R0 = .84 - f * .2, H0 = 1.12 - f * .1, piso = max(-y, (r - R0 * (1. - y / H0)) * .76) - .07; e = suma(e, piso, .06); nieve = min(nieve, max(piso - .028, (.40 + on) * H0 - y)); }
  vec2 d = menor(vec2(e, M_HOJA), vec2(max(r - .12, w.y - 1.), M_TRONCO)); return MUNDO == NIEVE ? menor(d, vec2(nieve * .9, M_NUBE)) : d;
}
vec2 palma(vec3 w, float h) {
  float y = clamp(w.y / 2., 0., 1.), lado = h < .25 ? -1. : 1.; w.x *= lado; vec2 d = vec2(max(length(w.xz - vec2(.42 * y * y, 0)) - mix(.12, .075, y), max(w.y - 2., -w.y)) * .85, M_TRONCO);
  vec3 q = w - vec3(.42, 2., 0); float k = TAU / 7., a = mod(atan(q.z, q.x) + h * 9. + k * .5, k) - k * .5, r = length(q.xz); vec2 v = r * vec2(cos(a), sin(a));
  d = menor(d, vec2(elipse(vec3(v.x - .56, q.y - .30 * v.x + .55 * v.x * v.x, v.y), vec3(.62, .075, .20)) * .55, M_HOJA)); return menor(d, vec2(length(q + vec3(.0, .10, .12)) - .13, M_TRONCO));
}
vec2 sombrilla(vec3 w) {
  w.xy *= gira(.22); vec3 q = w - vec3(0, 1.45, 0); vec2 d = vec2(cilindro(w - vec3(0, .7, 0), .035, .85, .01), M_CREMA);
  return menor(d, vec2(max(abs(length(q + vec3(0, .62, 0)) - 1.02) - .035, -q.y) * .9, M_TELA));
}
vec2 edificio(vec3 w, vec2 ki) {
  float an = .42 + .16 * azar(ki + 21.), al = PIEZA == LEJOS ? 1.6 + 6.5 * pow(azar(ki + 33.), 1.6) : .7 + 1.1 * azar(ki + 33.); vec2 d = vec2(caja3(w - vec3(0, al * .5, 0), vec3(an, al * .5, an), .05), M_EDIFICIO);
  d = menor(d, vec2(caja3(w - vec3(0, al + .08, 0), vec3(an * .62, .1, an * .62), .04), M_EDIFICIO)); if (azar(ki + 55.) > .6) { d = menor(d, vec2(cilindro(w - vec3(0, al + .45, 0), .02, .4, .01), M_LLANTA)); d = menor(d, vec2(length(w - vec3(0, al + .87, 0)) - .055, M_RIEL_ROJO)); }
  return d;
}
vec2 lampara(vec3 w) { vec2 d = vec2(cilindro(w - vec3(0, .95, 0), .045, .95, .02), M_LLANTA); d = menor(d, vec2(cilindro(w - vec3(0, .06, 0), .13, .06, .03), M_LLANTA)); return menor(d, vec2(length(w - vec3(0, 2.02, 0)) - .2, M_FOCO)); }
vec2 adorno(vec3 w, float h, vec2 ki) {
#if MUNDO == PARQUE
  return h > .52 ? redondo(w) : pino(w);
#elif MUNDO == PLAYA
  return h > .72 ? sombrilla(w) : palma(w, h);
#elif MUNDO == NIEVE
  return h > .82 ? redondo(w) : pino(w);
#elif PIEZA == LEJOS
  return edificio(w, ki);
#else
  return h < .22 ? lampara(w) : h < .44 ? redondo(w) : edificio(w * .62, ki) / vec2(.62, 1.);
#endif
}
vec2 siembra(vec3 p, vec2 d, float lado, float hay, float desde, float hasta) {   // un adorno por casilla; se miran también las vecinas
  vec2 c = floor(p.xz / lado);
  for (int i = 0; i < 9; i++) {
    vec2 id = c + vec2(i % 3 - 1, i / 3 - 1), ki = vec2(mod(id.x, floor(PER / lado + .5)), id.y); if (azar(ki + 3.7) >= hay) continue;
    vec2 b = (id + .5) * lado + (vec2(azar(ki + 17.), azar(ki + 47.)) - .5) * lado * .4; if (b.y < desde || b.y > hasta) continue;
    float s = (.72 + azar(ki + 7.) * .5) * lado / 3., h = azar(ki + 91.3); vec2 a = adorno((p - vec3(b.x, suelo(b), b.y)) / s, h, ki); a.x *= s; if (a.x < d.x) { d = a; cual = vec3(ki, h); }
  }
  paso = min(paso, lado * .7); return d;
}
vec2 matas(vec3 p, vec2 d) {   // matitas y flores al pie de la pista
  const float L = 1.25; vec2 c = floor(p.xz / L);
  for (int i = 0; i < 9; i++) {
    vec2 id = c + vec2(i % 3 - 1, i / 3 - 1), ki = vec2(mod(id.x, PER / L), id.y); float h = azar(ki + 5.); vec2 b = (id + .5) * L + (vec2(azar(ki + 1.), azar(ki + 2.)) - .5) * .8; if (h < (MUNDO == CIUDAD ? .55 : .35) || b.y > -2.5) continue;
    float s = .13 + .22 * azar(ki + 8.) * step(.55, h); vec3 w = p - vec3(b.x, suelo(b), b.y); vec2 e = vec2(length(w - vec3(0, s * .4, 0)) - s, M_MATA);
    if (h > .55) { e.x = suma(e.x, length(w - vec3(s * .95, s * .15, 0)) - s * .72, .08); e.x = suma(e.x, length(w - vec3(-s * .8, s * .1, -.05)) - s * .6, .08); }
    else if (MUNDO == PLAYA) { float a = atan(w.x, w.z) + h * 40., r = length(w.xz); e = vec2(elipse(vec3(r - .11 * (.55 + .45 * cos(5. * a)), w.y - .02, 0), vec3(.08, .045, .08)) * .55, M_FLOR); }
    else { e = vec2(cilindro(w - vec3(0, .12, 0), .018, .12, .01), M_MATA); vec3 q = w - vec3(0, .27, 0); float a = atan(q.x, q.z), r = length(q.xz); e = menor(e, vec2(elipse(vec3(r - .075 * (1. + .35 * cos(5. * a)), q.y, 0), vec3(.07, .035, .07)) * .7, M_FLOR)); e = menor(e, vec2(length(q - vec3(0, .03, 0)) - .045, M_HUESO)); }
    if (e.x < d.x) { d = e; cual = vec3(ki, h); }
  }
  paso = min(paso, .6); return d;
}
vec2 pista(vec3 p) {   // el camino, con su riel celeste atrás y el rojo adelante
  vec2 d = vec2(max((p.y - suelo(p.xz)) * .8, p.z - 2.1), M_SUELO);
  d = menor(d, vec2(caja(vec2(p.y + .15, p.z), vec2(.15, 1.45), .1), M_CAMINO)); d = menor(d, vec2(length(vec2(p.y - .05, p.z + 1.52)) - .155, M_RIEL_ROJO)); d = menor(d, vec2(length(vec2(p.y - .05, p.z - 1.52)) - .155, M_RIEL_AZUL));
  float x = mod(p.x, 5.) - 2.5; d = menor(d, vec2(max(length(vec2(x, p.z)) - .24 - .3 * smoothstep(-.75, -.2, p.y), p.y + .1) * .8, M_PILAR)); return p.y < .2 ? matas(p, d) : d;
}
vec2 nube(vec3 q) { float f = GIRO, n = length(q * vec3(.85, 1.15, 1.)) - .95; n = suma(n, length(q - vec3(1.15 + .2 * f, -.2, -.1)) - .72, .35); n = suma(n, length(q - vec3(-1.1, -.22 + .1 * f, -.05)) - .78, .35); n = suma(n, length(q - vec3(.45 - .7 * f, .45, .1)) - .7, .35); n = suma(n, length(q - vec3(-1.9 + .3 * f, -.38, 0)) - .45, .3); return vec2(resta(n, q.y + .55, .22) * .85, M_NUBE); }

// ---------- objetos ----------
vec2 cara(vec3 q, vec2 d, float sep, float r) {   // la cara de los obstáculos: dos ojos, cejas enojadas y boca. q sale del centro de la cara, al frente
  vec3 e = vec3(abs(q.x) - sep, q.y, q.z); d = menor(d, vec2(elipse(e, vec3(r * .86, r, r * .62)), M_BLANCO));
  d = menor(d, vec2(elipse(vec3(q.x - sep * sign(q.x) + .012, q.y + .008, q.z + r * .42), vec3(r * .5, r * .6, r * .32)), M_TINTA)); d = menor(d, vec2(length(vec3(q.x - sep * sign(q.x) + .035, q.y - .035, q.z + r * .72)) - r * .15, M_BLANCO));
  d = menor(d, vec2(capsula(e, vec3(-r * .75, r * 1.18, -.02), vec3(r * .75, r * 1.62, .02), r * .2), M_TINTA)); return menor(d, vec2(capsula(vec3(abs(q.x), q.y + .55 * q.x * q.x / r, q.z), vec3(0, -r * 1.5, .0), vec3(r * .5, -r * 1.5, .01), r * .17), M_TINTA));
}
vec2 coche(vec3 q) {
  float z = abs(q.z), b = caja3(q - vec3(0, .63, 0), vec3(1.36, .33, .66), .28); b = suma(b, elipse(q - vec3(.92, .66, 0), vec3(.62, .37, .66)), .22); b = suma(b, elipse(q - vec3(-.98, .74, 0), vec3(.56, .42, .66)), .22);
  b = resta(b, caja3(q - vec3(-.1, 1.12, 0), vec3(.70, .5, .45), .24), .1);                                             // la cabina
  for (float k = -1.; k < 2.; k += 2.) b = resta(b, max(length(q.xy - vec2(.88 * k, .34)) - .45, .3 - z), .05);         // los huecos de las llantas
  vec2 d = vec2(b * .85, M_COCHE); d = menor(d, vec2(capsula(vec3(abs(q.x), q.y, z), vec3(1.4, .42, 0), vec3(1.33, .42, .5), .1), M_CREMA));   // defensas
  d = menor(d, vec2(length(q - vec3(1.36, .74, -.38)) - .14, M_FARO)); d = menor(d, vec2(length((q - vec3(-1.42, .78, -.38)) * vec3(1.2, 1, 1)) - .11, M_RIEL_ROJO));
  d = menor(d, vec2(length(vec2(caja((q - vec3(-.1, .99, 0)).xz, vec2(.70, .46), .3), q.y - .955)) - .05, M_CREMA));   // la orilla de la cabina
  for (float k = -1.; k < 2.; k += 2.) d = menor(d, vec2(max(length(q.xy - vec2(.88 * k, .34)) - .33, abs(q.z - .52) - .14), M_LLANTA)); return d;   // las llantas del otro lado
}
vec2 rueda(vec3 q) {   // cinco rayos: GIRO de 0 a 1 es un quinto de vuelta
  q.xy *= gira(GIRO * TAU / 5.); float r = length(q.xy); vec2 d = vec2(max(caja(vec2(r, q.z), vec2(.34, .15), .08), .2 - r), M_LLANTA); float a = mod(atan(q.y, q.x) + PI / 5., TAU / 5.) - PI / 5.; vec2 w = r * vec2(cos(a), sin(a));
  d = menor(d, vec2(max(caja(vec2(r, q.z + .06), vec2(.25, .09), .04), .068 - length(w - vec2(.155, 0))), M_CREMA)); return menor(d, vec2(length(q - vec3(0, 0, -.13)) - .06, M_COCHE));
}
vec2 hidrante(vec3 q) {
  vec2 d = vec2(cilindro(q - vec3(0, .08, 0), .42, .08, .05), M_ROJO); d = menor(d, vec2(cilindro(q - vec3(0, .52, 0), .3, .42, .05), M_ROJO)); d = menor(d, vec2(cilindro(q - vec3(0, .95, 0), .37, .065, .055), M_CREMA));
  d = menor(d, vec2(max(length(q - vec3(0, .95, 0)) - .31, .95 - q.y), M_ROJO)); d = menor(d, vec2(cilindro(q - vec3(0, 1.29, 0), .1, .08, .04), M_CREMA)); d = menor(d, vec2(caja(vec2(length(q.yz - vec2(.6, 0)), abs(q.x) - .36), vec2(.13, .1), .04), M_CREMA));
  return cara(q - vec3(0, .64, -.3), d, .115, .1);
}
vec2 cono(vec3 q) { vec2 d = vec2(caja3(q - vec3(0, .07, 0), vec3(.46, .07, .46), .06), M_CONO); float y = q.y - .1, r = mix(.33, .09, clamp(y / 1.1, 0., 1.)); d = menor(d, vec2(max((length(q.xz) - r) * .92, abs(y - .56) - .56) - .03, M_CONO)); return cara(q - vec3(0, .5, -.27), d, .1, .1); }
vec2 valla(vec3 q) {
  vec2 d = vec2(caja3(q - vec3(0, .74, 0), vec3(.86, .27, .07), .06), M_VALLA); vec3 w = vec3(abs(q.x) - .6, q.y, abs(q.z)); d = menor(d, vec2(capsula(w, vec3(0, .98, .02), vec3(0, .06, .26), .055), M_CREMA)); d = menor(d, vec2(capsula(w, vec3(0, .3, .19), vec3(-1.2, .3, .19), .04), M_CREMA));
  d = menor(d, vec2(length(w - vec3(0, 1.09, 0)) - .1, M_HUESO)); return cara(q - vec3(0, .78, -.1), d, .125, .115);
}
vec2 paloma(vec3 q) {   // vuela hacia la izquierda; GIRO de 0 a 1 es un aleteo
  float a = sin(GIRO * TAU), c = elipse(q, vec3(.46, .33, .30)); c = suma(c, length(q - vec3(-.40, .27, 0)) - .225, .16); vec3 k = q - vec3(.56, .05, 0); k.xy *= gira(-.2); c = suma(c, caja3(k, vec3(.24, .045, .15), .04), .14); vec2 d = vec2(c, M_PLUMA);
  vec3 w = vec3(q.x, q.y - .12, abs(q.z) - .2); w.yz *= gira(-.25 - .75 * a); float al = elipse(w - vec3(.08, 0, .32), vec3(.25, .05, .38)); al = suma(al, elipse(w - vec3(.24, 0, .52), vec3(.22, .04, .26)), .06); d = menor(d, vec2(al * .8, M_PLUMA + .5));
  d = menor(d, vec2(elipse(q - vec3(-.665, .235, 0), vec3(.13, .06, .07)), M_PICO)); vec3 b = q - vec3(-.275, .115, 0); b.xy *= gira(.62); d = menor(d, vec2(caja(vec2(length(b.xz) - .262, b.y), vec2(.045, .085), .04), M_ROJO));   // el paliacate, con su nudo atrás
  vec3 u = q - vec3(-.05, .36, -.10); u.xy *= gira(.35 + .2 * a); d = menor(d, vec2(elipse(u - vec3(.10, .02, 0), vec3(.17, .06, .05)) * .8, M_ROJO)); u.xy *= gira(-.75); d = menor(d, vec2(elipse(u - vec3(.10, .0, 0), vec3(.15, .055, .05)) * .8, M_ROJO));
  vec3 e = q - vec3(-.47, .32, -.19); d = menor(d, vec2(elipse(e, vec3(.082, .095, .06)), M_BLANCO)); d = menor(d, vec2(elipse(e - vec3(-.02, -.005, -.045), vec3(.042, .055, .03)), M_TINTA)); return menor(d, vec2(capsula(e, vec3(-.10, .06, -.02), vec3(.085, .135, .0), .022), M_TINTA));
}
vec2 hueso(vec3 q) { q.xz *= gira(GIRO * PI); q.xy *= gira(.6); q.x = abs(q.x); float a = capsula(q, vec3(0), vec3(.24, 0, 0), .092); return vec2(suma(a, min(length(q - vec3(.29, .105, 0)), length(q - vec3(.29, -.105, 0))) - .142, .05), M_HUESO); }
vec2 marco(vec3 p) {   // el marco del logo, de pie alrededor de la pista: por ahí se cambia de mundo. GIRO 0: la mitad de atrás; 1: la de adelante
  vec3 q = p; q.xz *= gira(-.42); float m = caja(vec2(q.z, q.y - 1.6), vec2(2.05, 2.25), .85); vec2 d = vec2(length(max(vec2(abs(m) - .17, abs(q.x) - .16), 0.)) - .05, M_MARCO);
  d = menor(d, vec2(length(vec2(m, q.x + .21)) - .055, q.z > 0. ? M_BRILLA : M_RIEL_ROJO)); d.x = max(d.x, GIRO < .5 ? max(-q.z, -p.y) : q.z); return menor(d, vec2(max(caja(vec2(p.y + .15, p.z), vec2(.15, 1.45), .1), p.y), M_NADA));
}
vec2 mapa(vec3 p) {
  vec2 d = vec2(9., 0.); paso = 9.;
#if PIEZA == PISTA
  d = pista(p);
#elif PIEZA == MEDIO
  d = vec2(max(max((p.y - suelo(p.xz)) * .72, .2 - p.z), p.z - 11.), M_SUELO); if (p.y < 5.5) d = siembra(p, d, 2.5, MUNDO == CIUDAD ? .66 : .5, 1.6, MUNDO == PLAYA ? 4.2 : MUNDO == CIUDAD ? 5.6 : 7.4);
#elif PIEZA == LEJOS && MUNDO == PLAYA
  d = vec2(max(max(p.y - suelo(p.xz), -p.z), p.z - 9.), M_AGUA);
#elif PIEZA == LEJOS
  d = vec2(max(max((p.y - suelo(p.xz)) * .7, -p.z), p.z - 11.), M_SUELO); if (p.y < 6.) d = siembra(p, d, 1.25, MUNDO == CIUDAD ? .85 : .5, .8, 9.5);
#elif PIEZA == NUBE
  d = nube(p);
#elif PIEZA == COCHE
  d = coche(p);
#elif PIEZA == RUEDA
  d = rueda(p);
#elif PIEZA == HIDRANTE
  d = hidrante(p);
#elif PIEZA == CONO
  d = cono(p);
#elif PIEZA == VALLA
  d = valla(p);
#elif PIEZA == PALOMA
  d = paloma(p);
#elif PIEZA == HUESO
  d = hueso(p);
#elif PIEZA == PELOTA
  d = vec2(length(p) - .34, M_PELOTA);
#elif PIEZA == MARCO
  d = marco(p);
#endif
  paso = min(paso, d.x); return d;
}

// ---------- materiales ----------
struct Mat { vec3 color; float brillo, dureza, reflejo; vec3 luz; };   // luz: la que da por sí mismo
Mat material(float id, vec3 p, vec3 n) {
  vec3 q = cual; const vec3 O = vec3(0);
  if (id == M_SUELO) { float k = .5 + .5 * onda(p.x, 6., p.z * .9); vec3 c = mix(SUELO0, SUELO1, clamp(.42 + (p.y + .6) * .30 + k * .2, 0., 1.)); return Mat(c, .03, 24., .15, O); }
  if (id == M_CAMINO) {
    vec3 c = CAMINO0, l = O; if (n.y > .5) {
      float f = mod(p.x, 2.5) - 1.25, w = abs(p.z) * 1.1 + f, flecha = smoothstep(.03, 0., abs(w - .1) - .17) * step(abs(p.z), .72);
      c = mix(c, CAMINO1, flecha); c = mix(c, CAMINO1, .7 * smoothstep(.02, 0., abs(abs(p.z) - 1.14) - .03)); if (MUNDO == PLAYA) c *= 1. - .16 * smoothstep(.46, .5, abs(fract(p.x * 1.6) - .5)); if (MUNDO == CIUDAD) l = CAMINO1 * flecha * .8;
    } return Mat(c, .3, 60., .8, l);
  }
  if (id == M_RIEL_ROJO) return Mat(rgb(0xf5473a), .9, 90., 1.5, rgb(0xf5473a) * (MUNDO == CIUDAD || PIEZA == MARCO ? 1.1 : .0));
  if (id == M_RIEL_AZUL) return Mat(rgb(0x1fa3e0), .9, 90., 1.5, rgb(0x33c5f0) * (MUNDO == CIUDAD ? .9 : .0));
  if (id == M_PILAR) return Mat(CAMINO0 * .9, .1, 24., .5, O);
  if (id == M_HOJA) return Mat(MUNDO == NIEVE ? mix(HOJAS(q.z), vec3(.96, .98, 1.), step(.82, q.z) * smoothstep(.2, .42, n.y)) : HOJAS(q.z), .1, 16., .5, O);
  if (id == M_TRONCO) return Mat(MUNDO == PLAYA ? rgb(0xb07a58) : rgb(0x8a5d4a), .1, 24., .5, O);
  if (id == M_NUBE) return Mat(vec3(.97, .98, 1.), 0., 24., .5, O);
  if (id == M_MATA) return Mat(MUNDO == PLAYA ? mix(rgb(0x12907c), rgb(0x7ac07a), fract(q.z * 7.)) : mix(SUELO0, SUELO1, .1 + .55 * fract(q.z * 7.)), .1, 24., .5, O);
  if (id == M_FLOR) return Mat(MUNDO == PLAYA ? rgb(0xff9d9d) : fract(q.z * 13.) < .5 ? rgb(0xffffff) : rgb(0xffb3cf), .1, 24., .5, O);
  if (id == M_TELA) { float a = atan(p.x - floor(p.x / 2.5) * 2.5 - 1.25, p.z), s = step(.5, fract(p.x * 2.2)); return Mat(mix(rgb(0xfff4e6), q.z > .86 ? rgb(0x2fb7d8) : rgb(0xffc84d), s), .1, 24., .5, O); }
  if (id == M_EDIFICIO) {
    vec3 c = mix(rgb(0x1d3c68), rgb(0x2c3f7c), azar(q.xy)), l = O; if (n.z < -.6) { vec2 v = p.xy * (PIEZA == LEJOS ? vec2(8., 5.4) : vec2(3.4, 2.7)), i = floor(v), f = abs(fract(v) - .5); float h = azar(i + q.xy * 7.); if (h > .52 && f.x < .30 && f.y < .28) l = (h > .9 ? rgb(0x6fe0ff) : h > .84 ? rgb(0xff8fa8) : rgb(0xffd98a)) * (.7 + .9 * fract(h * 17.)); }
    return Mat(c, .1, 24., .5, l);
  }
  if (id == M_FOCO) return Mat(rgb(0xffe2a0), .1, 24., .5, rgb(0xffdf9a) * 1.7);
  if (id == M_AGUA) { float k = smoothstep(.62, .9, .5 + .5 * sin(p.x * 3.1 + sin(p.z * 5.) * 2.) * sin(p.z * 9. + p.x)); return Mat(mix(rgb(0x0f9fb8), rgb(0x7fe6dc), smoothstep(5., 0., p.z) * .55 + k * .4), .5, 40., 1.4, O); }
  if (id == M_ROJO) return Mat(rgb(0xee3b30), .7, 60., 1.2, O);
  if (id == M_CREMA) return Mat(rgb(0xfff0dc), .6, 60., 1.1, O);
  if (id == M_CONO) return Mat(p.y < .13 ? rgb(0xb3201c) : mix(rgb(0xf0412f), rgb(0xffefdd), step(.88, p.y) * step(p.y, 1.02) + step(.24, p.y) * step(p.y, .3)), .6, 50., 1., O);
  if (id == M_HUESO) return Mat(rgb(0xffbe45), 1., 70., .8, O);
  if (id == M_VALLA) return Mat(mix(rgb(0xee3b30), rgb(0xffefdd), abs(p.x) < .34 ? 0. : step(.5, fract(p.x * 1.9 + p.y * 1.4))), .6, 50., 1., O);
  if (id == M_BLANCO) return Mat(vec3(1), 1., 120., 1., O);
  if (id == M_TINTA) return Mat(rgb(0x1c1420), 1., 120., .8, O);
  if (id == M_PLUMA) return Mat(mix(mix(rgb(0x7fa0d8), rgb(0xc3d2ee), smoothstep(-.05, -.25, p.y)), rgb(0x5a6fc0), smoothstep(-.22, -.36, p.x + .1 * p.y)), .3, 30., .9, O);
  if (id == M_PLUMA + .5) return Mat(mix(rgb(0x6d8dd2), rgb(0x3c4f93), smoothstep(.34, .62, length(vec2(p.y - .12, abs(p.z) - .2)))), .3, 30., .9, O);
  if (id == M_PICO) return Mat(rgb(0xffb347), .5, 50., .8, O);
  if (id == M_PELOTA) { vec3 v = normalize(p); v.xy *= gira(GIRO * TAU); v.yz *= gira(.7); return Mat(mix(vec3(1), rgb(0xd0ee2a), smoothstep(.035, .062, abs(v.z - 1.05 * (v.x * v.x - v.y * v.y)) / 1.5)), .25, 14., .6, O); }
  if (id == M_COCHE) { vec3 c = rgb(0x19a5d8); if (n.z < -.4 && p.z < 0. && PIEZA == COCHE) { c = mix(c, rgb(0xfff3e2), smoothstep(.012, 0., abs(p.y - .47) - .035)); c = mix(c, rgb(0xfff3e2), smoothstep(.012, 0., length(p.xy - vec2(-.1, .68)) - .19)); } return Mat(c, 1., 90., 1.7, O); }
  if (id == M_FARO) return Mat(rgb(0xffe9a8), 1., 100., 1., rgb(0xffe9a8) * .5);
  if (id == M_LLANTA) return Mat(rgb(0x223049), .25, 20., .7, O);
  if (id == M_MARCO) return Mat(rgb(0x131e30), .5, 60., .9, O);
  return Mat(rgb(0x33c5f0), .5, 60., 1., rgb(0x33c5f0) * .9);   // M_BRILLA
}

// ---------- luz ----------
vec3 normal(vec3 p) { vec2 e = vec2(1, -1) * .0012; return normalize(e.xyy * mapa(p + e.xyy).x + e.yyx * mapa(p + e.yyx).x + e.yxy * mapa(p + e.yxy).x + e.xxx * mapa(p + e.xxx).x); }
float sombra(vec3 p, vec3 l) { float r = 1., t = .03; for (int i = 0; i < 90; i++) { float h = mapa(p + l * t).x; if (h < .0005) return 0.; r = min(r, 9. * h / t); t += clamp(paso * .6, .015, .5); if (t > 12.) break; } r = clamp(r, 0., 1.); return r * r * (3. - 2. * r); }
float oclusion(vec3 p, vec3 n) { float o = 0., s = 1.; for (int i = 1; i < 6; i++) { float h = .09 * float(i); o += (h - mapa(p + n * h).x) * s; s *= .72; } return clamp(1. - 1.2 * o, .18, 1.); }
vec3 pelicula(vec3 x) { x *= .8; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }

#if PIEZA == MONTES   // planos y casi pura neblina: dos cordilleras, o dos filas de edificios
vec4 pinta(vec3 ro) {
  float x = ro.x, y = dot(ro, ARRIBA); vec4 c = vec4(0);
  for (int i = 0; i < 2; i++) {
    float f = float(i), h; vec3 l = vec3(0);
  #if MUNDO == CIUDAD
    float k = 1.6 + .8 * f, j = mod(floor(x * k), PER * k); h = mix(2.7, 1.5, f) * (.55 + .75 * azar(vec2(j, f + 2.))); vec2 v = vec2(x * k * 5., y * 7.), g = abs(fract(v) - .5); if (y < h - .1 && g.x < .28 && g.y < .28 && azar(vec2(mod(floor(v.x), PER * k * 5.), floor(v.y))) > .86) l = pantalla(0xffd98a) * .16;
  #elif MUNDO == NIEVE
    float z = x * (2. + f) / PER * 3. + f * .4, m = abs(fract(z) - .5) * 2.; h = mix(1.7, 1.0, f) + (1. - m) * (1.5 + .5 * onda(x, 1., f * 2.)) + .10 * onda(x, 23., 0.) * (1. - m);
  #else
    h = mix(2.5, 1.5, f) + .95 * onda(x, 1. + f, 1. + f * 2.) + .45 * onda(x, 3. - f, 2. + f) + .14 * onda(x, 7. + f * 2., 3.);
  #endif
    float luz = .5 + .5 * sin(TAU * (3. - f) * x / PER + 3.2 + f); vec3 m2 = mix(MONTE1, MONTE0, f); if (MUNDO == NIEVE) m2 = mix(m2, vec3(1), .65 * smoothstep(.75 + .12 * onda(x, 31., f), .25, h - y)); if (y < h) c = vec4(mix(m2, NEBLINA, clamp(.25 + (h - y) * .22, 0., .92) - .08 * luz) + l, 1);
  }
  return c;
}
#else
vec4 pinta(vec3 ro) {
  float t = 0., id = 0.; for (int i = 0; i < 260; i++) { vec2 h = mapa(ro + FRENTE * t); if (h.x < .0012) { id = h.y; break; } t += paso * .95; if (t > 80.) break; }
  if (id < .5 || id == M_NADA) return vec4(0);
  vec3 p = ro + FRENTE * t, n = normal(p), v = -FRENTE; mapa(p); Mat m = material(id, p, n); bool suave = id == M_HOJA || id == M_NUBE && PIEZA == NUBE;   // hojas y nubes dejan pasar algo de luz
  float s = PIEZA == NUBE ? 1. : sombra(p + n * .012, SOL), o = oclusion(p, n), nl = dot(n, SOL), dif = suave ? clamp(nl * .7 + .3, 0., 1.) : clamp(nl, 0., 1.), fr = pow(clamp(1. - dot(n, v), 0., 1.), 3.); vec3 h = normalize(SOL + v);
  vec3 luz = LUZ, aire = AIRE, piso = PISO;
  #if PIEZA >= COCHE   // los objetos llevan la misma luz en todos los mundos, para que siempre se distingan igual de bien
  luz = vec3(1.95, 1.80, 1.55); aire = vec3(.52, .62, .88); piso = vec3(.44, .42, .40);
  #endif
  vec3 c = m.color * (luz * dif * s + aire * (.6 + .4 * n.y) * o + piso * (.5 - .5 * n.y) * o) + luz * m.brillo * pow(clamp(dot(n, h), 0., 1.), m.dureza) * s;
  c += aire * (.04 + .45 * fr) * m.reflejo * (.35 + .65 * o) + m.color * luz * 1.1 * pow(clamp(dot(n, CONTRA), 0., 1.), 2.) * fr * o + m.luz;
  float niebla = 0.;
  #if PIEZA == MEDIO
  niebla = .08 + .30 * smoothstep(3., 12., p.z);
  #elif PIEZA == LEJOS
  niebla = MUNDO == PLAYA ? .12 + .30 * smoothstep(3., 9., p.z) : .40 + .34 * smoothstep(0., 10., p.z);
  #endif
  return vec4(mix(pow(pelicula(c), vec3(1. / 2.2)), NEBLINA, niebla), 1);
}
#endif
void main() {
  vec4 s = vec4(0); for (int i = 0; i < NS; i++) { float f = float(i); vec2 q = (gl_FragCoord.xy + CORRE - .5 + vec2(fract(f * .7548776662 + .5), fract(f * .5698402910 + .5))) * MPP + ESQ; vec4 c = pinta(vec3(q.x, 0, 0) + ARRIBA * q.y - FRENTE * 30.); s += vec4(c.rgb * c.a, c.a); }
  vec3 c = s.a > 0. ? s.rgb / s.a : vec3(0); sale = vec4(mix(c, c * c * (3. - 2. * c), .25), s.a / float(NS));
}
