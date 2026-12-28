"""Pinta las piezas de mundo.glsl con la tarjeta gráfica y las entrega como imágenes de Pillow, con transparencia."""
import base64
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ARTE = Path(__file__).resolve().parent
CON_TARJETA = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]


class Pintor:
    """`with Pintor() as p: p.pinta("PISTA", mundo=0, ancho=…)`"""

    def __enter__(self):
        self.fuente = (ARTE / "mundo.glsl").read_text(encoding="utf-8")
        self.playwright = sync_playwright().start()
        self.navegador = self.playwright.chromium.launch(args=CON_TARJETA)
        self.pagina = self.navegador.new_page()
        self.pagina.set_content((ARTE / "pinta.html").read_text(encoding="utf-8"))
        return self

    def __exit__(self, *_):
        self.navegador.close()
        self.playwright.stop()

    def pinta(self, pieza, mundo, ancho, alto, x0, y0, mpp, cada=20., giro=0.):
        """ancho y alto, en pixeles. x0 y y0: la esquina de abajo a la izquierda, en metros.
        mpp: metros por pixel. cada: a cuántos metros se repite. giro: de 0 a 1, en qué va su animación."""
        define = f"#version 300 es\n#define PIEZA {pieza}\n#define MUNDO {mundo}\n"
        fuente = self.fuente.replace("#version 300 es\n", define, 1)
        self.pagina.evaluate("a => programa(...a)", [f"{pieza}-{mundo}", fuente])
        muestras = 16
        datos = self.pagina.evaluate("a => imagen(...a)", [ancho, alto, x0, y0, mpp, cada, giro, muestras])
        return Image.frombytes("RGBA", (ancho, alto), base64.b64decode(datos))
