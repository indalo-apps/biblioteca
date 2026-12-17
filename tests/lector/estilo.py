# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba del estilo del libro (2.3): se respeta lo de forma y se descarta lo peligroso. Uso:
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &        (desde la carpeta de la app)
#   python3 tests/lector/estilo.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
EST = lambda pg, sel, prop: pg.evaluate("([s,p])=>{const e=document.querySelector('#lt-cols '+s);return e?getComputedStyle(e)[p]:null}", [sel, prop])

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={"width": 1440, "height": 900}, locale="es-ES").new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(600)
    pg.set_input_files("#f-libro", EPUB); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    pg.evaluate("()=>{PREF.lector.dos=false;guardaPref()}")
    id = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)"); pg.evaluate(f"()=>{{location.hash='#leer/{id}'}}"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(800)
    pg.evaluate("()=>lector.irACap(1,'ini')"); pg.wait_for_timeout(600)

    print("  -- con el estilo del libro --")
    ok(EST(pg, "h1", "textAlign") == "center", "el título del editor sale centrado")
    ok(float(EST(pg, "h1", "marginTop").replace("px", "")) > 40, "con el margen superior que pidió el editor")
    ok(EST(pg, "h1", "color") == pg.evaluate("()=>getComputedStyle(document.querySelector('#lt-cols')).color"), "pero no con su color (azul)")
    ok("Comic" not in EST(pg, "h1", "fontFamily"), "ni con su tipo de letra")
    ok(EST(pg, "p", "color") != "rgb(255, 0, 0)" and EST(pg, "p", "fontSize") == "20px", "ni el rojo ni los 40 px de los párrafos")
    ok(abs(float(EST(pg, ".cap", "lineHeight").replace("px", "")) - 26) < 1.5, "el interlineado del libro (1,3) manda sobre el de la app")
    pg.evaluate("()=>lector.irACap(1,'ini')"); pg.wait_for_timeout(300)
    t_con = pg.evaluate("()=>lector.T.total")

    print("  -- lo peligroso no pasa --")
    pg.evaluate("()=>lector.irACap(2,'ini')"); pg.wait_for_timeout(500)
    h2 = pg.evaluate("()=>{const e=document.querySelector('#lt-cols h2');const c=getComputedStyle(e);return {d:c.display,p:c.position,col:c.color,ta:c.textAlign}}")
    ok(h2["d"] == "block" and h2["p"] == "static", f"display:none y position:fixed/absolute no se aplican ({h2['d']}, {h2['p']})")
    ok(h2["ta"] == "right" and h2["col"] != "rgb(0, 128, 0)", "el estilo en línea deja la alineación y quita el color")
    ok(pg.evaluate("()=>getComputedStyle(document.querySelector('#lt-cols p'),'::before').content") in ("none", "normal"), "los ::before del editor no se aplican")
    css = pg.evaluate("()=>document.getElementById('estilo-libro').textContent")
    ok("@import" not in css and "url(" not in css and "color" not in css and "position" not in css and "display" not in css, "el CSS final no tiene @import, url(), color, position ni display")
    ok(all(l.startswith("#lt-cols ") for l in css.strip().split("\n") if l), "todas las reglas están acotadas al capítulo")

    print("  -- versalitas, clases y notas --")
    pg.evaluate("()=>lector.irACap(1,'ini')"); pg.wait_for_timeout(500)
    ok(pg.evaluate("()=>getComputedStyle(document.querySelector('#lt-cols .x-vc')).fontVariantCaps") == "small-caps", "las versalitas por clase funcionan")
    ok(pg.evaluate("()=>document.querySelector('#lt-cols a[data-nota]')!==null"), "la llamada a nota al pie está marcada")
    fs = pg.evaluate("()=>{const a=document.querySelector('#lt-cols a[data-nota]');return getComputedStyle(a).textDecorationLine}")
    ok(fs == "none", "y sin subrayar")

    print("  -- sin el estilo del libro --")
    pg.evaluate("()=>{PREF.lector.estilo='app';guardaPref();aplicaPrefLector(true)}"); pg.wait_for_timeout(900)
    ok(EST(pg, "h1", "textAlign") != "center", "al quitarlo, el título vuelve a la izquierda")
    ok(pg.evaluate("()=>document.getElementById('estilo-libro').textContent") == "", "y no queda CSS del editor")
    ok(pg.evaluate("()=>lector.T.total") == t_con, "el texto del capítulo no cambia (los subrayados siguen valiendo)")
    pg.evaluate("()=>{PREF.lector.estilo='libro';guardaPref();aplicaPrefLector(true)}"); pg.wait_for_timeout(900)
    ok(EST(pg, "h1", "textAlign") == "center", "al ponerlo otra vez, vuelve")

    print("  -- ordenador: barras que se esconden --")
    pg.mouse.move(700, 450); pg.mouse.move(720, 470); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>document.getElementById('lector').classList.contains('chrome')") and pg.is_visible("[data-a=p-indice]"), "al mover el ratón salen las barras")
    pg.wait_for_timeout(3200)
    ok(not pg.evaluate("()=>document.getElementById('lector').classList.contains('chrome')"), "y se esconden solas")
    ok(pg.evaluate("()=>document.getElementById('lt-run-bot').textContent") .strip().isdigit(), f"abajo solo el número de página («{pg.inner_text('#lt-run-bot')}»)")
    ok(pg.inner_text("#lt-run-top").strip() == "El método de ver", "arriba, el título del libro")
    pg.keyboard.press("Tab"); pg.keyboard.press("Tab"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>document.getElementById('lector').classList.contains('chrome')"), "con el teclado (Tab) también salen")
    pg.mouse.move(700, 100); pg.wait_for_timeout(200); pg.mouse.move(710, 110); pg.wait_for_timeout(300)
    r = pg.evaluate("()=>{const t=document.getElementById('lt-prog-t'),b=t.getBoundingClientRect();return {w:t.scrollWidth<=t.clientWidth+1,h:b.height}}")
    ok(r["w"], "el texto de la barra de abajo no se corta")
    ok(pg.evaluate("()=>PREF.lector.justificar===true"), "justificado por defecto")
    ok(not errs, "sin errores en la consola" + ("" if not errs else ": " + "; ".join(errs[:2])))
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS")); sys.exit(1 if fallos else 0)
