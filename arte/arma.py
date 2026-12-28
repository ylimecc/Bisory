"""Empaca los dibujos de Benny Runner para la web.

    python arte/arma.py <carpeta con los dibujos>

La carpeta trae benny/, cosas/, una por mundo y medidas.json. Aquí solo se acomodan en hojas: ningún dibujo se retoca.
Escribe docs/juego/img/*.webp y docs/juego/hojas.js.
"""
import json
import sys
from pathlib import Path

from PIL import Image

JUEGO = Path(__file__).resolve().parent.parent / "docs" / "juego"
AIRE = 2   # pixeles vacíos entre un dibujo y otro: ahí cabe la orilla que Benny lleva en cada mundo


def acomoda(dibujos, ancho):
    """Junta los dibujos por renglones, del más alto al más bajo.
    Devuelve la hoja y, por nombre, x, y, ancho y alto de cada uno."""
    x = y = AIRE
    alto = 0
    sitio = {}
    for nombre, im in sorted(dibujos.items(), key=lambda q: (-q[1].height, q[0])):
        if x + im.width + AIRE > ancho:
            x, y, alto = AIRE, y + alto + AIRE, 0
        sitio[nombre] = [x, y, im.width, im.height]
        x += im.width + AIRE
        alto = max(alto, im.height)
    hoja = Image.new("RGBA", (max(a + c for a, _, c, _ in sitio.values()) + AIRE, y + alto + AIRE))
    for nombre, im in dibujos.items():
        hoja.paste(im, tuple(sitio[nombre][:2]))
    return hoja, sitio


def empaca(carpeta, ancho):
    """Una carpeta de dibujos se vuelve una hoja; devuelve dónde quedó cada uno."""
    hoja, sitio = acomoda({r.stem: Image.open(r).convert("RGBA") for r in carpeta.glob("*.png")}, ancho)
    ruta = JUEGO / "img" / f"{carpeta.name}.webp"
    hoja.save(ruta, lossless=True, quality=100, method=6)
    print(f"{ruta.stat().st_size / 1024:7.1f} KB  {carpeta.name}  {hoja.width} x {hoja.height}")
    return sitio


def paisaje(sitio, medidas):
    """Las piezas de un mundo: cielo, sol, capas de atrás para adelante, suelo y, si hay, frente."""
    piezas = {m["nombre"]: {"de": sitio[m["nombre"]], **{k: v for k, v in m.items() if k != "nombre"}} for m in medidas}
    capas = [piezas.pop(m["nombre"]) for m in medidas if m["nombre"].startswith("capa")]
    return {**piezas, "capas": capas}


def renglon(clave, valor, sangria="  "):
    """Una entrada de un objeto de JavaScript; las listas de números van en un solo renglón."""
    if isinstance(valor, dict) and not any(isinstance(v, (dict, list)) and k != "de" for k, v in valor.items()):
        valor = "{ " + ", ".join(f"{k}: {json.dumps(v)}" for k, v in valor.items()) + " }"
    elif isinstance(valor, dict):
        valor = "{\n" + "".join(renglon(k, v, sangria + "  ") for k, v in valor.items()) + sangria + "}"
    elif isinstance(valor[0], dict):
        valor = "[\n" + "".join(renglon(None, v, sangria + "  ") for v in valor) + sangria + "]"
    return f"{sangria}{f'{clave}: ' if clave else ''}{valor},\n"


def main(carpeta):
    medidas = json.loads((carpeta / "medidas.json").read_text(encoding="utf-8"))
    benny, cosas = empaca(carpeta / "benny", 600), empaca(carpeta / "cosas", 300)
    mundos = {m: paisaje(empaca(carpeta / m, 1400), L) for m, L in medidas["mundos"].items()}
    partes = [
        ("Benny: x, y, ancho y alto en su hoja; después, dónde empieza el dibujo y dónde va el nudo de su paliacate,\n"
         "// contados desde donde pisa.",
         "BENNY", {n: benny[n] + medidas["benny"][n] for n in sorted(benny)}),
        ("Lo demás: x, y, ancho y alto en su hoja.", "COSAS", dict(sorted(cosas.items()))),
        ("Cada mundo, de atrás para adelante. y: contada desde el camino. ritmo: qué tan rápido pasa; 1 es el camino.",
         "PAISAJES", mundos),
    ]
    texto = "// Lo escribe arte/arma.py: no se edita a mano.\n"
    for dice, nombre, valor in partes:
        renglones = "".join(renglon(k, v) for k, v in valor.items())
        texto += f"\n// {dice}\nexport const {nombre} = {{\n{renglones}}};\n"
    (JUEGO / "hojas.js").write_text(texto, encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
