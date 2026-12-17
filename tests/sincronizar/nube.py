# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la sincronización entre dispositivos (2.4): dos «dispositivos» (dos navegadores separados)
# contra un servidor local vacío. Uso:
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &                                   (desde la carpeta de la app)
#   (cd servidor && npx wrangler dev --port 8787 --persist-to /tmp/nube-prueba) &   (con /tmp/nube-prueba vacía)
#   AXE=/ruta/a/axe.min.js python3 tests/sincronizar/nube.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
NUBE = os.environ.get("NUBE", "http://127.0.0.1:8787")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
CLAVE = "mi clave de prueba 2026"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
MARCAS = "()=>DB.todos('marcas').then(m=>Object.fromEntries(m.map(x=>[x.id,x])))"
LIBROS = "()=>DB.todos('libros').then(l=>l.map(x=>x.id))"
SINC = "()=>nubeSincronizar(true).then(c=>c&&({...c}))"
def axe(pg, nombre):
    if not pg.evaluate("()=>!!window.axe"): pg.add_script_tag(path=AXE)
    r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not r, f"axe sin avisos en {nombre}" + ("" if not r else " → " + "; ".join(r)))
def conectar(pg, clave, primera=False):
    pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
    pg.evaluate("u=>{document.querySelector('#n-url').value=u}", NUBE)
    pg.fill("#n-clave", clave); pg.click("[data-x=n-conectar]"); pg.wait_for_timeout(900)
    if primera:
        t = pg.text_content("#n-est")
        ok("primer dispositivo" in t, f"el primer dispositivo avisa de que la clave queda puesta («{t[:60]}…»)")
        pg.click("[data-x=n-nueva]")
    pg.wait_for_function("()=>!NUBE.corre&&(nubeConectada()||/clave/.test((document.querySelector('#n-est')||{}).textContent||''))", timeout=30000)
    pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch()
    A = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    B = b.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page()
    for pg, n in ((A, "A"), (B, "B")):
        pg.on("pageerror", lambda e, n=n: ok(False, f"error de página en {n}: {e}"))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("()=>store.set('bib.inst-oculto',1)")

    print("  -- primer dispositivo --")
    A.set_input_files("#f-libro", EPUB); A.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); A.wait_for_timeout(500)
    lib = A.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    mk = lambda i, t, **k: dict(dict(id=i, libro=lib, cap=0, ini=10 * (ord(i) - 64), fin=10 * (ord(i) - 64) + 5, texto=t, color="amarillo", nota="", fecha=1000, incluir=True), **k)
    A.evaluate("async m=>{await DB.cambiarMarcas(m,[])}", [mk("A", "texto a"), mk("B", "texto b")])
    A.click("#b-ajustes"); A.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); A.wait_for_timeout(400); axe(A, "Ajustes sin conectar (móvil)"); A.evaluate("()=>cerrarHoja(true)"); A.wait_for_timeout(300)
    conectar(A, "corta")
    ok("8 caracteres" in A.text_content("#n-est"), "una clave corta no vale")
    A.evaluate("()=>cerrarHoja(true)"); A.wait_for_timeout(300)
    conectar(A, CLAVE, primera=True)
    ok(A.evaluate("()=>nubeConectada()"), "A queda conectado")
    ok(A.evaluate(f"()=>!JSON.stringify(localStorage).includes({CLAVE!r})"), "la clave no se guarda tal cual en el dispositivo")
    ok("Sincronizado" in (A.text_content("#n-est") or ""), f"Ajustes dice cuándo se sincronizó («{A.text_content('#n-est')}»)")
    axe(A, "Ajustes conectado (móvil)")
    A.evaluate("()=>cerrarHoja(true)"); A.wait_for_timeout(300)

    print("  -- segundo dispositivo --")
    conectar(B, "otra clave cualquiera")
    ok("no es la de tu biblioteca" in B.text_content("#n-est") and not B.evaluate("()=>nubeConectada()"), "con otra clave no entra")
    B.evaluate("()=>cerrarHoja(true)"); B.wait_for_timeout(300)
    conectar(B, CLAVE)
    ok(B.evaluate(LIBROS) == [lib], "B recibe el libro de A")
    M = B.evaluate(MARCAS); ok(set(M) == {"A", "B"}, "y sus subrayados")
    ok(B.evaluate("id=>Promise.all([DB.get('archivos',id),DB.get('libros',id)]).then(([b,m])=>!b&&m.sinArchivo)", lib), "sin su archivo: desde la 2.9 los libros no viajan, entra como libro sin archivo")
    B.evaluate("()=>cerrarHoja(true)"); B.wait_for_timeout(300)
    ok(B.evaluate("()=>LIBROS.map(x=>x.id)") == [lib], "la biblioteca de B se repinta sola con el libro")

    print("  -- cambios en los dos --")
    A.evaluate("async m=>{await DB.cambiarMarcas([m],[])}", mk("A", "texto a", nota="nota desde A"))
    B.evaluate("()=>DB.cambiarMarcas([],['B'])")
    ok(B.evaluate("()=>NUBE.sucio"), "un cambio deja pendiente la sincronización")
    A.evaluate(SINC); B.evaluate(SINC); A.evaluate(SINC)
    MA, MB = A.evaluate(MARCAS), B.evaluate(MARCAS)
    ok(MA["A"]["nota"] == "nota desde A" == MB["A"]["nota"], "la nota editada en A llega a B")
    ok("B" not in MA and "B" not in MB, "el subrayado borrado en B se borra en A")

    print("  -- a la vez --")
    A.evaluate("async m=>{await DB.cambiarMarcas([m],[])}", mk("C", "texto c"))
    B.evaluate("async m=>{await DB.cambiarMarcas([m],[])}", mk("D", "texto d"))
    A.evaluate("()=>{window._s=nubeSincronizar()}"); B.evaluate("()=>{window._s=nubeSincronizar()}")
    A.evaluate("()=>window._s"); B.evaluate("()=>window._s")
    A.evaluate(SINC); B.evaluate(SINC)
    MA, MB = A.evaluate(MARCAS), B.evaluate(MARCAS)
    ok({"C", "D"} <= set(MA) and {"C", "D"} <= set(MB), "dos dispositivos que guardan a la vez no se pisan")
    # desde la 2.24, la versión del estado partido (pv); antes, la del estado de un solo documento (v)
    vA, vB = A.evaluate("()=>NUBE.conf.pv||NUBE.conf.v"), B.evaluate("()=>NUBE.conf.pv||NUBE.conf.v")
    ok(vA == vB and vA >= 4, f"y quedan en la misma versión del servidor ({vA}, {vB})")

    print("  -- página por la que vas --")
    A.evaluate("async id=>{const m=await DB.get('libros',id);m.pos={cap:2,off:40};m.prog=0.5;m.ultimo=Date.now();await DB.put('libros',m)}", lib)
    A.evaluate(SINC); B.evaluate(SINC)
    ok(B.evaluate("id=>DB.get('libros',id).then(m=>m.pos.cap===2&&m.pos.off===40)", lib), "la página de A llega a B")

    print("  -- quitar un libro --")
    B.evaluate("async id=>{ponFuera(id);await DB.borrarLibro(id,false)}", lib)
    B.evaluate(SINC); t = A.evaluate(SINC)
    ok(A.evaluate(LIBROS) == [], "un libro quitado en B se quita en A")
    ok(t and t.get("fuera") == 1, "y A lo cuenta")
    ok(A.evaluate("()=>DB.todos('marcas').then(m=>m.length)") >= 3, "sus subrayados se guardan, como al quitarlo a mano")
    ok(A.evaluate("()=>nubePide('/info').then(r=>r.json()).then(j=>j.libros.length)") == 0, "y se borra del servidor")
    A.set_input_files("#f-libro", EPUB); A.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); A.wait_for_timeout(500)
    A.evaluate(SINC); B.evaluate(SINC)
    ok(B.evaluate(LIBROS) == [lib], "si se vuelve a añadir, vuelve también al otro")
    ok(B.evaluate("id=>DB.get('libros',id).then(m=>m.pos.cap===2)", lib), "con su página")

    print("  -- desconectar --")
    B.click("#b-ajustes"); B.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); B.wait_for_timeout(400)
    B.evaluate("()=>document.documentElement.dataset.tema='oscuro'"); B.evaluate("()=>{PREF.tema='oscuro';aplicaTema()}"); B.wait_for_timeout(200)
    axe(B, "Ajustes conectado (Mac, oscuro)")
    B.click("[data-x=n-salir]"); B.wait_for_timeout(500)
    ok(not B.evaluate("()=>nubeConectada()") and B.evaluate(LIBROS) == [lib], "al desconectar, lo de este dispositivo se queda")
    b.close()

print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}: " + "; ".join(fallos))
sys.exit(1 if fallos else 0)
