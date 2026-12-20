# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.19: la hoja del subrayado ligera (palabra arriba, colores en círculos, nota plegada, consultas en
# lista, Copiar cita · Tarjeta · Cuaderno en una fila y Borrar aparte), en el iPhone oscuro y en el Mac claro.
#   python3 tests/hacer_epub.py tests/datos/prueba.epub ; python3 -m http.server 8123 &   y luego   python3 tests/subrayado/v319.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
FOTOS = os.environ.get("FOTOS", "")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, donde):
    if not os.path.exists(AXE): print("  (sin axe: " + AXE + ")"); return
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("()=>axe.run('#sheet').then(r=>r.violations.map(v=>v.id+': '+v.nodes.length))")
    ok(not v, f"axe sin avisos ({donde}) {v}")
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp, tema in (("iPhone oscuro", {"width": 393, "height": 852}, "dark"), ("Mac", {"width": 1280, "height": 860}, "light")):
        print("  --", nombre, "--")
        ctx = b.new_context(bypass_csp=True, viewport=vp, color_scheme=tema, has_touch=True)
        pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>VERSION") >= "3.19", "versión 3.19 o posterior")
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)
        pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
        pg.evaluate("""async()=>{const i=lector.primeroEn(lector.pag)+20,s=lector.tok.s,e=lector.tok.e;await aplicarMarca(lector.cap,s[i],e[i],'amarillo',{silencio:true})}""")
        pg.wait_for_timeout(300)
        pg.evaluate("()=>editarMarca((MARC.get(lector.cap)||[])[0])"); pg.wait_for_timeout(600)
        h = "#sheet .sheet.h-sub"
        ok(pg.locator(h).count() == 1, "la hoja del subrayado se abre")
        ok(pg.locator(f"{h} .hs-cita.hs-g").count() == 1, "la palabra, grande, arriba")
        bg = pg.evaluate("()=>getComputedStyle(document.querySelector('#sheet .hs-cita span')).backgroundImage")
        ok("gradient" in bg, "con el color del subrayado debajo")
        circ = pg.evaluate("()=>[...document.querySelectorAll('#sheet .hs-cols .col i')].map(i=>{const r=i.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),getComputedStyle(i).borderRadius]})")
        ok(len(circ) == 5 and all(w >= 44 and h_ >= 44 and "50%" in br for w, h_, br in circ), f"cinco colores en círculos de 44 px ({circ})")
        ok(not pg.evaluate("()=>document.querySelector('#sheet .hs-nota').open"), "sin nota, la nota va plegada")
        ok("Añadir nota" in pg.inner_text(f"{h} .hs-nota summary"), "con «Añadir nota»")
        ok(pg.locator(f"{h} .hs-cons .dic a.hs-fila[data-w]").count() >= 1 and "Vocabulario" in pg.inner_text(f"{h} .hs-cons"), "Diccionario como fila de la lista, con «se guarda en Vocabulario»")
        ok(pg.locator(f"{h} .hs-cons .wiki .hs-fila[data-wiki]").count() == 1, "Wikipedia como fila de la lista")
        acc = pg.evaluate("()=>{const g=s=>document.querySelector('#sheet '+s).getBoundingClientRect();const c=g('[data-x=copiar]'),t=g('[data-x=tarjeta]'),u=g('[data-x=cuaderno]'),b=g('[data-x=borrar]');return {fila:Math.abs(c.top-t.top)<2&&Math.abs(t.top-u.top)<2,igual:Math.abs(c.width-u.width)<2,borrar:b.top>c.bottom-1&&b.width<c.width*3-20}}")
        ok(acc["fila"] and acc["igual"] and acc["borrar"], f"Copiar cita, Tarjeta y Cuaderno en una fila; Borrar aparte y discreto ({acc})")
        ok(pg.locator(f"{h} .btn").count() == 0, "sin recuadros de botón en la hoja")
        if FOTOS: pg.screenshot(path=f"{FOTOS}/v319-{nombre.split()[0]}.png")
        axe(pg, f"hoja del subrayado ({nombre})")
        # el color cambia también la palabra de arriba
        pg.click(f"{h} [data-c=azul]"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>(MARC.get(lector.cap)||[])[0].color") == "azul", "tocar un círculo cambia el color")
        ok("111, 177, 255" in pg.evaluate("()=>getComputedStyle(document.querySelector('#sheet .hs-cita')).getPropertyValue('--c')") or "#6fb1ff" in pg.evaluate("()=>document.querySelector('#sheet .hs-cita').style.getPropertyValue('--c')"), "y la palabra de arriba toma el color")
        pg.click(f"{h} [data-c=linea]"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>document.querySelector('#sheet .hs-cita').classList.contains('linea')"), "con «Línea», la palabra va subrayada con raya")
        # la nota
        pg.click(f"{h} .hs-nota summary"); pg.wait_for_timeout(250)
        ok(pg.evaluate("()=>document.activeElement&&document.activeElement.id==='nota-m'"), "al abrir «Añadir nota» se puede escribir ya")
        pg.fill("#nota-m", "Mi nota"); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>(MARC.get(lector.cap)||[])[0].nota") == "Mi nota", "la nota se guarda")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        pg.evaluate("()=>editarMarca((MARC.get(lector.cap)||[])[0])"); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>document.querySelector('#sheet .hs-nota').open") and "Nota" == pg.inner_text(f"{h} .hs-nota summary").strip(), "con nota, se abre desplegada")
        # Borrar
        pg.click(f"{h} [data-x=borrar]"); pg.wait_for_timeout(400)
        ok(len(pg.evaluate("()=>MARC.get(lector.cap)||[]")) == 0, "«Borrar subrayado» lo borra")
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
sys.exit(1 if fallos else 0)
