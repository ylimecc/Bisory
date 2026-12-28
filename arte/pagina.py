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

from pinta import ARTE, CON_TARJETA

DOCS = ARTE.parent / "docs"
IMG = DOCS / "img"
NOCHE = "#0a0f18"

# y y vy: altura de Benny y su velocidad hacia arriba. cosas: [tipo, x, y]. huesos: [x, y]. En metros desde Benny.
ESCENAS = {
    "parque": dict(mundo=0, y=2.15, vy=2.6, cosas=[["hidrante", .55], ["cono", 7.2]],
                   huesos=[[1.5, 3.35], [2.4, 2.95], [3.2, 2.2]]),
    "playa": dict(mundo=1, cosas=[["paloma", 3.1, 2.7]], huesos=[[1.9, .9], [2.7, .9], [3.5, .9], [4.3, .9]]),
    "nieve": dict(mundo=2, y=1.2, vy=4.6, turbo=4, cosas=[["cono", 2.6], ["cono", 3.7]],
                  huesos=[[1.7, 2.9], [2.6, 3.3], [3.5, 3.3], [4.4, 2.9]]),
    "ciudad": dict(mundo=3, cosas=[["hidrante", 5.4]], huesos=[[3.7, 2.4], [4.6, 3.2], [5.5, 3.4], [6.4, 3.2]]),
}


def guarda(im, nombre, **opciones):
    im.save(IMG / nombre, optimize=True, **opciones)
    print(f"{(IMG / nombre).stat().st_size / 1024:7.1f} KB  {nombre}  {im.width} x {im.height}")


def guarda_webp(im, nombre, calidad):
    guarda(im, nombre, quality=calidad, method=6)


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
    guarda_webp(dibujo(carpeta / "bisory icon.png", 920), "benny-asomado.webp", 88)
    guarda_webp(dibujo(carpeta / "bisory hi.png", 1000), "benny-saluda.webp", 88)
    logo = carpeta / "bisory icon frame.png"
    guarda_webp(dibujo(logo, 412), "benny-icono.webp", 88)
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


def cuadros(navegador, sitio):
    pagina = navegador.new_page()
    pagina.goto(sitio + "/banco.html")
    pagina.wait_for_function("window.listo")
    for mundo, escena in ESCENAS.items():
        guarda_webp(imagen(pagina.evaluate("a => escena(...a)", [600, 338, escena])), f"cuadro-{mundo}.webp", 82)
    fotos = pagina.evaluate("a => minuto(...a)", [400, 225, 12])
    tira = Image.new("RGB", (320 * len(fotos), 180))
    for i, foto in enumerate(fotos):
        tira.paste(imagen(foto).resize((320, 180), Image.LANCZOS), (i * 320, 0))
    guarda_webp(tira, "tira.webp", 80)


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
        navegador = p.chromium.launch(args=CON_TARJETA)
        for hace in (cuadros, tarjeta):
            hace(navegador, f"http://127.0.0.1:{servidor.server_port}")
        navegador.close()
    servidor.shutdown()


if __name__ == "__main__":
    main(Path(sys.argv[1]))
