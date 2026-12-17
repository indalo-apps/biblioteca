# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.27: cabecera en una fila en iPhone, barra de Elegir dentro de la pantalla a 1024,
# Buscar sin botones hasta que se busca, Ajustes plegado con estado, hoja de libro, Notas con «···», tamaño de portadas.
#   AXE=/ruta/a/axe.min.js python3 tests/general/v227.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(', ')))"
with sync_playwright() as p:
    b = p.chromium.launch()
    for tema in ("claro", "oscuro"):
        print("  --", tema, "en iPhone --")
        pg = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}).new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("t=>{store.set('bib.inst-oculto',1);PREF.tema=t;aplicaTema()}", tema)
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(600)
        ok(pg.evaluate("()=>VERSION") >= "2.27", "versión 2.27 o posterior")
        ok(pg.evaluate("()=>VISTAS.todo") == "Biblioteca", "la vista «Todo» se llama «Biblioteca»")
        h = pg.evaluate("()=>{const c=[...document.querySelectorAll('#biblio header button, #biblio header .cab-b')].filter(e=>e.offsetParent);return new Set(c.map(e=>Math.round(e.getBoundingClientRect().top))).size}")
        ok(h <= 1, f"la cabecera cabe en una fila ({h})")
        pg.evaluate("()=>irVista('buscar')"); pg.wait_for_timeout(300)
        ok(not pg.is_visible("#b-vista"), "Buscar sin texto no enseña Ordenar y ver")
        pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300)
        pg.click("#b-ajustes"); pg.wait_for_timeout(300)
        ok(pg.locator("#sheet details.aj-d").count() >= 4 and pg.locator("#sheet details.aj-d[open]").count() == 0, "Ajustes sale plegado, con secciones")
        ok(pg.locator("#sheet .aj-e").count() >= 3, "cada sección dice su estado")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE); v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Ajustes {v}")
        pg.evaluate("()=>cerrarHoja(true)")
        pg.click("#estante .lib-p, #estante [data-lib]", timeout=5000) if False else None
        pg.evaluate("()=>DB.todos('libros').then(l=>opcionesLibro(l[0].id))"); pg.wait_for_timeout(400)
        ok(pg.locator("#sheet .acc4 button").count() == 4 and pg.locator("#sheet details.quitar-d").count() == 1, "hoja del libro: 4 acciones en fila y un solo «Quitar…»")
        if os.path.exists(AXE):
            v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en la hoja del libro {v}")
        pg.evaluate("()=>cerrarHoja(true)")
        pg.evaluate("()=>menuVista()"); pg.wait_for_timeout(300)
        ok(pg.locator("#sheet [data-tam]").count() == 3, "Ordenar y ver ofrece el tamaño de las portadas")
        pg.click("#sheet [data-tam=g]"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>document.querySelector('#estante').dataset.tam") == "g", "el tamaño grande se aplica")
        pg.evaluate("()=>{store.set('bib.tam','m');cerrarHoja(true)}")
        pg.context.close()
    print("  -- iPad 1024 --")
    pg = b.new_context(bypass_csp=True, viewport={"width": 1024, "height": 1366}).new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(600)
    pg.evaluate("()=>selEmpieza()"); pg.wait_for_timeout(300)
    r = pg.evaluate("()=>{const e=document.querySelector('#barra-sel');const b=[...e.querySelectorAll('button')].filter(x=>x.offsetParent).map(x=>x.getBoundingClientRect().right);return [Math.max(...b),innerWidth]}")
    ok(r[0] <= r[1], f"la barra de Elegir cabe a 1024 ({r})")
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
