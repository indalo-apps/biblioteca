# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.13: ordenar las colecciones a mano (arrastrar en la barra lateral, Subir y Bajar en «Ordenar y ver»),
# que el orden se guarde, viaje en la copia, se fusione y siga a la colección al cambiarle el nombre.
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/v313.py      (con «python3 -m http.server 8123» en marcha)
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def espera(pg, js, t=30):
    fin = time.time() + t
    while time.time() < fin:
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    raise TimeoutError("espera: " + js)
lat = "()=>[...document.querySelectorAll('#lat-cols .lat-i')].map(b=>b.dataset.ncol)"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={"width": 1180, "height": 820})
    pg = ctx.new_page(); errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", EPUB); espera(pg, "()=>LIBROS.length>0"); pg.wait_for_timeout(500)
    pg.evaluate("""async()=>{store.set('bib.colecciones',['Arte','Derecho','Derecho › Civil','Derecho › Penal','Novela','Leídos en 2020']);await renderBiblio()}""")
    pg.wait_for_timeout(300)
    ok(pg.evaluate(lat) == ["Arte", "Derecho", "Derecho › Civil", "Derecho › Penal", "Novela"], "sin orden propio: alfabético, como antes")
    ok(pg.evaluate("()=>[...document.querySelectorAll('#lat-cols .lat-i')].every(b=>b.draggable)"), "las colecciones se pueden arrastrar")

    print("  -- arrastrar --")
    pg.drag_and_drop("#lat-cols .lat-i[data-ncol='Novela']", "#lat-cols .lat-i[data-ncol='Arte']", target_position={"x": 20, "y": 4})
    pg.wait_for_timeout(400)
    ok(pg.evaluate(lat) == ["Novela", "Arte", "Derecho", "Derecho › Civil", "Derecho › Penal"], f"Novela arrastrada encima de Arte ({pg.evaluate(lat)})")
    pg.drag_and_drop("#lat-cols .lat-i[data-ncol='Derecho › Civil']", "#lat-cols .lat-i[data-ncol='Derecho › Penal']", target_position={"x": 20, "y": 38})
    pg.wait_for_timeout(400)
    ok(pg.evaluate(lat)[3:] == ["Derecho › Penal", "Derecho › Civil"], "dentro de Derecho, Civil debajo de Penal")
    antes = pg.evaluate(lat)
    pg.drag_and_drop("#lat-cols .lat-i[data-ncol='Derecho › Civil']", "#lat-cols .lat-i[data-ncol='Arte']", target_position={"x": 20, "y": 4})
    pg.wait_for_timeout(400)
    ok(pg.evaluate(lat) == antes, "no se puede soltar fuera de su nivel (Civil no sale de Derecho)")
    ok(pg.evaluate("()=>!document.querySelector('#lat-cols .drop-antes,#lat-cols .drop-despues,#lat-cols .arrastrando')"), "no queda ninguna raya ni elemento a medias")
    pg.reload(); pg.wait_for_timeout(900)
    ok(pg.evaluate(lat) == antes, "el orden sigue al volver a abrir la app")
    chips = pg.evaluate("()=>{abrirColecciones();const l=[...document.querySelectorAll('#sheet [data-lc]')].map(b=>b.dataset.lc);cerrarHoja(true);return l}")
    ok(chips[:3] == ["Novela", "Arte", "Derecho"], f"la lista del móvil sigue el mismo orden ({chips})")

    print("  -- Subir y Bajar --")
    pg.evaluate("()=>irVista('col','Derecho')"); pg.wait_for_timeout(300)
    pg.click("#b-vista"); pg.wait_for_timeout(300)
    ok(pg.is_enabled("#sheet [data-cx=subir]") and pg.is_disabled("#sheet [data-cx=bajar]"), "Derecho es la última: Subir sí, Bajar no")
    if os.path.exists(AXE):
        pg.add_script_tag(path=AXE)
        v = pg.evaluate("()=>axe.run('#sheet',{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id))")
        ok(not v, f"axe sin avisos en «Ordenar y ver» {v}")
    pg.click("#sheet [data-cx=subir]"); pg.wait_for_timeout(400)
    ok(pg.evaluate(lat)[:2] == ["Novela", "Derecho"], "Subir la pone delante de Arte")
    ok(pg.is_enabled("#sheet [data-cx=bajar]"), "y ya se puede bajar")
    pg.click("#sheet [data-cx=bajar]"); pg.wait_for_timeout(400)
    ok(pg.evaluate(lat)[:3] == ["Novela", "Arte", "Derecho"], "Bajar la devuelve a su sitio")
    pg.evaluate("()=>cerrarHoja(true)")

    print("  -- cambiar el nombre, copia y fusión --")
    pg.evaluate("()=>cambiaColeccion('Arte','Pintura')"); pg.wait_for_timeout(500)
    ok(pg.evaluate(lat)[:2] == ["Novela", "Pintura"], "al cambiar el nombre conserva su sitio")
    j = pg.evaluate("()=>datosCopia().then(j=>j.colOrden)")
    ok(j and j["l"][:2] == ["Novela", "Pintura"] and j["t"] > 0, "el orden va en la copia (y en el paquete «base» de la sincronización)")
    pg.evaluate("""async()=>{const j=await datosCopia();j.colOrden={l:['Derecho','Novela','Pintura'],t:Date.now()+1000};j.libros=[];j.marcas=[];await fusionarDatos(j);await renderBiblio()}""")
    pg.wait_for_timeout(400)
    ok(pg.evaluate(lat)[0] == "Derecho", "al fusionar, gana el orden más reciente")
    pg.evaluate("""async()=>{const j=await datosCopia();j.colOrden={l:['Pintura','Novela','Derecho'],t:1};j.libros=[];j.marcas=[];await fusionarDatos(j);await renderBiblio()}""")
    pg.wait_for_timeout(400)
    ok(pg.evaluate(lat)[0] == "Derecho", "y uno más viejo no lo pisa")
    pg.evaluate("async()=>{store.set('bib.colecciones',[...store.get('bib.colecciones',[]),'Ajedrez']);await renderBiblio()}"); pg.wait_for_timeout(300)
    ok(pg.evaluate(lat)[-1] == "Ajedrez", "una colección nueva va al final")

    ok(not errores, f"sin errores de JavaScript ({errores[:3]})")
    b.close()

print("BIEN" if not fallos else f"FALLAN {len(fallos)}: {fallos}")
raise SystemExit(1 if fallos else 0)
