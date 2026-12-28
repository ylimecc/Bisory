"""Arma las imágenes de Benny Runner a partir de mundo.glsl y de los dibujos de Benny.

    python arte/arma.py <carpeta con los dibujos de Benny>

Escribe docs/juego/img/*.webp y docs/juego/hojas.js. Los dibujos de Benny solo se recortan y se achican: nunca se retocan.
"""
import json, os, sys
from PIL import Image, ImageChops, ImageFilter
from pinta import Pintor

AQUI = os.path.dirname(os.path.abspath(__file__)); JUEGO = os.path.join(AQUI, "..", "docs", "juego")
MUNDOS = ["parque", "playa", "nieve", "ciudad"]
TINTA, CREMA = (22, 18, 32, 255), (255, 247, 233, 255)
# Capas del paisaje. ancho: cada cuántos metros se repite. abajo y arriba: alturas que cubre. detalle: pixeles por metro.
# sube: cuánto se levanta sobre la pista. ritmo: qué tan rápido pasa (1 es la pista). borra: desenfoque, para que lo lejano no estorbe.
CAPAS = {
    "montes": dict(ancho=24, abajo=0, arriba=5.2, detalle=60, sube=1.0, ritmo=.05, borra=.6),
    "lejos": dict(ancho=40, abajo=-1.4, arriba=6.6, detalle=46, sube=.7, ritmo=.22, borra=1.3),
    "medio": dict(ancho=20, abajo=-1.2, arriba=5.0, detalle=93, sube=.35, ritmo=.52, borra=.5),
    "pista": dict(ancho=20, abajo=-2.9, arriba=.6, detalle=108, sube=0, ritmo=1, borra=0),
}
AGRANDA = {"montes": 1, "lejos": .42, "medio": .86, "pista": 1}   # cuánto mide en pantalla un metro de la capa, contra uno de la pista
DETALLE = 135   # pixeles por metro de los objetos
# Objetos: pieza, encuadre en metros (izquierda, abajo, derecha, arriba), cuadros de su animación, y si lleva la orilla clara de lo que se toca.
OBJETOS = {
    "coche": ("COCHE", (-1.75, -.2, 1.75, 1.3), 1, False), "rueda": ("RUEDA", (-.42, -.42, .42, .42), 6, False),
    "hidrante": ("HIDRANTE", (-.62, -.25, .62, 1.55), 1, True), "cono": ("CONO", (-.62, -.25, .62, 1.4), 1, True), "valla": ("VALLA", (-1.05, -.3, 1.05, 1.35), 1, True),
    "paloma": ("PALOMA", (-.95, -.85, .95, .85), 6, True), "hueso": ("HUESO", (-.58, -.58, .58, .58), 8, True), "pelota": ("PELOTA", (-.5, -.5, .5, .5), 6, True),
}
NUBES = {"nube": ("NUBE", (-2.75, -1.0, 2.35, 1.3), 2, False)}   # a la mitad de detalle: son suaves
BENNY = {"benny": "bisory icon.png", "jugador": "bisory playing.png"}   # al volante, y con los lentes puestos
ALTO_BENNY = 1.98


def borra(im, r):
    """Desenfoca sin ensuciar la orilla: el color de lo transparente no cuenta."""
    if not r: return im
    a = im.getchannel("A"); f = ImageFilter.GaussianBlur(r); fondo = Image.new("L", im.size); suave = a.filter(f)
    colores = [ImageChops.multiply(c, a).filter(f) for c in im.split()[:3]]
    pares = zip(*(c.tobytes() for c in colores), suave.tobytes()); datos = bytearray()
    for r0, g0, b0, a0 in pares: datos += bytes((min(255, r0 * 255 // a0), min(255, g0 * 255 // a0), min(255, b0 * 255 // a0), a0)) if a0 else b"\0\0\0\0"
    return Image.frombytes("RGBA", im.size, bytes(datos))


def orilla(im, clara, grueso=4):
    """Le pone al objeto un contorno de tinta y, si se puede tocar, otro claro por fuera: así se distingue en cualquier mundo."""
    a = im.getchannel("A"); f = Image.new("RGBA", im.size)
    def contorno(radio, desde, color):
        capa = Image.new("RGBA", im.size, color); capa.putalpha(a.filter(ImageFilter.GaussianBlur(radio)).point(lambda v: min(255, max(0, (v - desde) * 9)))); return capa
    if clara: f = Image.alpha_composite(f, contorno(grueso * 1.42, 10, CREMA))
    return Image.alpha_composite(Image.alpha_composite(f, contorno(grueso * .8, 16, TINTA)), im)


def recorta(im, x0, y1, detalle=DETALLE):
    """Quita lo vacío. Devuelve la imagen y dónde queda su esquina de arriba a la izquierda, en metros."""
    x, y, _, _ = caja = im.getbbox(); w, h = im.crop(caja).size; return im.crop(caja), round(x0 + x / detalle, 4), round(y1 - y / detalle, 4), round(w / detalle, 4), round(h / detalle, 4)


def cuadros(p, nombre, pieza, encuadre, n, clara, contorno=True, detalle=DETALLE):
    x0, y0, x1, y1 = encuadre
    for i in range(n):
        im = p.pinta(pieza, 0, round((x1 - x0) * detalle), round((y1 - y0) * detalle), x0, y0, 1 / detalle, giro=i / n, muestras=16)
        yield (nombre if n == 1 else f"{nombre}{i}", *recorta(orilla(im, clara) if contorno else im, x0, y1, detalle))


def benny(carpeta):
    for nombre, archivo in BENNY.items():
        im = Image.open(os.path.join(carpeta, archivo)).convert("RGBA"); im = im.crop(im.getbbox()); alto = round(ALTO_BENNY * DETALLE)
        im = im.resize((round(im.width * alto / im.height), alto), Image.LANCZOS); yield nombre, im, round(-im.width / 2 / DETALLE, 4), ALTO_BENNY, round(im.width / DETALLE, 4), ALTO_BENNY


def acomoda(piezas, ancho=1400, aire=2):
    """Junta las piezas en una sola hoja, por renglones. Devuelve la hoja y, por nombre: x, y, ancho y alto en pixeles; izquierda, arriba, ancho y alto en metros."""
    x = y = alto = 0; sitio = {}
    for nombre, im, *metros in sorted(piezas, key=lambda q: -q[1].height):
        if x + im.width > ancho: x, y, alto = 0, y + alto + aire, 0
        sitio[nombre] = [x, y, im.width, im.height, *metros]; x += im.width + aire; alto = max(alto, im.height)
    hoja = Image.new("RGBA", (ancho, y + alto))
    for nombre, im, *_ in piezas: hoja.paste(im, tuple(sitio[nombre][:2]))
    return hoja, dict(sorted(sitio.items()))


def guarda(im, nombre, calidad):
    ruta = os.path.join(JUEGO, "img", nombre + ".webp"); im.save(ruta, quality=calidad, method=6, alpha_quality=100); return os.path.getsize(ruta)


def main(carpeta):
    os.makedirs(os.path.join(JUEGO, "img"), exist_ok=True); peso = {}
    with Pintor() as p:
        for m, mundo in enumerate(MUNDOS):
            for capa, c in CAPAS.items():
                im = p.pinta(capa.upper(), m, c["ancho"] * c["detalle"] // 1, round((c["arriba"] - c["abajo"]) * c["detalle"]), 0, c["abajo"], 1 / c["detalle"], per=c["ancho"], muestras=16); peso[f"{mundo}-{capa}"] = guarda(borra(im, c["borra"]), f"{mundo}-{capa}", 92 if capa == "montes" else 82)
        piezas = [q for nombre, o in OBJETOS.items() for q in cuadros(p, nombre, *o)] + [q for nombre, o in NUBES.items() for q in cuadros(p, nombre, *o, contorno=False, detalle=DETALLE // 2)] + list(benny(carpeta))
        piezas += cuadros(p, "marco", "MARCO", (-1.5, -1.2, 1.5, 4.7), 2, False, contorno=False)
    hoja, sitio = acomoda(piezas); peso["hoja"] = guarda(hoja, "hoja", 88)
    capas = {n: {"ancho": c["ancho"] * AGRANDA[n], "alto": round((c["arriba"] - c["abajo"]) * AGRANDA[n], 3), "abajo": round(c["abajo"] * AGRANDA[n] + c["sube"], 3), "ritmo": c["ritmo"]} for n, c in CAPAS.items()}
    with open(os.path.join(JUEGO, "hojas.js"), "w", encoding="utf-8") as f:
        f.write("// Lo escribe arte/arma.py: no se edita a mano.\n// CAPAS, en metros de la pista. HOJA: por pieza, x, y, ancho y alto en pixeles; después, izquierda, arriba, ancho y alto en metros.\n")
        f.write(f"export const CAPAS = {json.dumps(capas)};\nexport const HOJA = {{\n" + "".join(f"  {n}: {json.dumps(v)},\n" for n, v in sitio.items()) + "};\n")
    for n, v in peso.items(): print(f"{v / 1024:7.1f} KB  {n}")
    print(f"{sum(peso.values()) / 1024:7.1f} KB  en total; hoja de {hoja.width} x {hoja.height}")


if __name__ == "__main__": main(sys.argv[1])
