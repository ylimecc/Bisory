"""Las imágenes de la portada: los dibujos de Benny, cuatro cuadros del juego, la tira del último minuto
y la tarjeta para compartir.

    python arte/pagina.py <carpeta con los dibujos de Benny>

Los dibujos solo se recortan y se achican. Los cuadros los pinta el mismo juego del sitio, con una escena
acomodada a mano.
"""
import base64
import functools
import http.server
import io
import sys
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ARTE = Path(__file__).resolve().parent
DOCS = ARTE.parent / "docs"
IMG = DOCS / "img"
NOCHE = "#0a0f18"

# y y vy: altura de Benny y su velocidad hacia arriba. cosas: [tipo, x, y]. huesos: [x, y]. En metros desde Benny.
ESCENAS = {
    "otono": dict(mundo=0, y=2.1, vy=2.6, cosas=[["hidrante", .3], ["calabazas", 7]],
                  huesos=[[2, 3.1], [2.9, 3], [3.7, 2.5]]),
    "bambu": dict(mundo=1, zancada=3, cosas=[["paloma", 3.7, 2.65], ["brotes", 6.4]],
                  huesos=[[2.4, .9], [3.2, .9], [4, .9]]),
    "nieve": dict(mundo=2, y=1.5, vy=6, cosas=[["muneco", 2.6], ["muneco", 4.2]],
                  huesos=[[2.1, 3], [3, 3.5], [3.9, 3.5], [4.8, 3]]),
    "ciudad": dict(mundo=3, zancada=3, cosas=[["hidrante", 2.7]], huesos=[[1.9, 2.7], [2.7, 3.1], [3.5, 2.7]]),
}
LADO = 498, 280            # lo más cerca que se acerca el juego, en pixeles del dibujo
CERCA = 0, 56, 356, 256    # la tira se ve chica: de cada cuadro lleva solo a Benny y lo que trae enfrente


def guarda(im, nombre, **opciones):
    im.save(IMG / nombre, optimize=True, **opciones)
    print(f"{(IMG / nombre).stat().st_size / 1024:7.1f} KB  {nombre}  {im.width} x {im.height}")


def guarda_webp(im, nombre, **opciones):
    guarda(im, nombre, method=6, **opciones)


# ---------- los dibujos ----------
def dibujo(ruta, ancho):
    """El dibujo sin el aire de alrededor, a ese ancho."""
    im = Image.open(ruta).convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    return im.resize((ancho, round(ancho * im.height / im.width)), Image.LANCZOS)


def centrado(im, lado, fondo):
    """El dibujo al centro de un cuadrado."""
    cuadro = Image.new("RGBA", (lado, lado), fondo)
    cuadro.alpha_composite(im, ((lado - im.width) // 2, (lado - im.height) // 2))
    return cuadro


def dibujos(carpeta):
    guarda_webp(dibujo(carpeta / "bisory icon.png", 920), "benny-asomado.webp", quality=88)
    guarda_webp(dibujo(carpeta / "bisory hi.png", 1000), "benny-saluda.webp", quality=88)
    logo = carpeta / "bisory icon frame.png"
    guarda_webp(dibujo(logo, 412), "benny-icono.webp", quality=88)
    guarda(centrado(dibujo(logo, 156), 180, NOCHE).convert("RGB"), "icono-180.png")
    grande = dibujo(logo, 480)
    centrado(grande, max(grande.size), (0, 0, 0, 0)).save(DOCS / "icon.ico", sizes=[(t, t) for t in (16, 24, 32, 48)])


# ---------- los cuadros del juego ----------
class Servidor(http.server.SimpleHTTPRequestHandler):
    """docs/ y, además, /banco.html y /tarjeta.html, que viven en arte/."""

    def translate_path(self, path):
        propia = ARTE / path.strip("/")
        return str(propia) if propia.name in ("banco.html", "tarjeta.html") else super().translate_path(path)

    def log_message(self, *_):
        pass


def imagen(dato):
    return Image.open(io.BytesIO(base64.b64decode(dato.split(",")[1]))).convert("RGB")


def pixelado(foto, veces):
    """La foto en su tamaño de dibujo, con cada pixel agrandado parejo."""
    return imagen(foto).resize(LADO, Image.NEAREST).resize((LADO[0] * veces, LADO[1] * veces), Image.NEAREST)


def cuadros(navegador, sitio):
    pagina = navegador.new_page()
    pagina.goto(sitio + "/banco.html")
    pagina.wait_for_function("window.listo")
    for mundo, escena in ESCENAS.items():
        foto = pagina.evaluate("a => escena(...a)", [*LADO, escena])
        guarda_webp(pixelado(foto, 3), f"cuadro-{mundo}.webp", lossless=True, quality=100)
    fotos = [pixelado(foto, 1).crop(CERCA) for foto in pagina.evaluate("a => minuto(...a)", [*LADO, 12])]
    tira = Image.new("RGB", (fotos[0].width * len(fotos), fotos[0].height))
    for i, foto in enumerate(fotos):
        tira.paste(foto, (i * foto.width, 0))
    guarda_webp(tira, "tira.webp", quality=70)


def tarjeta(navegador, sitio):
    pagina = navegador.new_page(viewport={"width": 1200, "height": 630})
    pagina.goto(sitio + "/tarjeta.html", wait_until="networkidle")
    guarda(Image.open(io.BytesIO(pagina.screenshot())).convert("RGB"), "compartir.jpg", quality=88)


def main(carpeta):
    IMG.mkdir(exist_ok=True)
    dibujos(carpeta)
    servidor = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Servidor, directory=DOCS))
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        navegador = p.chromium.launch()
        for hace in (cuadros, tarjeta):
            hace(navegador, f"http://127.0.0.1:{servidor.server_port}")
        navegador.close()
    servidor.shutdown()


if __name__ == "__main__":
    main(Path(sys.argv[1]))
