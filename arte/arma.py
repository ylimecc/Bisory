"""Arma las imágenes de Benny Runner a partir de mundo.glsl y de los dibujos de Benny.

    python arte/arma.py <carpeta con los dibujos de Benny>

Escribe docs/juego/img/*.webp y docs/juego/hojas.js.
Los dibujos de Benny solo se recortan y se achican: nunca se retocan.
"""
import sys
from pathlib import Path
from typing import NamedTuple

from PIL import Image, ImageChops, ImageFilter

from pinta import Pintor

JUEGO = Path(__file__).resolve().parent.parent / "docs" / "juego"
MUNDOS = ["parque", "playa", "nieve", "ciudad"]
TINTA, CREMA = (22, 18, 32, 255), (255, 247, 233, 255)
DETALLE = 135   # pixeles por metro de los objetos


class Capa(NamedTuple):
    """Una capa del paisaje, en metros de su propio dibujo."""
    ancho: int       # cada cuántos metros se repite
    abajo: float     # las alturas que cubre
    arriba: float
    detalle: int     # pixeles por metro
    sube: float      # cuánto se levanta sobre la pista
    ritmo: float     # qué tan rápido pasa: 1 es la pista
    borra: float     # desenfoque, para que lo lejano no estorbe
    agranda: float   # cuánto mide en pantalla uno de sus metros, contra uno de la pista
    calidad: int


CAPAS = {
    "montes": Capa(24, 0, 5.2, detalle=60, sube=1.0, ritmo=.05, borra=.6, agranda=1, calidad=92),
    "lejos": Capa(40, -1.4, 6.6, detalle=46, sube=.7, ritmo=.22, borra=1.3, agranda=.42, calidad=82),
    "medio": Capa(20, -1.2, 5.0, detalle=93, sube=.35, ritmo=.52, borra=.5, agranda=.86, calidad=82),
    "pista": Capa(20, -2.9, .6, detalle=108, sube=0, ritmo=1, borra=0, agranda=1, calidad=82),
}


class Objeto(NamedTuple):
    nombre: str
    encuadre: tuple          # izquierda, abajo, derecha y arriba, en metros
    cuadros: int = 1         # los de su animación
    orilla: str = "oscura"   # clara: la de lo que se toca, para que se distinga en cualquier mundo
    detalle: int = DETALLE


OBJETOS = [
    Objeto("coche", (-1.75, -.2, 1.75, 1.3)),
    Objeto("rueda", (-.42, -.42, .42, .42), cuadros=6),
    Objeto("hidrante", (-.62, -.25, .62, 1.55), orilla="clara"),
    Objeto("cono", (-.62, -.25, .62, 1.4), orilla="clara"),
    Objeto("valla", (-1.05, -.3, 1.05, 1.35), orilla="clara"),
    Objeto("paloma", (-.95, -.85, .95, .85), cuadros=6, orilla="clara"),
    Objeto("hueso", (-.58, -.58, .58, .58), cuadros=8, orilla="clara"),
    Objeto("pelota", (-.5, -.5, .5, .5), cuadros=6, orilla="clara"),
    Objeto("nube", (-2.75, -1.0, 2.35, 1.3), cuadros=2, orilla="ninguna", detalle=DETALLE // 2),   # son suaves
    Objeto("marco", (-1.5, -1.2, 1.5, 4.7), cuadros=2, orilla="ninguna"),
]
BENNY = {"benny": "bisory icon.png", "jugador": "bisory playing.png"}   # al volante, y con los lentes puestos
ALTO_BENNY = 1.98


class Pieza(NamedTuple):
    """Lo que va en la hoja. metros: izquierda, arriba, ancho y alto, contados desde el origen del objeto."""
    nombre: str
    imagen: Image.Image
    metros: list


def desenfoca(im, radio):
    """Desenfoca sin ensuciar la orilla: el color de lo transparente no cuenta."""
    if not radio:
        return im
    filtro, alfa = ImageFilter.GaussianBlur(radio), im.getchannel("A")
    colores = [ImageChops.multiply(c, alfa).filter(filtro) for c in im.split()[:3]]
    datos = bytearray()
    for r, g, b, a in zip(*(c.tobytes() for c in colores), alfa.filter(filtro).tobytes()):
        datos += bytes((*(min(255, c * 255 // a) for c in (r, g, b)), a)) if a else bytes(4)
    return Image.frombytes("RGBA", im.size, bytes(datos))


def contorno(im, radio, desde, color):
    """La silueta de la imagen, un poco más grande y de un solo color."""
    capa = Image.new("RGBA", im.size, color)
    suave = im.getchannel("A").filter(ImageFilter.GaussianBlur(radio))
    capa.putalpha(suave.point(lambda v: min(255, max(0, (v - desde) * 9))))
    return capa


def con_orilla(im, orilla):
    if orilla == "ninguna":
        return im
    fondo = Image.new("RGBA", im.size)
    if orilla == "clara":
        fondo = Image.alpha_composite(fondo, contorno(im, 5.68, 10, CREMA))
    return Image.alpha_composite(Image.alpha_composite(fondo, contorno(im, 3.2, 16, TINTA)), im)


def cuadros(p, o):
    """Las piezas de un objeto, una por cuadro, sin lo vacío de alrededor."""
    x0, y0, x1, y1 = o.encuadre
    ancho, alto = round((x1 - x0) * o.detalle), round((y1 - y0) * o.detalle)
    for i in range(o.cuadros):
        im = p.pinta(o.nombre.upper(), 0, ancho, alto, x0, y0, 1 / o.detalle, giro=i / o.cuadros)
        im = con_orilla(im, o.orilla)
        x, y, derecha, abajo = caja = im.getbbox()
        lugar = x0 + x / o.detalle, y1 - y / o.detalle, (derecha - x) / o.detalle, (abajo - y) / o.detalle
        yield Pieza(o.nombre if o.cuadros == 1 else f"{o.nombre}{i}", im.crop(caja), [round(v, 4) for v in lugar])


def benny(carpeta):
    alto = round(ALTO_BENNY * DETALLE)
    for nombre, archivo in BENNY.items():
        im = Image.open(carpeta / archivo).convert("RGBA")
        im = im.crop(im.getbbox())
        im = im.resize((round(im.width * alto / im.height), alto), Image.LANCZOS)
        ancho = im.width / DETALLE
        yield Pieza(nombre, im, [round(-ancho / 2, 4), ALTO_BENNY, round(ancho, 4), ALTO_BENNY])


def acomoda(piezas, ancho=1400, aire=2):
    """Junta las piezas en una sola hoja, por renglones, de la más alta a la más baja.
    Devuelve la hoja y, por nombre: x, y, ancho y alto en pixeles, y después sus metros."""
    x = y = alto = 0
    sitio = {}
    for nombre, im, metros in sorted(piezas, key=lambda q: -q.imagen.height):
        if x + im.width > ancho:
            x, y, alto = 0, y + alto + aire, 0
        sitio[nombre] = [x, y, im.width, im.height, *metros]
        x += im.width + aire
        alto = max(alto, im.height)
    hoja = Image.new("RGBA", (ancho, y + alto))
    for nombre, im, _ in piezas:
        hoja.paste(im, tuple(sitio[nombre][:2]))
    return hoja, dict(sorted(sitio.items()))


def guarda(im, nombre, calidad):
    ruta = JUEGO / "img" / f"{nombre}.webp"
    im.save(ruta, quality=calidad, method=6, alpha_quality=100)
    print(f"{ruta.stat().st_size / 1024:7.1f} KB  {nombre}  {im.width} x {im.height}")


def paisajes(p):
    for m, mundo in enumerate(MUNDOS):
        for nombre, c in CAPAS.items():
            alto = round((c.arriba - c.abajo) * c.detalle)
            im = p.pinta(nombre.upper(), m, c.ancho * c.detalle, alto, 0, c.abajo, 1 / c.detalle, cada=c.ancho)
            guarda(desenfoca(im, c.borra), f"{mundo}-{nombre}", c.calidad)


def modulo(sitio):
    """hojas.js: dónde quedó cada cosa."""
    renglones = ["// Lo escribe arte/arma.py: no se edita a mano.", "",
                 "// Cada capa del paisaje, en metros de la pista.", "export const CAPAS = {"]
    for nombre, c in CAPAS.items():
        ancho, alto = round(c.ancho * c.agranda, 3), round((c.arriba - c.abajo) * c.agranda, 3)
        abajo = round(c.abajo * c.agranda + c.sube, 3)
        renglones.append(f"  {nombre}: {{ ancho: {ancho}, alto: {alto}, abajo: {abajo}, ritmo: {c.ritmo} }},")
    renglones += ["};", "", "// Cada pieza de hoja.webp: x, y, ancho y alto en pixeles;",
                  "// después, izquierda, arriba, ancho y alto en metros.", "export const HOJA = {"]
    renglones += [f"  {nombre}: {lugar}," for nombre, lugar in sitio.items()]
    return "\n".join(renglones + ["};", ""])


def main(carpeta):
    (JUEGO / "img").mkdir(exist_ok=True)
    with Pintor() as p:
        paisajes(p)
        piezas = [*(q for o in OBJETOS for q in cuadros(p, o)), *benny(carpeta)]
    hoja, sitio = acomoda(piezas)
    guarda(hoja, "hoja", 88)
    (JUEGO / "hojas.js").write_text(modulo(sitio), encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
