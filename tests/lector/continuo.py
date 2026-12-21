# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba del desplazamiento continuo (2.5). Uso:
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &        (desde la carpeta de la app)
#   python3 tests/lector/continuo.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp, touch in [("iPhone", {"width": 390, "height": 844}, True), ("Mac", {"width": 1440, "height": 900}, False)]:
        print(f"  -- {nombre} --")
        ctx = b.new_context(bypass_csp=True, viewport=vp, has_touch=touch)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(500)
        pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(200)
        pg.set_input_files("#f-libro", EPUB); pg.wait_for_selector(".lib", timeout=20000); pg.wait_for_timeout(300)
        pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(700)
        pg.evaluate("()=>lector.irACap(1,'ini')"); pg.wait_for_timeout(400)
        # ir a mitad del capítulo en modo páginas y pasar a continuo: no se pierde el sitio
        pg.evaluate("()=>{lector.pag=Math.floor(lector.npag/2);lector.mover(false);lector.emitir()}"); pg.wait_for_timeout(200)
        off0 = pg.evaluate("()=>lector.offActual()")
        pg.evaluate("()=>{PREF.lector.continuo=true;aplicaPrefLector(true)}"); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>document.getElementById('lt-view').classList.contains('continuo')"), "Aa › Desplazamiento continuo cambia el lector")
        sh, ch = pg.evaluate("()=>[document.getElementById('lt-view').scrollHeight,document.getElementById('lt-view').clientHeight]")
        ok(sh > ch * 2, f"el capítulo entero va en una columna que se desplaza ({sh} px de alto, {ch} visibles)")
        off1 = pg.evaluate("()=>lector.offActual()")
        ok(abs(off1 - off0) < 400, f"al cambiar de modo sigue en el mismo sitio (antes {off0}, ahora {off1})")
        ok(pg.evaluate("()=>getComputedStyle(document.getElementById('lt-cols')).columnWidth") in ("auto", ""), "sin columnas en continuo")
        # bajar con la rueda o el dedo actualiza la posición
        pg.evaluate("()=>{document.getElementById('lt-view').scrollTop=0}"); pg.wait_for_timeout(400)
        a = pg.evaluate("()=>[lector.offActual(),lector.pag]")
        pg.evaluate("()=>{document.getElementById('lt-view').scrollTop+=900}"); pg.wait_for_timeout(500)
        d = pg.evaluate("()=>[lector.offActual(),lector.pag,L.pos.off]")
        ok(d[0] > a[0] and d[1] > a[1] and d[2] == d[0], f"al bajar se actualizan la posición, la página y lo guardado ({a} → {d})")
        # subrayar en continuo con «Subrayar»
        pg.evaluate("()=>{lector.modo='sub';document.getElementById('lector').classList.add('marcando')}")
        r = pg.evaluate("()=>{const v=document.getElementById('lt-view').getBoundingClientRect();const f=lector.fichas().filter(x=>x.r[0].top>v.top+30&&x.r[0].bottom<v.bottom-60);const a=f[3].r[0],z=f[9].r[0];return [a.left+2,a.top+a.height/2,z.right-2,z.top+z.height/2]}")
        n0 = pg.evaluate("()=>DB.todos('marcas').then(m=>m.length)")
        st0 = pg.evaluate("()=>document.getElementById('lt-view').scrollTop")
        pg.mouse.move(r[0], r[1]); pg.mouse.down(); pg.mouse.move((r[0] + r[2]) / 2, r[3], steps=4); pg.mouse.move(r[2], r[3], steps=4); pg.mouse.up(); pg.wait_for_timeout(500)
        n1 = pg.evaluate("()=>DB.todos('marcas').then(m=>m.length)")
        ok(n1 == n0 + 1, "en continuo se subraya arrastrando sobre el texto")
        ok(pg.evaluate("()=>document.getElementById('lt-view').scrollTop") == st0, "mientras se subraya, el texto no se desplaza")
        ok(pg.evaluate("()=>getComputedStyle(document.getElementById('lt-view')).touchAction") == "none", "en modo Subrayar el dedo no desplaza la página")
        pg.evaluate("()=>{lector.modo='off';document.getElementById('lector').classList.remove('marcando')}")
        ok(pg.evaluate("()=>getComputedStyle(document.getElementById('lt-view')).touchAction") == "pan-y", "leyendo, el dedo desplaza el texto hacia arriba y abajo")
        # siguiente página con la tecla: baja casi una pantalla
        s0 = pg.evaluate("()=>document.getElementById('lt-view').scrollTop")
        pg.evaluate("()=>lector.sig()"); pg.wait_for_timeout(700)
        s1 = pg.evaluate("()=>document.getElementById('lt-view').scrollTop")
        ok(s1 > s0 + 100, f"«página siguiente» (tecla o flecha) baja casi una pantalla ({s0} → {s1})")
        # al final, botón al capítulo siguiente
        pg.evaluate("()=>{const v=document.getElementById('lt-view');v.scrollTop=v.scrollHeight}"); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>lector.pag===lector.npag-1"), "abajo del todo cuenta como la última página del capítulo")
        ok(pg.is_visible(".lt-sigcap"), "al final del capítulo sale «Capítulo siguiente ›»")
        cap = pg.evaluate("()=>lector.cap"); pg.click(".lt-sigcap"); pg.wait_for_timeout(600)
        ok(pg.evaluate("()=>lector.cap") == cap + 1 and pg.evaluate("()=>document.getElementById('lt-view').scrollTop") <= 1, "el botón abre el capítulo siguiente desde arriba")
        pg.evaluate("()=>lector.ant()"); pg.wait_for_timeout(600)
        ok(pg.evaluate("()=>lector.cap") == cap and pg.evaluate("()=>lector.alFinal()"), "«página anterior» al principio vuelve al final del capítulo anterior")
        # ir a un sitio concreto (índice, notas): se desplaza hasta él
        pg.evaluate("()=>lector.irAOff(Math.floor(lector.T.total*0.6))"); pg.wait_for_timeout(300)
        o = pg.evaluate("()=>[lector.offActual(),Math.floor(lector.T.total*0.6)]")
        ok(abs(o[0] - o[1]) < 200, f"ir a una posición lleva hasta ella ({o})")
        # el panel Aa enseña la opción
        pg.evaluate("()=>{abrirTexto(document.querySelector('[data-a=p-aa]'));document.querySelectorAll('#sheet details').forEach(d=>d.open=true)}")
        pg.wait_for_timeout(400)
        ok(pg.locator("#sheet [data-cont='1'][aria-pressed=true]").count() == 1, "en Aa sale «Al leer: Desplazamiento continuo» marcado")
        pg.click("#sheet [data-cont='0']"); pg.wait_for_timeout(400)
        ok(not pg.evaluate("()=>document.getElementById('lt-view').classList.contains('continuo')") and pg.evaluate("()=>PREF.lector.continuo") is False, "y se vuelve a «Pasar páginas» desde ahí")
        o2 = pg.evaluate("()=>lector.offActual()")
        ok(abs(o2 - o[0]) < 1500 and pg.evaluate("()=>document.getElementById('lt-view').scrollTop") == 0, f"de vuelta a páginas, en el mismo sitio ({o[0]} → {o2})")
        ctx.close()
    b.close()

print("\nTODO BIEN" if not fallos else f"\n{len(fallos)} FALLOS")
sys.exit(1 if fallos else 0)
