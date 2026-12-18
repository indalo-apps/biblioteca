# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la limpieza de Cloudflare (2.11): libros que aún guarda el servidor.
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &   (cd servidor && npx wrangler dev --port 8787 --var PERMITIR_SUBIR:1 --persist-to /tmp/limpieza) &
#   AXE=/ruta/a/axe.min.js python3 tests/sincronizar/limpieza.py
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
NUBE = os.environ.get("NUBE", "http://127.0.0.1:8787")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, nombre):
    pg.wait_for_timeout(700)
    if not pg.evaluate("()=>!!window.axe"): pg.add_script_tag(path=AXE)
    r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not r, f"axe sin avisos en {nombre}" + ("" if not r else " → " + "; ".join(r)))
LISTA = "()=>nubePide('/info').then(r=>r.json()).then(j=>j.libros.map(l=>l.id))"
SUBE = "async([id,n,real])=>{const b=real?await (await DB.get('archivos',id)).arrayBuffer():new Uint8Array(n).fill(7).buffer;const r=await nubePide('/libro/'+id,{metodo:'PUT',cuerpo:b,cabeceras:{'Content-Type':'application/epub+zip'}});return r.ok}"

with sync_playwright() as p:
    b = p.chromium.launch()
    for tema, vp in (("light", {"width": 390, "height": 844}), ("dark", {"width": 1280, "height": 900})):
        print(f"  -- {tema} --")
        pg = b.new_context(bypass_csp=True, viewport=vp, color_scheme=tema).new_page()
        pg.on("pageerror", lambda e: ok(False, f"error de página: {e}"))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.ln-subir',0)}")   # 3.15: sin subir los libros a la nube, para probar los libros sin archivo
        pg.set_input_files("#f-libro", EPUB); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        lib = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
        # conectar con una clave nueva
        pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
        pg.evaluate("u=>{document.querySelector('#n-url').value=u}", NUBE)
        pg.fill("#n-clave", "clave de limpieza 2026"); pg.click("[data-x=n-conectar]"); pg.wait_for_timeout(900)
        if pg.query_selector("[data-x=n-nueva]"): pg.click("[data-x=n-nueva]")
        pg.wait_for_function("()=>!NUBE.corre&&nubeConectada()", timeout=30000); pg.wait_for_timeout(300)
        # el servidor guarda el libro de verdad y otro que aquí no está
        fantasma = "aaaabbbbccccddddeeee0000"
        ok(pg.evaluate(SUBE, [lib, 0, True]), "el servidor guarda el libro de aquí")
        ok(pg.evaluate(SUBE, [fantasma, 5000, False]), "el servidor guarda otro libro que aquí no está")
        ok(sorted(pg.evaluate(LISTA)) == sorted([lib, fantasma]), "el servidor lista dos libros")
        pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(200)
        pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
        ok(pg.query_selector("[data-x=n-libros]") is not None, "Ajustes tiene el botón «Libros que aún guarda tu servidor»")
        pg.click("[data-x=n-libros]"); pg.wait_for_selector("#nl li", timeout=10000)
        t = pg.text_content("#nl")
        ok(pg.locator("#nl li").count() == 2, "la lista muestra los dos libros")
        ok("Lo tienes aquí, idéntico" in t and "Aún no lo tienes aquí" in t, "marca cuál se puede borrar y cuál no")
        ok(pg.locator("[data-nl=borrar]").count() == 1 and "el libro que ya tengo aquí" in pg.text_content("[data-nl=borrar]"), "un solo botón de borrar, solo para el que está aquí")
        axe(pg, f"la lista de libros del servidor ({tema})")
        pg.click("[data-nl=borrar]"); pg.wait_for_selector("[data-nl=si]")
        ok("misma huella" in pg.text_content("#sheet") and "no se tocan" in pg.text_content("#sheet"), "pide confirmación y explica qué se conserva")
        axe(pg, f"la confirmación ({tema})")
        pg.click("[data-cerrar]:has-text('Cancelar')"); pg.wait_for_timeout(300)
        ok(sorted(pg.evaluate(LISTA)) == sorted([lib, fantasma]), "cancelar no borra nada")
        pg.evaluate("()=>cerrarHoja(true)"); pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400); pg.click("[data-x=n-libros]"); pg.wait_for_selector("[data-nl=borrar]")
        pg.click("[data-nl=borrar]"); pg.wait_for_selector("[data-nl=si]"); pg.click("[data-nl=si]"); pg.wait_for_timeout(1500)
        ok(pg.evaluate(LISTA) == [fantasma], "tras confirmar solo se borra el libro que estaba aquí; el otro se queda")
        ok(pg.evaluate("id=>DB.get('archivos',id).then(a=>!!(a&&a.size))", lib), "el libro y su archivo siguen en este dispositivo")
        ok(pg.evaluate("()=>DB.todos('libros').then(l=>l.length)") == 1, "la ficha del libro sigue aquí")
        t = pg.text_content("#nl")
        ok("Aún no lo tienes aquí" in t and pg.locator("[data-nl=borrar]").count() == 0, "la lista queda con el libro que falta y sin botón de borrar")
        # un archivo local que no coincide con el id no se borra
        pg.evaluate("async id=>{await DB.put('archivos',new Blob([new Uint8Array(100).fill(1)]),id)}", lib)
        pg.evaluate(SUBE, [lib, 0, True]); pg.wait_for_timeout(200)
        pg.evaluate("()=>cerrarHoja(true)"); pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400); pg.click("[data-x=n-libros]"); pg.wait_for_selector("#nl li")
        ok("Lo tienes aquí" not in pg.text_content("#nl") and pg.locator("[data-nl=borrar]").count() == 0, "si el archivo de aquí no es idéntico, no se ofrece borrar")
        # servidor limpio
        pg.evaluate("async ids=>{for(const i of ids)await nubePide('/libro/'+i,{metodo:'DELETE'})}", [lib, fantasma])
        pg.evaluate("()=>cerrarHoja(true)"); pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400); pg.click("[data-x=n-libros]"); pg.wait_for_function("()=>/Está limpio/.test(document.querySelector('#sheet').textContent)", timeout=10000)
        ok(True, "con el servidor vacío dice que está limpio")
        axe(pg, f"el aviso de servidor limpio ({tema})")
        pg.context.close()
    b.close()
print("\nFALLOS:" if fallos else "\nTodo bien.", *fallos, sep="\n")
raise SystemExit(1 if fallos else 0)
