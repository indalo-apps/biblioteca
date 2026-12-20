# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.15 (auditoría de usabilidad y aspecto). Uso:
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &        (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/general/v215.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, nombre):
    if not pg.evaluate("()=>!!window.axe"): pg.add_script_tag(path=AXE)
    r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not r, f"axe sin avisos en {nombre}" + ("" if not r else " → " + "; ".join(r)))
with sync_playwright() as p:
    b = p.chromium.launch()
    for esquema in ["light", "dark"]:
        print("--", esquema)
        ctx = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, locale="es-ES", color_scheme=esquema)
        pg = ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(500)
        pg.set_input_files("#f-libro", EPUB); pg.wait_for_selector(".lib, .ini-c", timeout=20000); pg.wait_for_timeout(800)
        if pg.is_visible("#sheet"): pg.keyboard.press("Escape")
        # cabeceras
        pg.click("#pestanas [data-nav=notas]"); pg.wait_for_timeout(300)
        ok(not pg.is_visible("#b-anadir"), "«Añadir libro» no sale en Notas")
        pg.click("#pestanas [data-nav=buscar]"); pg.wait_for_timeout(300)
        ok(not pg.is_visible("#b-anadir"), "«Añadir libro» no sale en Buscar")
        ok(pg.evaluate("()=>{const c=document.querySelector('.cab');return c.offsetHeight<90}"), "en Buscar el título y los botones van en una sola línea")
        pg.click("#pestanas [data-nav=todo]"); pg.wait_for_timeout(300)
        ok(pg.is_visible("#b-anadir"), "«Añadir libro» sí sale en Biblioteca")
        # lector
        pg.evaluate("()=>{location.hash='#leer/'+LIBROS[0].id}"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(900)
        pg.evaluate("()=>lector.irACap(1,'ini')"); pg.wait_for_timeout(500)
        ok("última página del capítulo" not in pg.inner_text("#lt-run-bot") or pg.evaluate("()=>lector.cap")!=0, "la portada no dice «última página del capítulo»")
        pg.evaluate("()=>{document.getElementById('lector').classList.add('chrome')}"); pg.click("#lt-bot [data-a=subrayar]"); pg.wait_for_timeout(300)
        cab = pg.evaluate("()=>[...document.querySelectorAll('#lt-bot .col')].map(b=>b.scrollWidth<=b.clientWidth+1&&parseFloat(getComputedStyle(b).fontSize)>=12)")
        ok(all(cab) and len(cab) == 6, "los nombres de la barra de colores caben enteros y van a 12 px o más")
        ok(pg.evaluate("()=>[...document.querySelectorAll('#lt-bot .col[data-modo=sub] i b')].filter(x=>x.textContent.trim()).length")==0, "3.18: los colores van sin forma (★ ◆ ? # quitados a petición)")
        cdp = ctx.new_cdp_session(pg)
        ft = pg.evaluate("()=>lector.fichas().slice(0,30).map(x=>x.r[0]).map(r=>[r.left,r.top,r.right,r.bottom])")
        a0, z0 = ft[3], ft[12]
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": a0[0] + 3, "y": (a0[1] + a0[3]) / 2}]})
        for k in range(1, 7): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": a0[0] + (z0[2] - a0[0]) * k / 6, "y": (a0[1] + a0[3]) / 2 + (z0[1] - a0[1]) * k / 6}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>(MARC.get(lector.cap)||[]).length") >= 1, "se subraya arrastrando en Subrayar")
        # aviso abajo, sin tapar el título, y se va al cambiar de pantalla
        pg.evaluate("()=>toast('Subrayado guardado',{label:'Deshacer',fn:()=>{}})"); pg.wait_for_timeout(300)
        r = pg.evaluate("()=>document.getElementById('toast').getBoundingClientRect().top")
        ok(r > 844 / 2, f"en el lector el aviso sale en la mitad de abajo ({round(r)} px)")
        pg.click("#lt-bot [data-a=listo]"); pg.wait_for_timeout(200)
        pg.evaluate("()=>{location.hash='#resumen/'+LIBROS[0].id}"); pg.wait_for_selector("#resumen:not([hidden])"); pg.wait_for_timeout(400)
        ok(not pg.evaluate("()=>document.getElementById('toast').classList.contains('on')"), "el aviso se quita al ir al Resumen")
        ok(pg.locator("#resumen .exportar .btn.primario").count() == 0 and pg.locator("#resumen .exportar svg").count() == 4, "exportar: cuatro botones iguales con icono, sin burdeos relleno")
        ok("Volver" in pg.inner_text("#resumen [data-r=atras]"), "el botón de volver del Resumen lleva texto")
        axe(pg, "Resumen")
        pg.click("#resumen [data-r=atras]"); pg.wait_for_timeout(300)
        pg.evaluate("()=>{location.hash='#leer/'+LIBROS[0].id}"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(700)
        # Aa
        pg.evaluate("()=>abrirTexto()"); pg.wait_for_timeout(300)
        ok(pg.locator("#sheet details.aa-sec").count() == 5 and pg.locator("#sheet details.aa-sec[open]").count() == 0, "Aa: «Personalizar texto», «Pantalla» (2.21), «Pistas de palabras» (3.14), «Subrayado» y «Consultas al subrayar» (3.20) empiezan cerrados")
        ok(pg.locator("#sheet .sheet-pie").count() == 0, "Aa: sin botón «Listo» abajo, solo el aspa")
        axe(pg, "Aa")
        pg.click("#sheet details[data-sec=sub] summary"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>getComputedStyle(document.getElementById('aa-sint')).accentColor")!="auto", "el deslizador de intensidad usa el color de la app")
        pg.click("#sheet .xbtn"); pg.wait_for_timeout(200)
        pg.evaluate("()=>abrirTexto()"); pg.wait_for_timeout(300)
        ok(pg.locator("#sheet details[data-sec=sub][open]").count() == 1, "Aa recuerda el apartado que dejaste abierto")
        ok(pg.locator("#sheet [data-f=athelas]").count() == 0, "fuera de Apple no salen las letras que no hay (Athelas)")
        pg.click("#sheet .xbtn"); pg.wait_for_timeout(200)
        # panel de notas
        pg.evaluate("()=>abrirPanel('marcas')"); pg.wait_for_timeout(300)
        ok(pg.inner_text("#sh-t") == pg.evaluate("()=>L.titulo"), "la hoja de Contenido/Marcadores/Notas lleva el título del libro")
        ok(pg.locator("#sheet .sheet-pie").count() == 0, "la hoja del panel no repite «Cerrar» abajo")
        ok(pg.locator("#sheet .xbtn").count() == 1, "la hoja se cierra con el aspa")
        axe(pg, "panel de notas")
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS"))
sys.exit(1 if fallos else 0)
