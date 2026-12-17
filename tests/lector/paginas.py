# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la numeración de la edición impresa (2.3): solo si el EPUB trae «page-list». Uso:
#   python3 -m http.server 8123 &        (desde la carpeta de la app)
#   python3 tests/lector/paginas.py
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import hacer_epub
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
# EPUB con lista de páginas: 91 a 96 repartidas por los capítulos
lista = '<nav epub:type="page-list"><ol><li><a href="cap1.xhtml#c1">91</a></li><li><a href="cap2.xhtml#c2">92</a></li><li><a href="cap2.xhtml#s21">93</a></li><li><a href="cap2.xhtml#s22">94</a></li><li><a href="cap3.xhtml#c3">95</a></li><li><a href="notas.xhtml#n1">96</a></li></ol></nav>'
hacer_epub.nav = hacer_epub.nav.replace("</body>", lista + "</body>")
CON, SIN = "/tmp/con-paginas.epub", os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
hacer_epub.hacer(CON)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(bypass_csp=True, viewport={"width": 1440, "height": 900}).new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(600)
    pg.set_input_files("#f-libro", CON); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    ok(pg.evaluate("()=>DB.todos('libros').then(l=>l[0].pl.length)") == 6, "al importar guarda las 6 páginas de la edición impresa")
    pg.evaluate("()=>{PREF.lector.dos=false;guardaPref()}")
    id = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)"); pg.evaluate(f"()=>{{location.hash='#leer/{id}'}}"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(800)
    pg.evaluate("()=>lector.irACap(2,'ini')"); pg.wait_for_timeout(500)
    ok(pg.inner_text("#lt-run-bot").strip() == "92", f"en el capítulo 2 abajo pone 92 («{pg.inner_text('#lt-run-bot')}»)")
    pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(500)
    ok(pg.inner_text("#lt-run-bot").strip() == "95", f"y en el siguiente avanza («{pg.inner_text('#lt-run-bot')}»)")
    pg.evaluate("()=>chromeVer()"); pg.wait_for_timeout(200)
    ok("edición impresa" in pg.inner_text("#lt-prog-t"), f"la barra dice que es la edición impresa («{pg.inner_text('#lt-prog-t')}»)")
    # un libro ya importado (sin «pl») lo calcula al abrirlo
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(400)
    pg.evaluate("async()=>{const l=(await DB.todos('libros'))[0];delete l.pl;await DB.put('libros',l)}")
    pg.evaluate(f"()=>{{location.hash='#leer/{id}'}}"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1500)
    ok(pg.evaluate("()=>DB.todos('libros').then(l=>l[0].pl.length)") == 6, "un libro importado antes lo calcula al abrirlo")
    # sin lista de páginas todo sigue como antes
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(300)
    pg.evaluate(f"async()=>{{await DB.borrarLibro('{id}',true)}}"); pg.goto(URL); pg.wait_for_timeout(500)
    pg.set_input_files("#f-libro", SIN); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(400)
    ok(pg.evaluate("()=>DB.todos('libros').then(l=>l[0].pl.length)") == 0, "sin «page-list» no se guarda nada")
    id2 = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)"); pg.evaluate(f"()=>{{PREF.lector.dos=false;location.hash='#leer/{id2}'}}"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(900)
    ok(pg.inner_text("#lt-run-bot").strip().isdigit(), f"y abajo sale el número de página de siempre («{pg.inner_text('#lt-run-bot')}»)")
    ok(not errs, "sin errores en la consola" + ("" if not errs else ": " + "; ".join(errs[:2])))
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS")); sys.exit(1 if fallos else 0)
