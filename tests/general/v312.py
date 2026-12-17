# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.12 (más ordenada): Ajustes en cuatro bloques, grupos plegables en la barra lateral,
# botones del lector en el mismo orden en EPUB y PDF, y la app cargando desde js/ e iconos/.
#   AXE=/ruta/a/axe.min.js python3 tests/general/v312.py      (con «python3 -m http.server 8123» en marcha)
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
PDF = "tests/datos/prueba.pdf"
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
def axe(pg, sel, que):
    if not os.path.exists(AXE): return
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.length))", sel)
    ok(not v, f"axe sin avisos en {que} {v}")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={"width": 1180, "height": 820})
    pg = ctx.new_page(); errores = []; fallidas = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.on("response", lambda r: fallidas.append(r.url) if r.status >= 400 and "localhost" in r.url else None)
    pg.goto(URL); pg.wait_for_timeout(900); pg.evaluate("()=>store.set('bib.inst-oculto',1)")

    print("  -- archivos en js/ e iconos/ --")
    ok(pg.evaluate("()=>[...document.scripts].filter(s=>s.src).every(s=>/\\/js\\//.test(s.src))"), "todos los scripts salen de js/")
    ok(pg.evaluate("()=>fetch('iconos/icon-192.png').then(r=>r.ok)") and pg.evaluate("()=>fetch('manifest.webmanifest').then(r=>r.json()).then(m=>m.icons.every(i=>i.src.startsWith('iconos/')))"), "iconos y manifest con iconos/")

    print("  -- Ajustes en cuatro bloques --")
    pg.click("#b-ajustes"); pg.wait_for_timeout(300)
    bl = pg.evaluate("()=>[...document.querySelectorAll('#sheet h3.aj-bloque')].map(h=>h.textContent)")
    ok(bl == ["Lectura y aspecto", "Tus libros y tus dispositivos", "Mantenimiento", "Acerca de"], f"bloques en orden ({bl})")
    sitio = pg.evaluate("""()=>{const r={};let b='';for(const n of document.querySelectorAll('#sheet h3.aj-bloque, #sheet details.aj-d')){
        if(n.tagName==='H3')b=n.textContent;else r[n.querySelector('.aj-t').textContent]=b}return r}""")
    ok(sitio.get("Apariencia") == "Lectura y aspecto" and sitio.get("Al copiar una cita") == "Lectura y aspecto", "Apariencia y Al copiar una cita en Lectura y aspecto")
    ok(sitio.get("Copia de seguridad") == "Tus libros y tus dispositivos" and sitio.get("Sincronizar entre dispositivos") == "Tus libros y tus dispositivos" and sitio.get("Carpeta de tus libros", "Tus libros y tus dispositivos") == "Tus libros y tus dispositivos", "Copia de seguridad junto a Sincronizar")
    ok(sitio.get("Importar de Libros de Apple") == "Tus libros y tus dispositivos", "sin importar nada, Importar va con Tus libros")
    ok(sitio.get("Registro de parones") == "Mantenimiento" and sitio.get("Papelera") == "Mantenimiento", "Registro de parones y Papelera en Mantenimiento")
    ok(sitio.get("Instalar la app") == "Acerca de" and sitio.get("Acerca de y versión") == "Acerca de", "Instalar y Acerca de y versión en Acerca de")
    ok(pg.evaluate("()=>!document.querySelector('#sheet .aj-c h3')"), "dentro de los apartados no quedan h3 (bajan a h4)")
    pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(300)
    axe(pg, "#sheet", "Ajustes")
    pg.evaluate("()=>{cerrarHoja(true);store.set('bib.apple-hecho',{x:{id:'a',n:1,s:0,t:1}});abrirAjustes()}"); pg.wait_for_timeout(300)
    s2 = pg.evaluate("""()=>{const r={};let b='';for(const n of document.querySelectorAll('#sheet h3.aj-bloque, #sheet details.aj-d')){
        if(n.tagName==='H3')b=n.textContent;else r[n.querySelector('.aj-t').textContent]=b}return r}""")
    ok(s2.get("Importar de Libros de Apple") == "Mantenimiento", "ya importado, Importar pasa a Mantenimiento")
    pg.evaluate("()=>{cerrarHoja(true);store.set('bib.apple-hecho',{})}")

    print("  -- barra lateral --")
    pg.set_input_files("#f-libro", EPUB); espera(pg, "()=>LIBROS.length>0"); pg.wait_for_timeout(500)
    pg.evaluate("""async()=>{const m=LIBROS[0];const r=await DB.get('libros',m.id);r.colecciones=['Ensayo','Leídos en 2019','Leídos en 2021'];await DB.put('libros',r);
        store.set('bib.colecciones',['Ensayo','Leídos en 2019','Leídos en 2021']);store.set('bib.vistas',[{id:'v1',n:'Sin terminar',f:{est:'leyendo'}}]);await renderBiblio()}""")
    pg.wait_for_timeout(400)
    ok(pg.evaluate("()=>[...document.querySelectorAll('#lat-cols .lat-i')].map(b=>b.innerText.trim())") == ["Ensayo"], "Tus colecciones sin las del año")
    ok(pg.evaluate("()=>[...document.querySelectorAll('#lat-g-anio .lat-i')].map(b=>b.innerText.trim()).join('|')") == "Leídos en 2019|Leídos en 2021", "las «Leídos en …» juntas en Por año")
    grupos = pg.evaluate("()=>[...document.querySelectorAll('#lateral [data-lg]')].map(b=>[b.dataset.lg,b.getAttribute('aria-expanded')])")
    ok(grupos[0] == ["cols", "true"] and ["anio", "false"] in grupos and ["vistas", "true"] in grupos, f"Por año empieza plegado; Tus colecciones y Tus vistas, abiertos ({grupos})")
    orden = [g for g, _ in grupos]
    ok(orden.index("vistas") > orden.index("anio"), "Tus vistas va detrás de Por año")
    ok(pg.is_hidden("#lat-g-anio"), "el grupo plegado no se ve")
    pg.click("#lateral [data-lg=anio]"); pg.wait_for_timeout(200)
    ok(pg.is_visible("#lat-g-anio") and pg.evaluate("()=>store.get('bib.lat-pleg',{}).anio") is False, "al tocar el título se abre y se recuerda")
    pg.click("#lateral [data-lg=cols]"); pg.wait_for_timeout(200)
    ok(pg.is_hidden("#lat-g-cols"), "Tus colecciones se pliega")
    pg.reload(); pg.wait_for_timeout(900)
    ok(pg.is_hidden("#lat-g-cols") and pg.is_visible("#lat-g-anio"), "y sigue así al volver a abrir la app")
    pg.evaluate("()=>irVista('col','Ensayo')"); pg.wait_for_timeout(300)
    ok(pg.is_visible("#lat-g-cols") and pg.get_attribute("#lateral [data-lg=cols]", "aria-expanded") == "true", "si estás en una colección, su grupo se ve abierto")
    pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300)
    ok(pg.is_hidden("#lat-g-cols"), "y vuelve a plegarse al salir")
    ok("Tus vistas" in pg.inner_text("#lateral") and "Mis vistas" not in pg.inner_text("#lateral"), "«Tus vistas», no «Mis vistas»")
    axe(pg, "#lateral", "la barra lateral")

    print("  -- lector: mismo orden de botones --")
    lid = pg.evaluate("()=>LIBROS[0].id")
    pg.evaluate(f"()=>location.hash='#leer/{lid}'"); espera(pg, "()=>!document.getElementById('lector').hidden&&typeof L!=='undefined'&&L"); pg.wait_for_timeout(600)
    ep = pg.evaluate("()=>[...document.querySelectorAll('#lt-top [aria-label=Herramientas] button')].map(b=>b.dataset.a)")
    ok(ep[:4] == ["p-buscar", "p-subrayar", "p-aa", "resumen"], f"EPUB: Buscar, Subrayar, Aa, Resumen ({ep})")
    pg.evaluate("()=>location.hash=''"); pg.wait_for_timeout(500)
    pg.set_input_files("#f-libro", PDF); espera(pg, "()=>LIBROS.some(x=>x.tipo==='pdf')"); pg.wait_for_timeout(500)
    pid = pg.evaluate("()=>LIBROS.find(x=>x.tipo==='pdf').id")
    pg.evaluate(f"()=>location.hash='#pdf/{pid}'"); espera(pg, "()=>typeof VP!=='undefined'&&VP.doc&&document.querySelector('#vp-hoja canvas')", 40); pg.wait_for_timeout(500)
    pd = pg.evaluate("()=>[...document.querySelectorAll('#vp-top [aria-label=Herramientas] button')].map(b=>b.dataset.v)")
    ok(pd[:4] == ["buscar", "subrayar", "ver", "resumen"], f"PDF: Buscar, Subrayar, Aa, Resumen ({pd})")
    ok(pg.is_visible("#vp-top [data-v=resumen]"), "en pantalla ancha el PDF enseña Resumen arriba")
    pg.click("#vp-top [data-v=resumen]"); pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>location.hash") == f"#resumen/{pid}" and pg.is_visible("#resumen"), "y abre el resumen del PDF")
    pg.set_viewport_size({"width": 393, "height": 852})
    pg.evaluate(f"()=>location.hash='#pdf/{pid}'"); pg.wait_for_timeout(1200)
    ok(pg.is_hidden("#vp-top [data-v=resumen]"), "en el iPhone el Resumen del PDF sigue en el panel (no cabe arriba)")

    ok(not errores, f"sin errores de JavaScript ({errores[:3]})")
    ok(not fallidas, f"ningún archivo de la app falta ({fallidas[:3]})")
    b.close()

print("BIEN" if not fallos else f"FALLAN {len(fallos)}: {fallos}")
raise SystemExit(1 if fallos else 0)
