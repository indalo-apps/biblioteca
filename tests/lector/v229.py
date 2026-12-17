# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.29: flechas « » para saltar de capítulo junto al número de página.
# Capítulos del índice (nivel de arriba y entradas que empiezan archivo), «anterior» al principio del capítulo y luego al anterior,
# «Volver a donde estaba», nada en el primero / último, ocultas con las barras, ajuste en Aa, tamaño, axe, desplazamiento continuo.
#   AXE=/ruta/a/axe.min.js python3 tests/lector/v229.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
AXEJS = "()=>axe.run('#lector',{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(', ')))"
ETQ = "()=>etiquetaPos(lector.cap,lector.offActual())"
VIS = "s=>{const e=document.querySelector(s);return !!e&&!e.hidden&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0}"
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp, cont in (("iPhone claro", {"width": 393, "height": 852}, False), ("iPhone continuo", {"width": 393, "height": 852}, True), ("iPad horizontal, dos páginas", {"width": 1366, "height": 1024}, False)):
        print("  --", nombre, "--")
        pg = b.new_context(bypass_csp=True, viewport=vp, has_touch=True).new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("c=>{store.set('bib.inst-oculto',1);PREF.lector.continuo=c;guardaPref()}", cont)
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>VERSION") >= "2.29", "versión 2.29 o posterior")
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(600)
        caps = pg.evaluate("()=>capitulosNav().map(c=>c.label)")
        ok(caps == ["Portada", "Parte I", "Capítulo segundo", "Capítulo tercero", "Notas"], f"capítulos: los de arriba y los que empiezan archivo, sin secciones ({caps})")
        ok(not pg.evaluate(VIS, "#lt-capant") and pg.evaluate(VIS, "#lt-capsig"), "en la portada solo sale »")
        tam = pg.evaluate("()=>{const r=document.querySelector('#lt-capsig').getBoundingClientRect();return [r.width,r.height]}")
        ok(tam[0] >= 44 and tam[1] >= 44, f"la flecha se toca en 44 × 44 ({tam})")
        ok(pg.get_attribute("#lt-capsig", "aria-label") == "Capítulo siguiente: «Parte I»", "» dice a qué capítulo va")
        pg.tap("#lt-capsig"); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>{const c=capitulosNav()[1];return lector.cap===c.cap&&lector.pag===lector.paginaDe(c.off)}"), f"» lleva al principio de la Parte I ({pg.evaluate(ETQ)})")
        ok(pg.evaluate(VIS, "#lt-volver"), "sale «Volver a donde estaba»")
        ok(not pg.evaluate("()=>document.querySelector('#lector').classList.contains('chrome')"), "tocar la flecha no saca las barras")
        pg.tap("#lt-capsig"); pg.wait_for_timeout(700)
        ok(pg.evaluate(ETQ) == "Capítulo segundo" and pg.evaluate("()=>lector.paginaDe(lector.tok.s[0])===lector.pag"), "» otra vez: al principio del Capítulo segundo")
        # avanzar dentro del capítulo y volver al principio con «
        pg.evaluate("async()=>{for(let i=0;i<3;i++){await lector.sig();await new Promise(r=>setTimeout(r,250))}}"); pg.wait_for_timeout(900)
        ok(pg.get_attribute("#lt-capant", "aria-label").startswith("Al principio de este capítulo"), "en mitad del capítulo, « dice que va al principio de este")
        pg.tap("#lt-capant"); pg.wait_for_timeout(700)
        ok(pg.evaluate(ETQ) == "Capítulo segundo" and pg.evaluate("()=>lector.pag") == pg.evaluate("()=>lector.paginaDe(capitulosNav()[2].off)"), "« lleva al principio del capítulo")
        ok(pg.get_attribute("#lt-capant", "aria-label") == "Capítulo anterior: «Parte I»", "ya al principio, « dice el capítulo anterior")
        pg.tap("#lt-capant"); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>{const c=capitulosNav()[1];return lector.cap===c.cap&&lector.pag===lector.paginaDe(c.off)}"), "« otra vez: al principio del capítulo anterior")
        pg.evaluate("()=>volver()"); pg.wait_for_timeout(700)
        ok(pg.evaluate(ETQ) == "Portada", "«Volver» lleva a donde estabas antes del primer salto")
        # último capítulo: sin »
        pg.evaluate("()=>irA(capitulosNav().at(-1).cap,0)"); pg.wait_for_timeout(700)
        ok(not pg.evaluate(VIS, "#lt-capsig") and pg.evaluate(VIS, "#lt-capant"), "en el último capítulo no sale »")
        ok(not pg.evaluate("()=>L.terminado"), "saltar al último capítulo no da el libro por terminado")
        # con las barras, no se ven
        pg.evaluate("()=>document.querySelector('#lector').classList.add('chrome')"); pg.wait_for_timeout(250)
        ok(not pg.evaluate(VIS, "#lt-capant"), "con las barras a la vista, las flechas se esconden")
        pg.evaluate("()=>document.querySelector('#lector').classList.remove('chrome')"); pg.wait_for_timeout(250)
        # el texto de abajo no se monta con las flechas
        r = pg.evaluate("()=>{const a=document.querySelector('#lt-capant').getBoundingClientRect(),t=document.querySelector('#lt-run-bot'),cs=getComputedStyle(t),tr=t.getBoundingClientRect();return [a.right,tr.left+parseFloat(cs.paddingLeft)]}")
        ok(r[0] <= r[1] + 1, f"el número de página no queda debajo de la flecha ({r})")
        pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(500); pg.evaluate("async()=>{await lector.sig()}"); pg.wait_for_timeout(700)
        cab = pg.evaluate("()=>{const t=document.querySelector('#lt-run-bot');return [t.scrollWidth,t.clientWidth,t.textContent]}")
        ok(cab[0] <= cab[1] + 1, f"el texto de abajo cabe sin cortarse con las flechas ({cab})")
        orden = pg.evaluate("()=>{const t=[...document.querySelectorAll('#lector button,#lector input')];return [t.indexOf(document.querySelector('#lt-capant')),t.indexOf(document.querySelector('#lt-top button'))]}")
        ok(orden[0] > orden[1], f"las flechas van detrás de las barras al tabular ({orden})")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE); v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en el lector {v}")
        # ajuste en Aa
        pg.evaluate("()=>{PREF.lector.flechasCap=false;guardaPref();pintaCapNav()}"); pg.wait_for_timeout(200)
        ok(not pg.evaluate(VIS, "#lt-capant") and not pg.evaluate(VIS, "#lt-capsig"), "sin el ajuste no salen")
        ok("Flechas para saltar de capítulo" in pg.evaluate("()=>pantallaAaHTML()"), "Aa › Pantalla tiene el ajuste")
        pg.evaluate("()=>{PREF.lector.flechasCap=true;guardaPref();pintaCapNav()}")
        pg.context.close()
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
