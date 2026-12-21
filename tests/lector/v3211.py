# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.21.1: en Aa › Personalizar texto cada botón de letra se ve con su propia letra (las comillas no cortan el style).
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   python3 tests/lector/v3211.py
import os, sys, tempfile, io, zipfile, struct, zlib
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
src = open(os.path.join(os.path.dirname(__file__), "v221.py")).read()
exec(src[src.index("def png("):src.index("AXEJS =")])
with tempfile.TemporaryDirectory() as d:
    r = os.path.join(d, "es.epub"); open(r, "wb").write(epub("Letras", "es", "x", "Una frase para ver la letra."))
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800)
        v = pg.evaluate("()=>VERSION"); ok(tuple(int(x) for x in v.split(".")) >= (3, 21, 1), f"versión 3.21.1 o posterior ({v})")
        pg.set_input_files("#f-libro", [r]); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===1)", timeout=20000); pg.wait_for_timeout(300)
        pg.evaluate("()=>location.hash='#leer/'+LIBROS[0].id"); pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(300)
        pg.evaluate("()=>{AA_ABRE.texto=true;abrirTexto()}"); pg.wait_for_timeout(300)
        res = pg.evaluate("""()=>[...document.querySelectorAll('.fuentes [data-f]')].map(b=>{const k=b.dataset.f,ff=getComputedStyle(b).fontFamily;
          const want=k==='tema'?fuenteDelTema():FUENTES[k].css;const first=want.split(',')[0].replace(/["']/g,'').trim();
          return [k,ff.replace(/["']/g,'').includes(first),ff]})""")
        for k, bien, ff in res: ok(bien, f"el botón «{k}» va en su letra ({ff})")
        ok(len(res) >= 3, f"hay botones de letra ({len(res)})")
        t = pg.evaluate("()=>[...document.querySelectorAll('.tema-aa')].map(s=>getComputedStyle(s).fontFamily)")
        ok(all(t) and len(set(t)) >= 2, f"el «Aa» de los temas lleva la letra de cada tema {sorted(set(t))}")
        b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS:\n- " + "\n- ".join(fallos)))
raise SystemExit(1 if fallos else 0)
