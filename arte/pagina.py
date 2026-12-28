"""Las imágenes de la portada: los dibujos de Benny, cuatro cuadros del juego, la tira del último minuto y la tarjeta para compartir.
   python arte/pagina.py <carpeta con los dibujos de Benny>
Los dibujos solo se recortan y se achican. Los cuadros los pinta el mismo juego del sitio, con una escena acomodada a mano."""
import functools, http.server, io, sys, threading
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent; DOCS, IMG = RAIZ / "docs", RAIZ / "docs/img"

# Cada escena: mundo, altura de Benny, velocidad vertical, turbo, obstáculos [tipo, x, y] y huesos [x, y], en metros desde Benny.
ESCENAS = {
    "parque": (0, 2.15, 2.6, 0, [["hidrante", .55, 0], ["cono", 7.2, 0]], [[1.5, 3.35], [2.4, 2.95], [3.2, 2.2]]),
    "playa": (1, 0, 0, 0, [["paloma", 3.1, 2.7]], [[1.9, .9], [2.7, .9], [3.5, .9], [4.3, .9]]),
    "nieve": (2, 1.2, 4.6, 4, [["cono", 2.6, 0], ["cono", 3.7, 0]], [[1.7, 2.9], [2.6, 3.3], [3.5, 3.3], [4.4, 2.9]]),
    "ciudad": (3, 0, 0, 0, [["hidrante", 5.4, 0]], [[3.7, 2.4], [4.6, 3.2], [5.5, 3.4], [6.4, 3.2]]),
}
BANCO = """<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="/fonts/fonts.css"><canvas id="l"></canvas><script type="module">
import { Pintor } from "/juego/pintor.js"; import { Partida } from "/juego/partida.js"; import { nueva } from "/juego/reglas.js";
await document.fonts.load('800 40px "Big Shoulders Display"'); const l = document.getElementById("l"), abre = async (w, h) => { const p = new Pintor(l, { ruta: "/juego/img/", numero: "60" }); await p.prepara(); await p.abreLosDemas(); p.mide(w, h, 2); return p; };
const foto = () => l.toDataURL("image/png");
window.escena = async (w, h, [mundo, y, vy, turbo, cosas, premios]) => {
  const p = await abre(w, h), g = nueva(), x = 61.5 + mundo * 9; Object.assign(g, { mundo, x, y, vy, turbo, piso: !y, v: 12, t: 9, marco: 900, cosas: cosas.map(([tipo, dx, dy]) => ({ tipo, x: x + dx, y: dy, vx: 0 })), premios: premios.map(([dx, dy]) => ({ tipo: "hueso", x: x + dx, y: dy })) });
  const quieta = { estado: "corre", vista: g, g, pausada: false }; for (let i = 0; i < 90; i++) p.pinta(quieta, 1 / 60); return foto(); };
window.minuto = async (w, h, cuantos) => { const p = await abre(w, h), s = new Partida({ ancho: 17, auto: true, semilla: () => 11, avisa: (a, q) => p.efectos.avisa(a, q) }), F = [];
  for (let i = 1; i <= 3600; i++) { s.paso(1 / 60); p.pinta(s, 1 / 60); if ((i + 1800 / cuantos) % (3600 / cuantos) === 0) F.push(foto()); } return F; };
window.listo = 1;</script>"""

def imagen(dato): import base64; return Image.open(io.BytesIO(base64.b64decode(dato.split(",")[1]))).convert("RGB")
def guarda(im, nombre, calidad): IMG.mkdir(exist_ok=True); im.save(IMG / nombre, optimize=True, **({"quality": calidad, "method": 6} if nombre.endswith("webp") else {"quality": calidad} if calidad else {})); print(f"{(IMG / nombre).stat().st_size / 1024:7.1f} KB  {nombre}  {im.width} x {im.height}")
def dibujo(ruta, ancho):   # sin el aire de alrededor
    im = Image.open(ruta).convert("RGBA"); im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()); return im.resize((ancho, round(ancho * im.height / im.width)), Image.LANCZOS)

class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        hoja = {"/banco": BANCO, "/tarjeta": TARJETA}.get(self.path)
        if not hoja: return super().do_GET()
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers(); self.wfile.write(hoja.encode())

TARJETA = """<!DOCTYPE html><html lang="es"><meta charset="utf-8"><link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/portada.css"><style>
body{width:1200px;height:630px;overflow:hidden;position:relative;background:radial-gradient(700px 520px at 78% 52%,rgba(56,158,222,.42),transparent),var(--noche)}*{animation:none!important}
.marca{position:absolute;left:60px;top:46px;font-size:46px;gap:14px}.marca i{width:17px;height:17px}h1{position:absolute;left:58px;top:124px;font-size:128px;line-height:.95}.ventana{position:absolute;left:44px;right:44px;top:432px;height:420px;padding:14px;border-radius:54px}
.pantalla{height:100%;aspect-ratio:auto;background:url(/img/cuadro-parque.webp) 50% 8%/100% auto}.asomado{position:absolute;left:auto;right:76px;top:54px;width:416px;margin:0}.asomado::before{display:none}</style>
<p class="marca"><i></i>BISORY<i></i></p><h1>Tu consola, <em>en tu monitor</em></h1><div class="asomado"><i class="cuerpo"></i><i class="patas"></i></div><div class="ventana marco"><div class="pantalla"></div></div></html>"""

def cuadros():
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Servidor, directory=DOCS)); threading.Thread(target=s.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]); g = b.new_page(); g.on("pageerror", lambda e: sys.exit(f"falló el juego: {e}")); g.goto(f"http://127.0.0.1:{s.server_port}/banco"); g.wait_for_function("window.listo")
        for mundo, escena in ESCENAS.items(): guarda(imagen(g.evaluate("([w, h, e]) => escena(w, h, e)", [600, 338, escena])), f"cuadro-{mundo}.webp", 82)
        F = [imagen(f) for f in g.evaluate("([w, h, n]) => minuto(w, h, n)", [400, 225, 12])]; tira = Image.new("RGB", (12 * 320, 180))
        for i, f in enumerate(F): tira.paste(f.resize((320, 180), Image.LANCZOS), (i * 320, 0))
        guarda(tira, "tira.webp", 80)
        h = b.new_page(viewport={"width": 1200, "height": 630}); h.goto(f"http://127.0.0.1:{s.server_port}/tarjeta", wait_until="networkidle"); h.evaluate("document.fonts.ready"); guarda(Image.open(io.BytesIO(h.screenshot())).convert("RGB"), "compartir.jpg", 88); b.close()
    s.shutdown()

if __name__ == "__main__":
    D = Path(sys.argv[1])
    for archivo, nombre, ancho in (("bisory icon.png", "benny-asomado.webp", 920), ("bisory hi.png", "benny-saluda.webp", 1000), ("bisory icon frame.png", "benny-icono.webp", 412)): guarda(dibujo(D / archivo, ancho), nombre, 88)
    logo = dibujo(D / "bisory icon frame.png", 480); cuadro = Image.new("RGBA", (max(logo.size),) * 2); cuadro.paste(logo, ((cuadro.width - logo.width) // 2, (cuadro.height - logo.height) // 2)); cuadro.save(DOCS / "icon.ico", sizes=[(t, t) for t in (16, 24, 32, 48)])
    logo = dibujo(D / "bisory icon frame.png", 156); ficha = Image.new("RGB", (180, 180), "#0a0f18"); ficha.paste(logo, ((180 - logo.width) // 2, (180 - logo.height) // 2), logo); guarda(ficha, "icono-180.png", None)
    cuadros()
