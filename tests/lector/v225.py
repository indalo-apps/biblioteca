# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.25: Literata dentro de la app (cuatro caras, sin conexión, en la lista de Aa, maquetación con su medida).
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/lector/v225.py
import os, sys, tempfile, io, zipfile, struct, zlib
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
src = open(os.path.join(os.path.dirname(__file__), "v221.py")).read()
exec(src[src.index("def png("):src.index("AXEJS =")])
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"
with tempfile.TemporaryDirectory() as d:
    r = os.path.join(d, "es.epub"); open(r, "wb").write(epub("Botánica", "es", "x", "Una frase con <em>cursiva</em> y <b>negrita</b>, con eñes y tildes: ¿qué pingüino?"))
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}); pg = ctx.new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800)
        ok(pg.evaluate("()=>VERSION") == "2.25", "versión 2.25")
        ok(pg.evaluate("()=>FUENTES.literata&&FUENTES.literata.nombre") == "Literata", "Literata está en las letras de la app")
        pg.evaluate("()=>LITERATA")
        caras = pg.evaluate("()=>[...document.fonts].filter(f=>f.family.replace(/\"/g,'')==='Literata App'&&f.status==='loaded').map(f=>f.weight+'/'+f.style).sort()")
        ok(caras == ["400/italic", "400/normal", "700/italic", "700/normal"], f"sus cuatro caras se cargan {caras}")
        ok(pg.evaluate("""()=>document.fonts.check('16px "Literata App"','ñáéíóúü¿¡«»—')"""), "tiene eñes, tildes y signos del castellano")
        pg.set_input_files("#f-libro", [r]); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===1)", timeout=20000); pg.wait_for_timeout(300)
        pg.evaluate("()=>location.hash='#leer/'+LIBROS[0].id"); pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(300)
        pg.evaluate("()=>{AA_ABRE.texto=true;abrirTexto()}"); pg.wait_for_timeout(200)
        ok(pg.is_visible("[data-f=literata]"), "sale en Aa › Personalizar texto")
        pg.click("[data-f=literata]"); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>PREF.lector.fuente") == "literata" and "Literata App" in pg.evaluate("()=>document.querySelector('#lt-cols').style.getPropertyValue('--lf')"), "el libro se ve en Literata")
        ok(pg.evaluate("()=>{const e=document.querySelector('#lt-cols em');return !!e&&getComputedStyle(e).fontFamily.includes('Literata App')}"), "la cursiva del libro va en Literata")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE)
            for ap in ("claro", "oscuro"):
                pg.evaluate("a=>{PREF.tema=a;aplicaTema()}", ap); pg.wait_for_timeout(150)
                v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Aa ({ap}) {v}")
        pg.evaluate("()=>cerrarHoja(true)")
        # sin conexión: las letras salen de la caché del service worker
        pg.wait_for_function("()=>navigator.serviceWorker.controller", timeout=15000)
        pg.evaluate("()=>caches.keys().then(k=>Promise.all(k.map(n=>caches.open(n).then(c=>c.keys()))))"); pg.wait_for_timeout(800)
        enc = pg.evaluate("()=>caches.keys().then(async k=>{let n=0;for(const x of k){const c=await caches.open(x);for(const r of await c.keys())if(r.url.includes('letras/Literata'))n++}return n})")
        ok(enc >= 4, f"las cuatro caras se guardan para usar sin conexión ({enc})")
        ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(1500)
        ok(pg.evaluate("()=>LITERATA.then(()=>[...document.fonts].filter(f=>f.family.replace(/\"/g,'')==='Literata App'&&f.status==='loaded').length)") == 4, "sin conexión también")
        b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS:\n- " + "\n- ".join(fallos)))
raise SystemExit(1 if fallos else 0)
