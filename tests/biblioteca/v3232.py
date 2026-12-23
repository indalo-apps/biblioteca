# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# 3.23.2: ninguna portada se sale de su caja, sea cual sea su forma, en la cuadrícula, la lista e Inicio. Con el motor de Safari
# (WebKit), que es donde fallaba, y con Chromium. Página fija con los estilos de la app: no necesita libros.
#   python3 -m http.server 8123 &   y   python3 tests/biblioteca/v3232.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
FORMAS = [1.0, 1.3, 1.5, 1.6, 1.68, 1.9, "corto", "largo"]
def por(r):
    if isinstance(r, float):
        return f"<img alt='' src=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='{int(400*r)}'%3E%3Crect width='400' height='900' fill='green'/%3E%3C/svg%3E\">"
    return f'<span class="falsa"><b>{"Título" if r == "corto" else "Un título larguísimo que ocupa muchos renglones y no cabe " * 3}</b><span>Autor</span></span>'
def boton(r): return f'<button class="lib-p">{por(r)}</button>'
def lib(r): return f'<div class="lib">{boton(r)}<div class="lib-t"><b>Título</b><small>Autor</small></div></div>'
CSS = "".join(f'<link rel="stylesheet" href="{URL}css/{c}.css">' for c in "base biblioteca hojas notas inicio ajustes resumen lector pdf".split())
CUERPOS = {"la cuadrícula": '<div id="estante" class="titulos">' + "".join(map(lib, FORMAS * 2)) + "</div>",
           "la lista": '<div id="estante" class="lista">' + "".join(map(lib, FORMAS)) + "</div>",
           "Inicio": '<div style="display:flex;gap:16px">' + "".join(f'<div class="ini-c">{boton(r)}</div>' for r in FORMAS) + "</div>",
           "«Seguir leyendo»": '<div style="display:flex;gap:16px">' + "".join(f'<div class="ini-sl">{boton(r)}<div>x</div></div>' for r in FORMAS) + "</div>"}
MIDE = """()=>[...document.querySelectorAll('.lib-p')].map((b,i)=>{const c=b.firstElementChild,x=b.getBoundingClientRect(),y=c.getBoundingClientRect(),
 sale=Math.max(x.top-y.top,y.bottom-x.bottom,x.left-y.left,y.right-x.right),forma=c.naturalWidth?c.naturalHeight/c.naturalWidth:1.5;
 return sale>1||Math.abs(y.height/y.width-forma)>.05||y.height<x.height*.6||x.height<x.width*1.4?`${i}: sale ${sale.toFixed(1)}, ${y.width.toFixed(0)}×${y.height.toFixed(0)} en ${x.width.toFixed(0)}×${x.height.toFixed(0)}`:''}).filter(Boolean)"""
with sync_playwright() as p:
    for motor in ("chromium", "webkit"):
        t = getattr(p, motor)
        if not os.path.exists(t.executable_path):
            if motor == "webkit" and not os.environ.get("CI"): print("  (sin WebKit: solo se comprueba en GitHub)"); continue
        b = t.launch()
        for ancho in (393, 1100, 1366):
            pg = b.new_page(viewport={"width": ancho, "height": 900}); pg.goto(URL + "version.json")
            for donde, h in CUERPOS.items():
                pg.set_content(f"<!doctype html><html data-t='claro'><head>{CSS}</head><body>{h}</body></html>", wait_until="load"); pg.wait_for_timeout(200)
                m = pg.evaluate(MIDE); ok(not m, f"{motor} {ancho}: en {donde}, cada portada cabe en su caja {m or ''}")
            pg.close()
        b.close()
print("FALLOS:", fallos) if fallos else print("Todo bien"); sys.exit(bool(fallos))
